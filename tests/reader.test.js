import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { chooseFolder, readFolder, unreadOwn } from "../src/reader/folder.js";
import { readMarkdown } from "../src/reader/markdown.js";

const root = join(import.meta.dirname, "..");
const settings = loadDefaults(root);
const folder = mkdtempSync(join(tmpdir(), "docsidekick-reader-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const read = (markdown) => readMarkdown("a.md", markdown, settings.documents.questionPrefix, settings.messages);
const readAll = (path, rules = settings.documents) => readFolder(path, rules, settings.messages);

describe("markdown", () => {
  it("separates listed questions from the answer", () => {
    const [passage] = read("# Title\n\n## Why\n\nQ: Why so?\nBecause.");
    assert.deepEqual(passage, { file: "a.md", line: 3, heading: "Why", questions: ["Why so?"], text: "Because." });
  });

  it("leaves code blocks alone", () => {
    const [passage] = read("## A\n```\nQ: no\n# no\n```");
    assert.deepEqual(passage.questions, []);
    assert.match(passage.text, /Q: no/);
  });

  it("refuses questions without an answer", () => {
    assert.throws(() => read("## A\nQ: Why?"), /no answer/);
  });
});

describe("folder", () => {
  it("reads documents and leaves links, hidden and large files out", () => {
    const documents = mkdtempSync(join(folder, "docs-"));
    writeFileSync(join(documents, "a.md"), "## A\nText.");
    writeFileSync(join(documents, ".hidden.md"), "## H\nSecret.");
    writeFileSync(join(documents, "big.md"), "x".repeat(20));
    symlinkSync(join(root, "README.md"), join(documents, "link.md"));
    const rules = { ...settings.documents, maxFileBytes: 15 };
    const result = readAll(documents, rules);
    assert.deepEqual(result.files, ["a.md"]);
    assert.deepEqual(result.skipped.map((item) => item.reason).sort(), ["a link", "too large"]);
  });

  it("refuses the same question in two places", () => {
    const documents = mkdtempSync(join(folder, "double-"));
    writeFileSync(join(documents, "a.md"), "## A\nQ: Why?\nx\n## B\nQ: why\ny");
    assert.throws(() => readAll(documents), /listed twice/);
  });

  it("explains an empty folder", () => {
    assert.throws(() => readAll(join(folder, "nowhere")), /No documents/);
  });

  it("takes your own documents when there are any", () => {
    const home = mkdtempSync(join(folder, "home-"));
    assert.equal(chooseFolder(home, settings), join(home, "content"));
    mkdirSync(join(home, "private"));
    writeFileSync(join(home, "private", "a.md"), "## A\nText.");
    assert.equal(chooseFolder(home, settings), join(home, "private"));
  });
});

describe("your own folder", () => {
  it("is told about when nothing in it can be read", () => {
    const home = mkdtempSync(join(folder, "unread-"));
    assert.equal(unreadOwn(home, settings), false);
    mkdirSync(join(home, "private"));
    writeFileSync(join(home, "private", ".hidden"), "x");
    assert.equal(unreadOwn(home, settings), false);
    writeFileSync(join(home, "private", "handbook.docx"), "x");
    assert.equal(unreadOwn(home, settings), true);
    writeFileSync(join(home, "private", "a.md"), "## A\nText.");
    assert.equal(unreadOwn(home, settings), false);
  });
});

describe("demo content", () => {
  const { passages } = readAll(join(root, "content"));

  it("has the passages and questions that were measured", () => {
    assert.equal(passages.length, 18);
    assert.equal(passages.flatMap((passage) => passage.questions).length, 45);
  });

  it("holds every passage that the saved results and questions name", () => {
    const names = new Set(passages.map((passage) => `${passage.file} | ${passage.heading}`));
    const json = (...path) => JSON.parse(readFileSync(join(root, "tests", ...path), "utf8"));
    for (const item of json("questions", "development.json")) {
      assert.ok(names.has(`${item.file} | ${item.heading}`), item.question);
    }
    const saved = json("baseline", "experiment.json");
    for (const reply of [...saved.development, ...saved.traps]) {
      for (const passage of reply.passages) assert.ok(names.has(passage), passage);
    }
  });
});
