import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { createDecider } from "../src/decider/decider.js";
import { createIndex, textsOf } from "../src/index/index.js";

const settings = loadDefaults(join(import.meta.dirname, ".."));
const rules = { ...settings.decider, sure: 0.5, lead: 0.1, offer: 0.2, choices: 2 };
const passage = (heading, questions = []) => ({ file: "a.md", line: 1, heading, questions, text: `${heading} text.` });
const passages = [passage("Publishing", ["How do I publish it?"]), passage("What does it cost"), passage("Privacy")];

// A stand-in for the model: the scores are given, so that each rule can be tried alone
const decide = (...scores) =>
  createDecider(
    { passages, rank: async () => scores.map((score, i) => ({ passage: passages[i], score })) },
    rules,
  );
const headings = (decision) => decision.passages.map((item) => item.heading);

describe("decider", () => {
  it("greets without asking the model", async () => {
    assert.equal((await decide()("Hello!")).kind, "welcome");
    assert.equal((await decide()("What can I ask?")).kind, "welcome");
  });

  it("answers a listed question exactly", async () => {
    const decision = await decide()("how do i publish it");
    assert.deepEqual([decision.kind, decision.reason, headings(decision)], ["answer", "listed", ["Publishing"]]);
  });

  it("matches a word or two to headings only", async () => {
    assert.deepEqual(headings(await decide()("cost")), ["What does it cost"]);
    assert.equal((await decide()("food")).kind, "short");
    assert.equal((await decide()("??")).kind, "short");
  });

  it("answers when the best is high and clearly ahead", async () => {
    assert.equal((await decide(0.7, 0.3, 0.1)("is this a long question")).kind, "answer");
  });

  it("offers choices when close or not sure, within the limit", async () => {
    assert.deepEqual(headings(await decide(0.7, 0.65, 0.6)("is this a long question")), [
      "Publishing",
      "What does it cost",
    ]);
    assert.equal((await decide(0.3, 0.1, 0.1)("is this a long question")).passages.length, 1);
  });

  it("does not know when nothing is near", async () => {
    assert.equal((await decide(0.1, 0.05, 0)("is this a long question")).kind, "unknown");
  });
});

describe("index", () => {
  it("scores a passage by the mean of its closest texts", async () => {
    const two = [passage("A", ["first", "second"]), passage("B", ["third"])];
    const vectors = { first: [1, 0], second: [0.5, 0], third: [0.8, 0], question: [1, 0] };
    const index = await createIndex(two, async (text) => vectors[text] ?? [0, 0], { closestTexts: 2 });
    const ranked = await index.rank("question");
    assert.deepEqual(
      ranked.map((hit) => [hit.passage.heading, hit.score]),
      [["A", 0.75], ["B", 0.4]],
    );
    assert.deepEqual(textsOf(two[1]), ["third", "B. B text."]);
  });
});
