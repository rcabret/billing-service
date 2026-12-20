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
