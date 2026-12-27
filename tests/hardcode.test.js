import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

// Texts for people and values belong in the settings files, not in the code
const root = join(import.meta.dirname, "..");
const settings = JSON.parse(readFileSync(join(root, "settings", "defaults.json"), "utf8"));
const files = (folder, kinds) =>
  readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
    .filter((name) => kinds.some((kind) => name.endsWith(kind)))
    .map((name) => join(folder, name));
const code = [...files("src", [".js"]), ...files("tools", [".js"]), join("web", "app.js")];

// What looks like words but must stay in code, because a settings file must not be able to
// weaken it: the page's security policy and the guard on links
const ALLOWED = [/^default-src 'self'/, /^noopener noreferrer$/];

// Comments and regular expressions are matched only to be passed over: both may hold quotes
const STRINGS = /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)/.source;
const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/.source;
const EXPRESSIONS = /(?<=[(=,:]\s*)\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n])+\/[a-z]*/.source;
const STRINGS_OR_OTHER = new RegExp(`${STRINGS}|${COMMENTS}|${EXPRESSIONS}`, "g");
const strings = (file) =>
  [...readFileSync(join(root, file), "utf8").matchAll(STRINGS_OR_OTHER)]
    .filter((match) => match[1])
    .map((match) => match[1].slice(1, -1).replace(/\$\{[^}]*\}/g, ""));

describe("no hard coded content", () => {
  it("has no sentences in the code", () => {
    for (const file of code) {
      for (const value of strings(file)) {
        if (ALLOWED.some((pattern) => pattern.test(value))) continue;
        assert.doesNotMatch(value, /[A-Za-z]{2,} [A-Za-z]{2,}/, `${file}: "${value}"`);
      }
    }
  });

  it("would notice a sentence if one appeared", () => {
    const found = [...'x(/a"b/); // "not this one"\nthrow new Error("Port is busy");'.matchAll(STRINGS_OR_OTHER)]
      .filter((match) => match[1])
      .map((match) => match[1]);
    assert.deepEqual(found, ['"Port is busy"']);
  });

  it("has no folder, file or model names of the settings in the code", () => {
    const names = [settings.folders.demo, settings.folders.own, ...Object.keys(settings.models).filter((id) => id !== "claudeCode"), ...Object.values(settings.models).flatMap(({ name }) => name ?? []), ...settings.documents.ignoredNames];
    for (const file of code) {
      for (const value of strings(file)) assert.ok(!names.includes(value), `${file}: "${value}"`);
    }
  });

  it("has no colours in the program or the page", () => {
    const drawn = [...code, ...files("web", [".css", ".html", ".svg"])];
    for (const file of drawn) {
      assert.doesNotMatch(readFileSync(join(root, file), "utf8"), /#[0-9a-f]{6}\b/i, file);
    }
  });

  it("has no text or language in the page itself", () => {
    const html = readFileSync(join(root, "web", "index.html"), "utf8");
    assert.doesNotMatch(html, /\slang=/);
    assert.doesNotMatch(html, />[^<>\s][^<>]*</);
  });
});
