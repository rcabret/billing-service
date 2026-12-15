import { NotImplementedError } from './errors.js';

/** Integer number of US cents. Branded so raw numbers can't be passed by mistake. */
export type Cents = number & { readonly __brand: 'Cents' };

/** Convert an upstream USD float price (e.g. 19.99) to integer cents without float drift. */
export function usdToCents(usd: number): Cents {
  throw new NotImplementedError('usdToCents');
}

/** Validate and brand a raw integer as Cents. Rejects non-integers and unsafe values. */
export function cents(value: number): Cents {
  throw new NotImplementedError('cents');
}
