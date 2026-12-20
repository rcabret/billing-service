import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../src/domain/errors.js';
import { cents, signedCents, usdToCents } from '../../src/domain/money.js';

describe('usdToCents', () => {
  it('converts 19.99 to 1999 without float drift', () => {
    expect(usdToCents(19.99)).toBe(1999);
    expect(usdToCents(0.1 + 0.2)).toBe(30);
    expect(usdToCents(1.005)).toBe(100);
    expect(usdToCents(0)).toBe(0);
  });

  it('rejects negative and non-finite prices', () => {
    expect(() => usdToCents(-1)).toThrow(ValidationError);
    expect(() => usdToCents(Number.NaN)).toThrow(ValidationError);
    expect(() => usdToCents(Number.POSITIVE_INFINITY)).toThrow(ValidationError);
  });
});

describe('cents', () => {
  it('accepts non-negative integers', () => {
    expect(cents(0)).toBe(0);
    expect(cents(1999)).toBe(1999);
  });

  it('rejects fractions, negatives and unsafe integers', () => {
    expect(() => cents(1.5)).toThrow(ValidationError);
    expect(() => cents(-1)).toThrow(ValidationError);
    expect(() => cents(Number.MAX_SAFE_INTEGER + 1)).toThrow(ValidationError);
  });
});

describe('signedCents', () => {
  it('accepts negative, zero and positive integers', () => {
    expect(signedCents(-1999)).toBe(-1999);
    expect(signedCents(0)).toBe(0);
    expect(signedCents(500)).toBe(500);
  });

  it('rejects fractions and unsafe integers', () => {
    expect(() => signedCents(-1.5)).toThrow(ValidationError);
    expect(() => signedCents(Number.MIN_SAFE_INTEGER - 1)).toThrow(ValidationError);
  });
});
