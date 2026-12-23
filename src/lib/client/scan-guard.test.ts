import { describe, expect, it } from "vitest";
import { Attempts, ScanGuard } from "./scan-guard";

describe("ScanGuard", () => {
  it("counts a pass held up to the camera once, however long it stays", () => {
    const guard = new ScanGuard();
    expect(guard.accept("a", 0)).toBe(true);
    for (let t = 100; t < 10_000; t += 100) expect(guard.accept("a", t)).toBe(false);
    expect(guard.accept("a", 12_800)).toBe(false);
    expect(guard.accept("a", 15_900)).toBe(true);
  });
  it("lets the next person through immediately", () => {
    const guard = new ScanGuard();
    guard.accept("a", 0);
    expect(guard.accept("b", 50)).toBe(true);
  });
  it("doesn't check the same person again when two passes are in view", () => {
    const guard = new ScanGuard();
    guard.accept("a", 0);
    expect(guard.accept("b", 500, true)).toBe(false);
    expect(guard.accept("a", 600, true)).toBe(false);
    expect(guard.accept("a", 2_100)).toBe(false);
    expect(guard.accept("b", 2_150)).toBe(true);
  });
  it("allows the same pass at once after a scan that wasn't saved", () => {
    const guard = new ScanGuard();
    guard.accept("a", 0);
    guard.allowAgain();
    expect(guard.accept("a", 100)).toBe(true);
  });
});

describe("Attempts", () => {
  it("keeps one id per person until there's a clear answer", () => {
    let n = 0;
    const attempts = new Attempts(() => `id${++n}`);
    expect(attempts.idFor("a")).toBe("id1");
    expect(attempts.idFor("a")).toBe("id1");
    expect(attempts.idFor("b")).toBe("id2");
    attempts.settled("a");
    expect(attempts.idFor("a")).toBe("id3");
  });
});
