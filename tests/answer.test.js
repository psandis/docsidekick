import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { createAnswerer } from "../src/answer/answer.js";
import { loadDefaults } from "../src/config/load.js";

const { answer: rules, messages } = loadDefaults(join(import.meta.dirname, ".."));
const passages = [
  { file: "a.md", line: 3, heading: "Cost", questions: ["What does it cost?"], text: "The tool is **free**.\nIt isn't\nsold." },
  { file: "b.md", line: 1, heading: "Look", questions: [], text: "The colours are in the settings." },
];

function answerer(reply) {
  const asked = [];
  const ask = async (parts) => {
    asked.push(parts);
    return typeof reply === "string" ? reply : JSON.stringify(reply);
  };
  const answer = createAnswerer(passages, rules, "Q:", messages);
  return { answer: (question) => answer(question, ask), asked };
}

describe("answering", () => {
  it("gives a listed question its passage without asking the model", async () => {
    const { answer, asked } = answerer("");
    assert.deepEqual(await answer("what does it COST"), {
      kind: "answer",
      passage: { file: "a.md", line: 3, heading: "Cost", text: passages[0].text },
    });
    assert.equal(asked.length, 0);
  });

  it("gives the model all documents and the question", async () => {
    const { answer, asked } = answerer({ answer: null, quote: null });
    await answer(" Is it sold? ");
    assert.equal(asked[0].question, "Is it sold?");
    assert.match(asked[0].documents, /FILE a\.md[\s\S]*## Cost\nQ: What does it cost\?\nThe tool is[\s\S]*FILE b\.md/);
  });

  it("shows an answer with the place of its quote", async () => {
    const { answer } = answerer('```json\n{"answer":"No, it is free.","quote":"The tool is free. It isn’t sold."}\n```');
    const reply = await answer("Is it sold?");
    assert.equal(reply.text, "No, it is free.");
    assert.equal(reply.passage.file, "a.md");
    assert.equal(reply.passage.line, 3);
  });

  it("does not show an answer whose quote is not in the documents", async () => {
    for (const quote of ["The tool costs 5 euros.", "The tool is free. The colours are in the settings.", "Cost", "free", ""]) {
      assert.deepEqual(await answerer({ answer: "Yes.", quote }).answer("Is it?"), { kind: "unknown" }, quote);
    }
  });

  it("does not know when the model finds nothing or replies with something else", async () => {
    for (const reply of [{ answer: null, quote: null }, "I think so.", "", "{", "null", { answer: 5, quote: "The tool is free." }]) {
      assert.deepEqual(await answerer(reply).answer("Is it?"), { kind: "unknown" });
    }
  });

  it("refuses more text than the limit at the start", () => {
    assert.throws(() => createAnswerer(passages, { ...rules, maxCharacters: 50 }, "Q:", messages), /The limit is 50/);
  });
});
