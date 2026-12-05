/**
 * @typedef {object} Asked  a question that the engine had to judge
 * @property {{ id: string, score: number }[]} hits  passages in order
 * @property {string | null} right  the passage that answers it, or null when none does
 */

const lead = (hits) => hits[0].score - (hits[1]?.score ?? 0);
const sureAt = (item, limits) => item.hits[0].score >= limits.sure && lead(item.hits) >= limits.lead;

/** What a set of limits does to a set of questions */
export function count(items, limits, choices) {
  const result = { direct: 0, offered: 0, wrong: 0, missed: 0, trapsAnswered: 0, trapsOffered: 0, trapsUnknown: 0 };
  for (const item of items) {
    const sure = sureAt(item, limits);
    const near = item.hits.slice(0, choices).filter((hit) => hit.score >= limits.offer);
    if (item.right === null) {
      result[sure ? "trapsAnswered" : near.length > 0 ? "trapsOffered" : "trapsUnknown"] += 1;
    } else if (sure) {
      result[item.hits[0].id === item.right ? "direct" : "wrong"] += 1;
    } else {
      result[near.some((hit) => hit.id === item.right) ? "offered" : "missed"] += 1;
    }
  }
  return result;
}

const down = (value) => Math.floor(value * 1000) / 1000;
const up = (value) => Math.ceil(value * 1000) / 1000;

/**
 * Chooses the limits by a fixed rule. First the limits of answering directly: as many right
 * answers as possible while no more than the allowed share of uncovered questions is answered,
 * and among equals the fewest wrong ones. Then the lowest limit of offering at which no more
 * than the allowed share of uncovered questions is shown choices.
 * @param {Asked[]} items
 */
export function choose(items, rules, leads, choices) {
  const uncovered = items.filter((item) => item.right === null);
  const mayAnswer = Math.floor(rules.answeredShare * uncovered.length);
  const mayOffer = Math.floor(rules.offeredShare * uncovered.length);
  const tops = [...new Set(items.map((item) => down(item.hits[0].score)))].sort((a, b) => b - a);
  // Above every score: nothing is answered directly
  let best = { sure: up(tops[0] ?? 0) + 0.001, lead: 0, direct: 0, wrong: 0 };
  for (const sure of tops) {
    for (const ahead of leads) {
      const found = count(items, { sure, lead: ahead, offer: 0 }, choices);
      if (found.trapsAnswered > mayAnswer) continue;
      if (found.direct > best.direct || (found.direct === best.direct && found.wrong < best.wrong)) {
        best = { sure, lead: ahead, direct: found.direct, wrong: found.wrong };
      }
    }
  }
  const limits = { sure: down(best.sure), lead: best.lead, offer: 0 };
  const open = uncovered.filter((item) => !sureAt(item, limits)).map((item) => item.hits[0].score).sort((a, b) => b - a);
  if (open.length > mayOffer) limits.offer = up(open[mayOffer] + 0.0005);
  return limits;
}

/** The limits chosen on most of the questions and counted on the rest: nearer to real use */
export function crossCount(items, rules, leads, choices, parts) {
  const total = {};
  for (let part = 0; part < parts; part++) {
    const limits = choose(items.filter((_, i) => i % parts !== part), rules, leads, choices);
    for (const [name, value] of Object.entries(count(items.filter((_, i) => i % parts === part), limits, choices))) {
      total[name] = (total[name] ?? 0) + value;
    }
  }
  return total;
}
