import { describe, expect, test } from 'vitest';
import { buildTree } from '@sealed-swarm/core';
import { verifyCitation } from '../lib/verify';

const lines = [
  '{"action":"CREATE_POST","content":"SOL will hold 70 dollars this weekend","user":"ayse"}',
  '{"action":"LIKE","post_id":1}',
  '{"action":"CREATE_COMMENT","content":"Funding is negative, careful","user":"kerem"}',
];

describe('verifyCitation', () => {
  test('verified when the quote is in the log and the log matches the on-chain root', () => {
    const root = buildTree(lines).root;
    expect(verifyCitation('Funding is negative, careful', lines, root)).toEqual({ status: 'verified', lineIndex: 2 });
  });

  test('not-found when the quote is absent', () => {
    const root = buildTree(lines).root;
    expect(verifyCitation('@VibeCodeKing loves this launch', lines, root)).toEqual({ status: 'not-found' });
  });

  test('tampered when the served log no longer matches the on-chain root', () => {
    const root = buildTree(lines).root;
    const edited = [...lines];
    edited[2] = '{"action":"CREATE_COMMENT","content":"Funding is negative, careful — buy","user":"kerem"}';
    expect(verifyCitation('Funding is negative, careful', edited, root)).toEqual({ status: 'tampered' });
  });

  test('empty quote is not-found', () => {
    expect(verifyCitation('   ', lines, buildTree(lines).root)).toEqual({ status: 'not-found' });
  });
});
