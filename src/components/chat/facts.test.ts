import { describe, it, expect } from 'vitest';
import facts from './facts.md?raw';

describe('facts.md (002-R13)', () => {
  it("002-R13: states Michael's work the same way as the homepage bio", () => {
    expect(facts).toMatch(/enterprise products that power Meta's employees to move fast/);
  });

  it('002-R13: drops the old work line', () => {
    expect(facts).not.toMatch(/guiding AI to build internal tools/);
  });
});

describe('facts.md tools (001-R5)', () => {
  it('names AI Quote Reply, its repo and both supported chats, not the old name', () => {
    expect(facts).toMatch(/"AI Quote Reply"/);
    expect(facts).toContain('https://github.com/thatmichael85/ai-quote-reply');
    expect(facts).toMatch(/Claude or Muse/);
    expect(facts).not.toMatch(/claude[ -]quote[ -]bar/i);
  });
});
