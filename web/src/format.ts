import type { AddressResponse } from '../../src/modules/purchases/purchases.contracts.js';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** 1999 -> "$19.99". The API works in integer cents; dollars are only for display. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** "19.99" -> 1999. Returns null unless the input is a positive amount with at most 2 decimals. */
export function dollarsToCents(input: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(input.trim())) return null;
  const cents = Math.round(Number(input) * 100);
  return cents > 0 ? cents : null;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The API's ids are UUIDs; checking first avoids a request that can only return 400. */
export function isUuid(value: string): boolean {
  return UUID.test(value.trim());
}

/** First 8 characters of a UUID: enough to match rows by eye. Show the full id on hover. */
export function shortId(id: string): string {
  return id.slice(0, 8);
}

/** "1 Main St, Springfield 12345, CA US" */
export function formatAddress(address: AddressResponse): string {
  return `${address.line1}, ${address.city} ${address.postalCode}, ${address.state} ${address.country}`;
}
