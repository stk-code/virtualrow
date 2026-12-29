import { describe, expect, it } from 'vitest';
import { isPreviewOrigin } from './preview-origin';
import { branchPreviewName, planSync } from './previews.mjs';

describe('branchPreviewName', () => {
  it('makes a host label out of a branch name', () => {
    expect(branchPreviewName('claude/Graphics_overhaul')).toBe('br-claude-graphics-overhaul');
  });
  it('keeps the whole label within 63 characters, with no trailing dash', () => {
    const name = branchPreviewName(`${'a'.repeat(43)}/${'b'.repeat(60)}`);
    expect(`${name}-virtualrow-test`.length).toBeLessThanOrEqual(63);
    expect(name).not.toMatch(/-$/);
  });
});

describe('planSync', () => {
  const pull = { number: 7, ref: 'x', sha: 'new' };
  it('deploys a PR that has no preview or an older one, and skips a current one', () => {
    const want = [{ name: 'pr-7', ref: 'x', sha: 'new' }];
    expect(planSync([pull], []).deploy).toEqual(want);
    expect(planSync([pull], [{ name: 'pr-7', sha: 'old' }]).deploy).toEqual(want);
    expect(planSync([pull], [{ name: 'pr-7', sha: 'new' }])).toEqual({ deploy: [], remove: [] });
  });
  it('removes previews of closed PRs only, never one switched on by hand', () => {
    const previews = [{ name: 'pr-6', sha: 'a' }, { name: 'br-x', sha: 'b' }, { name: 'pr-notes', sha: 'c' }];
    expect(planSync([], previews).remove).toEqual(['pr-6']);
  });
});

describe('isPreviewOrigin', () => {
  const web = 'https://virtualrow-test.acct.workers.dev';
  it('accepts a preview of the test app', () => {
    expect(isPreviewOrigin('https://pr-7-virtualrow-test.acct.workers.dev', web)).toBe(true);
  });
  it.each([
    'http://pr-7-virtualrow-test.acct.workers.dev',
    'https://pr-7-virtualrow-test.other.workers.dev',
    'https://evil.com/-virtualrow-test.acct.workers.dev',
    'https://evil.pr-7-virtualrow-test.acct.workers.dev',
    'https://-virtualrow-test.acct.workers.dev',
    'https://pr-7-virtualrow-test.acct.workers.dev.evil.com',
  ])('rejects %s', (origin) => {
    expect(isPreviewOrigin(origin, web)).toBe(false);
  });
});
