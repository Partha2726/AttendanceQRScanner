import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

// Vercel's servers refuse require() of ES modules, but a local Node allows it. A
// package that relies on it (current jsdom, for one) passes every local check, then fails once deployed.
it.each(["@xmldom/xmldom", "canvas", "qr-code-styling/lib/qr-code-styling.common.js"])(
  "%s loads under Vercel's module rules",
  (name) => {
    const load = () =>
      execFileSync(
        process.execPath,
        ["--no-experimental-require-module", "-e", `require(${JSON.stringify(name)})`],
        { stdio: "pipe" },
      );
    expect(load).not.toThrow();
  },
);
