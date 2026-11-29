import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { INTERVIEW_TEMPLATES, interviewPrompt, parseVote, probabilityFromInterviews, type InterviewAnswer } from '../src/probability';
import { interviewsFromResponse } from '../src/mirofish';

const a = (response: string, agentId = 0): InterviewAnswer => ({ agentId, response });

describe('parseVote', () => {
  test('reads the first meaningful word', () => {
    expect(parseVote('YES. Because the trend is up')).toBe('yes');
    expect(parseVote('  no, I think it falls')).toBe('no');
    expect(parseVote('**Yes** — strongly')).toBe('yes');
    expect(parseVote('Evet, bence')).toBe('yes');
    expect(parseVote('Hayır.')).toBe('no');
    expect(parseVote('是的，我认为会')).toBe('yes');
    expect(parseVote('不会')).toBe('no');
    expect(parseVote('否')).toBe('no');
  });

  test('anything else abstains', () => {
    expect(parseVote('Maybe, hard to say')).toBe('abstain');
    expect(parseVote('')).toBe('abstain');
    expect(parseVote('Nobody knows')).toBe('abstain');
    expect(parseVote('Yesterday was different')).toBe('abstain');
  });
});

describe('probabilityFromInterviews', () => {
  test('abstentions are excluded from the denominator', () => {
    expect(probabilityFromInterviews([a('YES'), a('NO'), a('YES'), a('perhaps')])).toEqual({
      probBps: 6667,
      yes: 2,
      no: 1,
      abstain: 1,
    });
  });

  test('no valid answer means 5000 (unknown)', () => {
    expect(probabilityFromInterviews([a('hmm')]).probBps).toBe(5000);
    expect(probabilityFromInterviews([]).probBps).toBe(5000);
  });
});

describe('MiroFish interview/all response', () => {
  test('fixture in the documented shape parses into answers', () => {
    const body: unknown = JSON.parse(readFileSync(new URL('./fixtures/interview_all.json', import.meta.url), 'utf8'));
    const answers = interviewsFromResponse(body);
    expect(answers.length).toBe(4);
    const r = probabilityFromInterviews(answers);
    expect(r).toEqual({ probBps: 6667, yes: 2, no: 1, abstain: 1 });
  });
});

describe('interview templates', () => {
  test('each named template fills in the question and asks for a YES/NO first word', () => {
    for (const t of Object.values(INTERVIEW_TEMPLATES)) {
      const p = interviewPrompt('Will X happen?', t);
      expect(p).toContain('Question: Will X happen?');
      expect(p).toContain('YES or NO');
    }
    expect(INTERVIEW_TEMPLATES.bet).not.toBe(INTERVIEW_TEMPLATES.individual);
  });
});
