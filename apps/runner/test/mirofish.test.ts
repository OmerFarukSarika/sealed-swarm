import { describe, expect, test, vi } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MiroFishClient, MiroFishError, canonicalLine } from '../src/mirofish';

vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 10_000 });

function seedFile(): string {
  const dir = mkdtempSync(join(tmpdir(), 'seed-'));
  const p = join(dir, 'seed.md');
  writeFileSync(p, '# Seed\nSOL news');
  return p;
}

type Handler = (path: string, body: unknown) => unknown;

function fakeFetch(handler: Handler): { fetch: typeof fetch; calls: string[] } {
  const calls: string[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = new URL(String(input));
    const path = url.pathname + url.search;
    calls.push(`${init?.method ?? 'GET'} ${path}`);
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    return new Response(JSON.stringify(handler(path, body)), { status: 200 });
  };
  return { fetch: impl as typeof fetch, calls };
}

const happy: Handler = (path) => {
  if (path === '/api/graph/ontology/generate') return { success: true, data: { project_id: 'proj_1' } };
  if (path === '/api/graph/build') return { success: true, data: { task_id: 'task_b' } };
  if (path === '/api/graph/task/task_b') return { success: true, data: { status: 'completed' } };
  if (path === '/api/simulation/create') return { success: true, data: { simulation_id: 'sim_1' } };
  if (path === '/api/simulation/prepare') return { success: true, data: { task_id: 'task_p', status: 'preparing' } };
  if (path === '/api/simulation/prepare/status') return { success: true, data: { status: 'ready' } };
  if (path === '/api/simulation/start') return { success: true, data: { runner_status: 'running' } };
  if (path === '/api/simulation/sim_1/run-status') return { success: true, data: { runner_status: 'completed' } };
  if (path === '/api/simulation/interview/all')
    return { success: true, data: { result: { results: { reddit_0: { agent_id: 0, response: 'YES' } } } } };
  if (path === '/api/report/generate') return { success: true, data: { task_id: 'task_r' } };
  if (path === '/api/report/generate/status') return { success: true, data: { status: 'completed' } };
  if (path === '/api/report/by-simulation/sim_1') return { success: true, data: { markdown_content: '# Report' } };
  if (path.startsWith('/api/simulation/sim_1/actions'))
    return { success: true, data: { actions: path.includes('offset=0') ? [{ b: 1, a: 'x' }, { a: 'y' }] : [] } };
  return { success: false, error: `unexpected ${path}` };
};

describe('MiroFishClient.runOnce', () => {
  test('walks the documented API in order and returns artifacts', async () => {
    const { fetch, calls } = fakeFetch(happy);
    const client = new MiroFishClient('http://mf', fetch);
    const out = await client.runOnce({ seedPath: seedFile(), requirement: 'q', maxRounds: 8, interviewPrompt: 'p' });
    expect(out.simulationId).toBe('sim_1');
    expect(out.reportMarkdown).toBe('# Report');
    expect(out.interviews).toEqual([{ agentId: 0, response: 'YES' }]);
    expect(out.actionsJsonl).toEqual(['{"a":"x","b":1}', '{"a":"y"}']);
    expect(calls.indexOf('POST /api/simulation/start')).toBeGreaterThan(calls.indexOf('POST /api/simulation/prepare'));
    expect(calls.indexOf('POST /api/simulation/interview/all')).toBeGreaterThan(calls.indexOf('POST /api/simulation/start'));
  });

  test('a failed build task surfaces as MiroFishError with the stage name', async () => {
    const { fetch } = fakeFetch((path, body) =>
      path === '/api/graph/task/task_b' ? { success: true, data: { status: 'failed', error: 'zep down' } } : happy(path, body),
    );
    const client = new MiroFishClient('http://mf', fetch);
    await expect(
      client.runOnce({ seedPath: seedFile(), requirement: 'q', maxRounds: 8, interviewPrompt: 'p' }),
    ).rejects.toThrow(MiroFishError);
  });

  test('canonicalLine sorts keys recursively so hashes are stable', () => {
    expect(canonicalLine({ z: 1, a: { d: 2, c: [{ y: 1, x: 2 }] } })).toBe('{"a":{"c":[{"x":2,"y":1}],"d":2},"z":1}');
  });
});
