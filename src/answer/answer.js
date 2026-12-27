import { normalise } from "../reader/normalise.js";
import { fill } from "../text/fill.js";

/** @typedef {import("../reader/markdown.js").Passage} Passage */

export const shown = ({ file, line, heading, text }) => ({ file, line, heading, text });

// Models change quotation marks, line breaks and Markdown signs when they copy. Words, numbers
// and all other signs must be the same.
const plain = (text) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[*_`|>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function readReply(reply) {
  try {
    const { answer, quote } = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
    return typeof answer === "string" && typeof quote === "string" ? { answer: answer.trim(), quote: plain(quote) } : null;
  } catch {
    return null;
  }
}

/** The documents as the model is given them */
export const asText = (passages, prefix) =>
  Object.entries(Object.groupBy(passages, (passage) => passage.file))
    .map(([file, parts]) =>
      [
        `FILE ${file}`,
        ...parts.map(({ heading, questions, text }) =>
          [`## ${heading}`, ...questions.map((question) => `${prefix} ${question}`), text].join("\n"),
        ),
      ].join("\n\n"),
    )
    .join("\n\n");

/**
 * Answers a question. A listed question gets its passage as it is written. Otherwise the model
 * answers, and its answer is given only when its quote is found in the documents.
 * @param {Passage[]} passages
 */
export function createAnswerer(passages, rules, prefix, messages) {
  const documents = asText(passages, prefix);
  if (documents.length > rules.maxCharacters) {
    throw new Error(fill(messages.documentsTooLong, { size: documents.length, limit: rules.maxCharacters }));
  }
  const listed = new Map(
    passages.flatMap((passage) => passage.questions.map((question) => [normalise(question), passage])),
  );
  const unknown = { kind: "unknown" };

  /** @param {(parts: { rules: string, documents: string, question: string }) => Promise<string>} ask */
  return async function answer(question, ask) {
    const same = listed.get(normalise(question));
    if (same) return { kind: "answer", passage: shown(same) };
    const said = readReply(await ask({ rules: rules.instructions, documents, question: question.trim() }));
    if (!said?.answer || said.quote.length < rules.shortestQuote) return unknown;
    const source = passages.find((passage) => plain(passage.text).includes(said.quote));
    return source ? { kind: "answer", text: said.answer, quote: said.quote, passage: shown(source) } : unknown;
  };
}
