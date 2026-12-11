import { describe, it, expect } from 'vitest';
import { getDisplayHostname } from './hostname';

describe('getDisplayHostname (002-R9: "© <year> <host>")', () => {
  it('returns default domain mikeosoft.ai when hostname is empty', () => {
    expect(getDisplayHostname('', 2026)).toBe('© 2026 mikeosoft.ai');
  });

  it('returns default domain mikeosoft.ai when running on localhost', () => {
    expect(getDisplayHostname('localhost', 2026)).toBe('© 2026 mikeosoft.ai');
  });

  it('returns default domain mikeosoft.ai when running on 127.0.0.1', () => {
    expect(getDisplayHostname('127.0.0.1', 2026)).toBe('© 2026 mikeosoft.ai');
  });

  it('returns actual hostname when deployed on a custom domain', () => {
    expect(getDisplayHostname('mikeosoft.ai', 2026)).toBe('© 2026 mikeosoft.ai');
    expect(getDisplayHostname('michaelolimpo.com', 2026)).toBe('© 2026 michaelolimpo.com');
  });
});
