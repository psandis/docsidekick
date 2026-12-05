import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

// The README must keep up with the program
const root = join(import.meta.dirname, "..");
const read = (...path) => readFileSync(join(root, ...path), "utf8");
const readme = read("README.md");

describe("README", () => {
  it("describes every setting", () => {
    for (const [group, value] of Object.entries(JSON.parse(read("settings", "defaults.json")))) {
      const names = typeof value === "object" ? Object.keys(value).map((name) => `${group}.${name}`) : [group];
      for (const name of names) assert.ok(readme.includes(`| \`${name}\` |`), name);
    }
  });

  it("describes every part and script", () => {
    for (const part of readdirSync(join(root, "src"))) assert.ok(readme.includes(`\`src/${part}/\``), part);
    for (const name of Object.keys(JSON.parse(read("package.json")).scripts)) {
      assert.match(readme, new RegExp(`npm (run )?${name}\\b`), name);
    }
    for (const file of ["start.command", "start.bat", "start.sh"]) assert.ok(readme.includes(file), file);
  });

  it("links only to files that exist", () => {
    for (const [, target] of readme.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)) {
      assert.ok(existsSync(join(root, target)), target);
    }
  });
});
