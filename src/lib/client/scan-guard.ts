/**
 * Decides whether a decoded code should be sent. The camera reads a pass many times a second, so
 * one pass held up must count once: it is ignored until it has been out of view for three seconds.
 */
export class ScanGuard {
  private last: { code: string; seen: number } | null = null;
  constructor(private quietMs = 3_000) {}

  /** While busy (a result is showing), nothing is accepted and only the pass just scanned is tracked. */
  accept(code: string, now: number, busy = false) {
    if (busy) {
      if (this.last?.code === code) this.last.seen = now;
      return false;
    }
    const repeat = this.last?.code === code && now - this.last.seen < this.quietMs;
    this.last = { code, seen: now };
    return !repeat;
  }
  /** After a scan that wasn't saved, the same pass has to work again straight away. */
  allowAgain() {
    this.last = null;
  }
}

/**
 * Remembers the id of each request that got no clear answer. Sending the same id again tells the
 * server it's the same attempt, so a check-in whose reply was lost comes back green, not "already in".
 */
export class Attempts {
  private open = new Map<string, string>();
  constructor(private newId: () => string = () => crypto.randomUUID()) {}

  idFor(key: string) {
    const id = this.open.get(key) ?? this.newId();
    this.open.set(key, id);
    return id;
  }
  settled(key: string) {
    this.open.delete(key);
  }
}
