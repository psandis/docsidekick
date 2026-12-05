import { fill } from "../text/fill.js";

/** @typedef {import("../decider/decider.js").Decision} Decision */

export const shown = ({ file, line, heading, text }) => ({ file, line, heading, text });

const asWritten = (decision) => ({ kind: decision.kind, passages: decision.passages.map(shown) });

// Gives the passages as they are written
const quote = () => async (_question, decision) => asWritten(decision);

// Only a question that the engine had to judge is worth asking a model about: a listed
// question has its exact answer already, and without passages there is nothing to word
const needsWording = (decision) => decision.reason === "model" && decision.passages.length > 0;

const prompt = (rules, question, passages) =>
  fill(rules.prompt, {
    question,
    passages: passages
      .map((item) => fill(rules.passage, { source: `${item.file}:${item.line}`, heading: item.heading, text: item.text }))
      .join("\n\n"),
  });

const bare = (text) => text.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();

// Models add a full stop, quotes or a reason to the word they were asked to reply with
const findsNoAnswer = (text, word) =>
  bare(text) === bare(word) || (text.startsWith(word) && !/^[\p{L}\p{N}]/u.test(text.slice(word.length)));

// A model behind an interface of the kind OpenAI offers, also offered by others and by runners
// on one's own computer. It is given the question and the chosen passages, and no tools. If it
// cannot be asked, the passages are quoted as without it.
const compatible = (rules, messages, { fetch: send, env, log }) => {
  if (!rules.url || !rules.model) throw new Error(messages.writerUnset);
  const address = `${rules.url.replace(/\/+$/, "")}/chat/completions`;

  return async (question, decision) => {
    if (!needsWording(decision)) return asWritten(decision);
    const headers = { "content-type": "application/json" };
    if (rules.keyVariable) {
      const key = env[rules.keyVariable];
      if (!key) {
        log(fill(messages.writerNoKey, { variable: rules.keyVariable }));
        return asWritten(decision);
      }
      headers.authorization = `Bearer ${key}`;
    }
    try {
      const response = await send(address, {
        method: "POST",
        headers,
        // A redirect could carry the key somewhere else
        redirect: "error",
        signal: AbortSignal.timeout(rules.timeoutSeconds * 1000),
        body: JSON.stringify({
          ...rules.request,
          model: rules.model,
          messages: [
            { role: "system", content: fill(rules.instructions, { none: rules.noAnswer }) },
            { role: "user", content: prompt(rules, question, decision.passages) },
          ],
        }),
      });
      if (!response.ok) throw new Error(String(response.status));
      const text = (await response.json()).choices?.[0]?.message?.content?.trim();
      if (!text) throw new Error(messages.writerEmpty);
      if (findsNoAnswer(text, rules.noAnswer)) return { kind: "unknown", passages: [] };
      return { kind: "answer", text, passages: decision.passages.map(shown) };
    } catch (error) {
      // Neither the question nor the key is written to the log
      log(fill(messages.writerFailed, { detail: error.message }));
      return asWritten(decision);
    }
  };
};

// The only list of writers: the settings name one of these
const writers = new Map([
  ["quote", quote],
  ["openai-compatible", compatible],
]);

export function createWriter(rules, messages, world = { fetch, env: process.env, log: console.error }) {
  const writer = writers.get(rules.type);
  if (!writer) throw new Error(fill(messages.noWriter, { name: rules.type }));
  return writer(rules, messages, world);
}
