import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });

describe("framework directives", () => {
  // tsc accepts a misplaced directive but the production bundler rejects it, so check it here.
  it('"use server" / "use client" must be the first statement of the file', () => {
    const bad: string[] = [];
    for (const file of walk(join(process.cwd(), "src"))) {
      const src = readFileSync(file, "utf8");
      const m = src.match(/^(["'])use (server|client)\1;?[ \t]*$/m);
      if (!m) continue;
      const before = src.slice(0, m.index).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "").trim();
      if (before !== "") bad.push(file.replace(process.cwd() + "/", ""));
    }
    assert.deepEqual(bad, []);
  });
});
