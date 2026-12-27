import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { describe, it } from "node:test";

// Which parts each part may take from. Parts meet only in this direction.
const ALLOWED = {
  text: [],
  config: ["text"],
  reader: ["text"],
  embedder: ["text"],
  cache: [],
  limits: [],
  mcp: ["text"],
  install: ["text"],
  index: ["reader"],
  decider: ["reader"],
  writers: ["text"],
  server: ["text"],
};

const source = join(import.meta.dirname, "..", "src");

describe("parts", () => {
  it("are all named here", () => {
    // Only folders are parts: Finder leaves a .DS_Store file here
    const parts = readdirSync(source, { withFileTypes: true }).filter((entry) => entry.isDirectory());
    assert.deepEqual(parts.map((entry) => entry.name).sort(), Object.keys(ALLOWED).sort());
  });

  it("take only from the parts they may", () => {
    for (const [part, allowed] of Object.entries(ALLOWED)) {
      for (const file of readdirSync(join(source, part)).filter((name) => name.endsWith(".js"))) {
        const code = readFileSync(join(source, part, file), "utf8");
        for (const [, from] of code.matchAll(/(?:from\s+|import\()["'](\.[^"']+)["']/g)) {
          const other = posix.join(part, from).split("/")[0];
          // Types named in comments are not imports of code
          if (code.includes(`import("${from}").`)) continue;
          assert.ok([part, ...allowed].includes(other), `${part}/${file} takes from ${other}`);
        }
      }
    }
  });
});
