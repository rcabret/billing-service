import { describe, expect, it } from 'vitest';
import { TtlCache } from '../../src/integrations/ttl-cache.js';

/** A clock the test moves by hand. */
function fakeClock(): { now: () => number; advance: (ms: number) => void } {
  let time = 0;
  return {
    now: (): number => time,
    advance: (ms): void => {
      time += ms;
    },
  };
}

describe('TtlCache', () => {
  it('returns a value until its TTL has passed, then forgets it', () => {
    const clock = fakeClock();
    const cache = new TtlCache<string, number>(1000, clock.now);
    cache.set('a', 1);

    clock.advance(999);
    expect(cache.get('a')).toBe(1);

    clock.advance(1);
    expect(cache.get('a')).toBeUndefined();
  });

  it('restarts the TTL when a key is set again', () => {
    const clock = fakeClock();
    const cache = new TtlCache<string, number>(1000, clock.now);
    cache.set('a', 1);
    clock.advance(800);
    cache.set('a', 2);

    clock.advance(800);
    expect(cache.get('a')).toBe(2);
  });

  it('returns undefined for missing and deleted keys', () => {
    const cache = new TtlCache<string, number>(1000);
    expect(cache.get('missing')).toBeUndefined();

    cache.set('a', 1);
    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
  });

  it('rejects a TTL that is not positive', () => {
    expect(() => new TtlCache<string, number>(0)).toThrow();
    expect(() => new TtlCache<string, number>(-5)).toThrow();
  });
});
