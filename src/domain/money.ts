import { ValidationError } from './errors.js';

/** Integer number of US cents. Branded so raw numbers can't be passed by mistake. */
export type Cents = number & { readonly __brand: 'Cents' };

/** Convert an upstream USD float price (e.g. 19.99) to integer cents without float drift. */
export function usdToCents(usd: number): Cents {
  if (!Number.isFinite(usd) || usd < 0) {
    throw new ValidationError(`Invalid USD amount: ${usd}`);
  }
  // 19.99 * 100 = 1998.9999999999998 in floating point, so round to the nearest cent.
  return cents(Math.round(usd * 100));
}

/** Validate and brand a raw integer as Cents. Rejects non-integers and unsafe values. */
export function cents(value: number): Cents {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new ValidationError(`Invalid cents amount: ${value}`);
  }
  return value as Cents;
}

/** Integer cents that may be negative: a ledger amount, where minus means a debit. */
export type SignedCents = number & { readonly __brand: 'SignedCents' };

/** Validate and brand a raw integer as SignedCents. */
export function signedCents(value: number): SignedCents {
  if (!Number.isSafeInteger(value)) {
    throw new ValidationError(`Invalid signed cents amount: ${value}`);
  }
  return value as SignedCents;
}
