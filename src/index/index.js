/** @typedef {import("../reader/markdown.js").Passage} Passage */

// The texts by which a passage can be found: its listed questions, and its heading with its text
export const textsOf = (passage) => [
  ...passage.questions,
  `${passage.heading}. ${passage.text.replace(/\n/g, " ")}`,
];

// The vectors are of length one, so their product tells how alike they are
const likeness = (a, b) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
};

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Keeps the vectors in memory and puts passages in order for a question. A passage scores the
 * mean of its closest texts.
 * @param {Passage[]} passages
 * @param {(text: string) => Promise<ArrayLike<number>>} embed
 * @param {{ closestTexts: number }} rules
 * @param {(text: string) => Promise<ArrayLike<number>>} [embedDocument]  for the texts of the
 *   documents, which may be saved. Questions always go to embed and are never saved.
 */
export async function createIndex(passages, embed, rules, embedDocument = embed) {
  const entries = [];
  for (const passage of passages) {
    const vectors = [];
    for (const text of textsOf(passage)) vectors.push(await embedDocument(text));
    entries.push({ passage, vectors });
  }

  return {
    passages,
    async rank(question) {
      const asked = await embed(question);
      return entries
        .map(({ passage, vectors }) => {
          const scores = vectors.map((vector) => likeness(asked, vector)).sort((a, b) => b - a);
          return { passage, score: mean(scores.slice(0, rules.closestTexts)) };
        })
        .sort((a, b) => b.score - a.score);
    },
  };
}
