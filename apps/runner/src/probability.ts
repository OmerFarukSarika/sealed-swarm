export interface InterviewAnswer {
  agentId: number;
  response: string;
}

export type Vote = 'yes' | 'no' | 'abstain';

const YES = new Set(['yes', 'evet', 'y', 'yeah', 'yep', 'true']);
const NO = new Set(['no', 'hayır', 'hayir', 'nope', 'false']);

/** Looks only at the first word; the interview prompt asks agents to start with YES or NO. */
export function parseVote(response: string): Vote {
  const text = response.trim();
  if (text.startsWith('是')) return 'yes';
  if (text.startsWith('否') || text.startsWith('不')) return 'no';
  const first = text
    .replace(/^[^\p{L}]+/u, '')
    .split(/[^\p{L}]+/u)[0]
    ?.toLocaleLowerCase('tr');
  if (!first) return 'abstain';
  if (YES.has(first)) return 'yes';
  if (NO.has(first)) return 'no';
  return 'abstain';
}

export interface RunProbability {
  probBps: number;
  yes: number;
  no: number;
  abstain: number;
}

/** yes / (yes + no) in basis points; with no valid vote the run counts as 5000 (unknown). */
export function probabilityFromInterviews(answers: InterviewAnswer[]): RunProbability {
  let yes = 0;
  let no = 0;
  let abstain = 0;
  for (const a of answers) {
    const v = parseVote(a.response);
    if (v === 'yes') yes++;
    else if (v === 'no') no++;
    else abstain++;
  }
  const probBps = yes + no === 0 ? 5000 : Math.round((10000 * yes) / (yes + no));
  return { probBps, yes, no, abstain };
}

export const INTERVIEW_TEMPLATE =
  // Agents modelled on institutions tend to refuse ("we don't predict prices") and default to NO; the bet framing asks for a real guess.
  'Off the record, speaking as the person who runs this account: imagine you must bet $10 of your own money on this, ' +
  'and refusing or citing policy is not allowed. Answer with exactly one word, YES or NO, then one sentence of reasoning. ' +
  'Question: {question}';

export function interviewPrompt(question: string): string {
  return INTERVIEW_TEMPLATE.replace('{question}', question);
}
