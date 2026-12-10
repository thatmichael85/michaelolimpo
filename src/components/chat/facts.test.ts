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
