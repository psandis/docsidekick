import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { openVectors } from "../src/cache/vectors.js";
import { createIndex } from "../src/index/index.js";

const folder = mkdtempSync(join(tmpdir(), "docsidekick-vectors-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const embed = async (text) => Float32Array.from([text.length, 1, 0.5]);

// One start of the program: asks for the texts and saves
async function start(path, texts, identity = "model one") {
  const vectors = openVectors(path, identity, embed);
  const found = [];
  for (const text of texts) found.push([...(await vectors.embed(text))]);
  vectors.save();
  return { ...vectors.counts, unusable: vectors.unusable, found };
}

describe("saved vectors", () => {
  const path = join(folder, "deeper", "vectors.bin");

  it("are made once and then read, the same", async () => {
    const first = await start(path, ["alpha", "beta text"]);
    const second = await start(path, ["alpha", "beta text"]);
    assert.deepEqual([first.made, first.reused], [2, 0]);
    assert.deepEqual([second.made, second.reused], [0, 2]);
    assert.deepEqual(second.found, first.found);
  });

  it("notice a changed text and drop removed ones", async () => {
    const changed = await start(path, ["alpha", "beta changed"]);
    assert.deepEqual([changed.made, changed.reused], [1, 1]);
    assert.deepEqual((await start(path, ["beta text"])).made, 1);
  });

  it("are made again for another model", async () => {
    await start(path, ["alpha"]);
    assert.equal((await start(path, ["alpha"], "model two")).made, 1);
  });

  it("are made again when the file is damaged", async () => {
    await start(path, ["alpha"]);
    const file = readFileSync(path);
    file[file.length - 1] ^= 255;
    writeFileSync(path, file);
    const damaged = await start(path, ["alpha"]);
    assert.deepEqual([damaged.unusable, damaged.made], [true, 1]);
    writeFileSync(path, "nonsense");
    assert.equal((await start(path, ["alpha"])).unusable, true);
    assert.equal((await start(path, ["alpha"])).reused, 1);
  });

  it("give a failure to save back instead of stopping", async () => {
    const file = join(folder, "a-file");
    writeFileSync(file, "x");
    const vectors = openVectors(join(file, "vectors.bin"), "model one", embed);
    await vectors.embed("alpha");
    assert.ok(vectors.save() instanceof Error);
  });

  it("do not hold the texts, and never hold questions", async () => {
    const file = join(folder, "private.bin");
    const vectors = openVectors(file, "model one", embed);
    const passage = { heading: "Secret", questions: [], text: "classified words" };
    const index = await createIndex([passage], embed, { closestTexts: 2 }, vectors.embed);
    await index.rank("what is the secret");
    vectors.save();
    assert.equal(vectors.counts.made, 1);
    assert.doesNotMatch(readFileSync(file, "utf8"), /classified|secret/i);
  });
});
