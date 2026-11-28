import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import type { InterviewAnswer } from './probability';

export class MiroFishError extends Error {
  constructor(
    readonly stage: string,
    readonly body: unknown,
  ) {
    super(`MiroFish ${stage} failed: ${JSON.stringify(body).slice(0, 500)}`);
  }
}

export interface RunArtifacts {
  simulationId: string;
  actionsJsonl: string[];
  reportMarkdown: string;
  interviews: InterviewAnswer[];
}

export interface RunOptions {
  seedPath: string;
  requirement: string;
  maxRounds: number;
  interviewPrompt: string;
  log?: (msg: string) => void;
}

type Json = Record<string, unknown>;

function isObject(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function field(obj: unknown, ...path: string[]): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (!isObject(cur)) return undefined;
    cur = cur[key];
  }
  return cur;
}

function str(obj: unknown, stage: string, ...path: string[]): string {
  const v = field(obj, ...path);
  if (typeof v !== 'string' || v.length === 0) throw new MiroFishError(`${stage}: missing ${path.join('.')}`, obj);
  return v;
}

/** Turns the documented `/api/simulation/interview/all` body into answers. */
export function interviewsFromResponse(body: unknown): InterviewAnswer[] {
  const results = field(body, 'data', 'result', 'results');
  if (!isObject(results)) throw new MiroFishError('interview: missing data.result.results', body);
  return Object.values(results).flatMap((r) => {
    const agentId = field(r, 'agent_id');
    const response = field(r, 'response');
    return typeof agentId === 'number' && typeof response === 'string' ? [{ agentId, response }] : [];
  });
}

/** Actions come back as objects; we serialize each one as a canonical JSONL line (sorted keys). */
export function canonicalLine(action: unknown): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : isObject(v)
        ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])]))
        : v;
  return JSON.stringify(sort(action));
}

const POLL_MS = 5000;
const TIMEOUT_MS = 30 * 60 * 1000;

export class MiroFishClient {
  constructor(
    private readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private async call(stage: string, path: string, init?: RequestInit): Promise<unknown> {
    const res = await this.fetchImpl(`${this.baseUrl}${path}`, init);
    const body: unknown = await res.json().catch(() => ({ status: res.status }));
    if (!res.ok || field(body, 'success') === false) throw new MiroFishError(stage, body);
    return body;
  }

  private post(stage: string, path: string, json: Json): Promise<unknown> {
    return this.call(stage, path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(json),
    });
  }

  private async waitFor(stage: string, check: () => Promise<boolean>): Promise<void> {
    const started = Date.now();
    while (!(await check())) {
      if (Date.now() - started > TIMEOUT_MS) throw new MiroFishError(`${stage}: timeout`, {});
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }

  private async waitTask(stage: string, taskId: string): Promise<unknown> {
    let last: unknown;
    await this.waitFor(stage, async () => {
      last = await this.call(stage, `/api/graph/task/${taskId}`);
      const status = field(last, 'data', 'status');
      if (status === 'failed') throw new MiroFishError(stage, last);
      return status === 'completed';
    });
    return last;
  }

  async runOnce(opts: RunOptions): Promise<RunArtifacts> {
    const log = opts.log ?? (() => {});

    log('ontology');
    const form = new FormData();
    const seed = await readFile(opts.seedPath);
    form.append('files', new Blob([seed], { type: 'text/markdown' }), basename(opts.seedPath));
    form.append('simulation_requirement', opts.requirement);
    const ontology = await this.call('ontology', '/api/graph/ontology/generate', { method: 'POST', body: form });
    const projectId = str(ontology, 'ontology', 'data', 'project_id');

    log('graph build');
    const build = await this.post('build', '/api/graph/build', { project_id: projectId });
    await this.waitTask('build', str(build, 'build', 'data', 'task_id'));

    log('simulation create + prepare');
    const created = await this.post('create', '/api/simulation/create', { project_id: projectId });
    const simulationId = str(created, 'create', 'data', 'simulation_id');
    const prepared = await this.post('prepare', '/api/simulation/prepare', { simulation_id: simulationId });
    const prepareTask = field(prepared, 'data', 'task_id');
    await this.waitFor('prepare', async () => {
      const s = await this.post('prepare', '/api/simulation/prepare/status', {
        simulation_id: simulationId,
        ...(typeof prepareTask === 'string' ? { task_id: prepareTask } : {}),
      });
      const status = field(s, 'data', 'status');
      if (status === 'failed') throw new MiroFishError('prepare', s);
      return status === 'completed' || status === 'ready';
    });

    log(`simulation start (max_rounds=${opts.maxRounds})`);
    await this.post('start', '/api/simulation/start', {
      simulation_id: simulationId,
      platform: 'parallel',
      max_rounds: opts.maxRounds,
      force: true,
    });
    await this.waitFor('run', async () => {
      const s = await this.call('run', `/api/simulation/${simulationId}/run-status`);
      const status = field(s, 'data', 'runner_status');
      if (status === 'failed') throw new MiroFishError('run', s);
      return status === 'completed' || status === 'stopped';
    });

    log('interview');
    const interview = await this.post('interview', '/api/simulation/interview/all', {
      simulation_id: simulationId,
      prompt: opts.interviewPrompt,
      platform: 'reddit',
      timeout: 300,
    });
    const interviews = interviewsFromResponse(interview);

    log('report');
    const gen = await this.post('report', '/api/report/generate', { simulation_id: simulationId });
    const reportTask = field(gen, 'data', 'task_id');
    await this.waitFor('report', async () => {
      const s = await this.post('report', '/api/report/generate/status', {
        simulation_id: simulationId,
        ...(typeof reportTask === 'string' ? { task_id: reportTask } : {}),
      });
      const status = field(s, 'data', 'status');
      if (status === 'failed') throw new MiroFishError('report', s);
      return status === 'completed';
    });
    const report = await this.call('report', `/api/report/by-simulation/${simulationId}`);
    const reportMarkdown = str(report, 'report', 'data', 'markdown_content');

    log('actions');
    const actionsJsonl: string[] = [];
    for (let offset = 0; ; offset += 500) {
      const page = await this.call('actions', `/api/simulation/${simulationId}/actions?limit=500&offset=${offset}`);
      const actions = field(page, 'data', 'actions');
      if (!Array.isArray(actions) || actions.length === 0) break;
      actionsJsonl.push(...actions.map(canonicalLine));
      if (actions.length < 500) break;
    }
    if (actionsJsonl.length === 0) throw new MiroFishError('actions: simulation produced no actions', {});

    return { simulationId, actionsJsonl, reportMarkdown, interviews };
  }
}
