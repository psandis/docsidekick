import { normalise } from "../reader/normalise.js";

/** @typedef {import("../reader/markdown.js").Passage} Passage */

/**
 * @typedef {object} Decision
 * @property {"answer"|"choice"|"unknown"|"short"|"welcome"} kind
 * @property {"greeting"|"listed"|"headings"|"model"} reason
 * @property {Passage[]} passages
 * @property {number} [score]  of the best passage, when the model was asked
 * @property {number} [lead]  how far it is ahead of the next
 */

/**
 * The only place that chooses what kind of reply a question gets.
 * @param {{ passages: Passage[], rank: (question: string) => Promise<{ passage: Passage, score: number }[]> }} index
 */
export function createDecider(index, rules) {
  const listed = new Map(
    index.passages.flatMap((passage) => passage.questions.map((question) => [normalise(question), passage])),
  );
  const openings = new Set([...rules.greetings, ...rules.helpWords].map(normalise));

  const reply = (kind, reason, passages = [], measured = {}) => ({ kind, reason, passages, ...measured });

  // A word or two carry too little meaning to compare: they are matched to headings only
  function fromHeadings(typed) {
    const words = typed.split(" ").filter((word) => word.length >= rules.shortestHeadingWord);
    const found = index.passages.filter((passage) => {
      const heading = normalise(passage.heading).split(" ");
      return words.length > 0 && words.every((word) => heading.includes(word));
    });
    if (found.length === 0) return reply("short", "headings");
    return reply("choice", "headings", found.slice(0, rules.choices));
  }

  async function fromModel(question) {
    const [best, next, ...rest] = await index.rank(question);
    const hits = [best, next, ...rest].filter(Boolean);
    const lead = best.score - (next?.score ?? 0);
    const measured = { score: best.score, lead };
    if (best.score >= rules.sure && lead >= rules.lead) {
      return reply("answer", "model", [best.passage], measured);
    }
    const near = hits.slice(0, rules.choices).filter((hit) => hit.score >= rules.offer);
    if (near.length === 0) return reply("unknown", "model", [], measured);
    return reply("choice", "model", near.map((hit) => hit.passage), measured);
  }

  /** @returns {Promise<Decision>} */
  return async function decide(question) {
    const typed = normalise(question);
    if (openings.has(typed)) return reply("welcome", "greeting");
    const same = listed.get(typed);
    if (same) return reply("answer", "listed", [same]);
    if (typed.split(" ").length <= rules.shortInputWords) return fromHeadings(typed);
    return fromModel(question.trim());
  };
}
