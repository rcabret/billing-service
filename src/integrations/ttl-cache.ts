/** Current time in milliseconds. Tests pass a fake clock instead of waiting in real time. */
export type Clock = () => number;

/**
 * In-memory key/value cache where each entry expires `ttlMs` after it was set.
 * Expired entries are dropped when read. Per process: with several instances, use Redis.
 */
export class TtlCache<K, V> {
  private readonly entries = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly now: Clock = Date.now,
  ) {
    if (!(ttlMs > 0)) throw new Error(`TtlCache ttlMs must be positive, got ${ttlMs}`);
  }

  /** The cached value, or undefined if missing or expired. */
  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
  }

  /** Drop one entry, e.g. when the owning team tells us the record changed. */
  delete(key: K): void {
    this.entries.delete(key);
  }
}
