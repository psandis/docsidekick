import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadSettings } from "../src/config/load.js";
import { createDecider } from "../src/decider/decider.js";
import { createEmbedder } from "../src/embedder/embedder.js";
import { createIndex } from "../src/index/index.js";
import { readFolder } from "../src/reader/folder.js";

// Needs the model: the program must answer every question as the measured experiment did
const root = join(import.meta.dirname, "..");
const demo = join(root, "content");
const settings = loadSettings(root, demo);
const models = join(root, settings.folders.models);
const missing = !existsSync(join(models, settings.model.name)) && "the model has not been fetched";

describe("with the model", { skip: missing }, () => {
  it("knows when only the beginning of a text would be read", async () => {
    const embed = await createEmbedder(settings.model, models, settings.messages);
    assert.equal(embed.cuts("A short passage."), false);
    assert.equal(embed.cuts("word ".repeat(600)), true);
  });

  // The 8 bit model gives slightly different scores on another kind of processor, so that a
  // question close to a limit may fall on its other side. There a few may differ.
  const MAY_DIFFER_ELSEWHERE = 2;

  it("replies to the saved questions as measured", async (test) => {
    const embed = await createEmbedder(settings.model, models, settings.messages);
    const { passages: read } = readFolder(demo, settings.documents, settings.messages);
    const index = await createIndex(read, embed, settings.model);
    const decide = createDecider(index, settings.decider);
    const saved = JSON.parse(readFileSync(join(root, "tests", "baseline", "experiment.json"), "utf8"));
    const replies = [...saved.development, ...saved.traps];
    assert.equal(replies.length, 49);
    const same = saved.processor === process.arch;
    const different = [];
    for (const expected of replies) {
      const { kind, passages } = await decide(expected.question);
      const found = { question: expected.question, kind, passages: passages.map((p) => `${p.file} | ${p.heading}`) };
      if (same) assert.deepEqual(found, expected);
      else if (found.kind !== expected.kind || found.passages[0] !== expected.passages[0]) {
        different.push(`${expected.question}: ${expected.kind} ${expected.passages[0]} -> ${found.kind} ${found.passages[0]}`);
      }
    }
    for (const line of different) test.diagnostic(line);
    assert.ok(different.length <= MAY_DIFFER_ELSEWHERE, different.join("\n"));
  });
});
