// Proposes the limits of answering from your own questions. Changes nothing.
//   node tools/limits.js
// The questions are in questions.json beside your documents. For the demo the question sets of
// the tests are used.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadDefaults, loadSettings } from "../src/config/load.js";
import { createDecider } from "../src/decider/decider.js";
import { createEmbedder } from "../src/embedder/embedder.js";
import { createIndex } from "../src/index/index.js";
import { choose, count, crossCount } from "../src/limits/choose.js";
import { chooseFolder, readFolder } from "../src/reader/folder.js";
import { fill } from "../src/text/fill.js";

const root = join(import.meta.dirname, "..");

try {
  const documents = chooseFolder(root, loadDefaults(root));
  const settings = loadSettings(root, documents);
  const { messages, limits: rules, measure, decider } = settings;
  const read = (path) => JSON.parse(readFileSync(path, "utf8"));
  const own = join(documents, rules.questions);
  const demo = documents === join(root, settings.folders.demo);
  if (!existsSync(own) && !demo) throw new Error(fill(messages.noQuestions, { path: own }));
  const questions = existsSync(own)
    ? read(own)
    : [measure.development, measure.traps].flatMap((name) => read(join(root, measure.questions, name)));

  const { passages } = readFolder(documents, settings.documents, messages);
  const embed = await createEmbedder(settings.model, join(root, settings.folders.models), messages);
  const index = await createIndex(passages, embed, settings.model);
  const decide = createDecider(index, decider);
  const id = (passage) => `${passage.file} | ${passage.heading}`;
  const known = new Set(passages.map(id));

  const items = [];
  for (const { question, file, heading } of questions) {
    const right = file ? id({ file, heading }) : null;
    if (typeof question !== "string" || (right && !known.has(right))) {
      throw new Error(fill(messages.badQuestion, { question: JSON.stringify({ question, file, heading }) }));
    }
    // Listed questions, greetings and single words are not judged by the limits
    if ((await decide(question)).reason !== "model") continue;
    const hits = (await index.rank(question)).map((hit) => ({ id: id(hit.passage), score: hit.score }));
    items.push({ hits, right });
  }
  const uncovered = items.filter((item) => item.right === null).length;
  if (uncovered < rules.fewestUncovered || items.length - uncovered < rules.fewestCovered) {
    throw new Error(fill(messages.tooFewQuestions, { covered: rules.fewestCovered, uncovered: rules.fewestUncovered }));
  }

  const proposed = choose(items, rules, rules.leads, decider.choices);
  const tell = (message, found) =>
    console.log(fill(message, { ...found, covered: items.length - uncovered, uncovered }));
  console.log(fill(messages.limitsNow, decider));
  tell(messages.limitsCounted, count(items, decider, decider.choices));
  console.log(fill(messages.limitsProposed, proposed));
  tell(messages.limitsCounted, count(items, proposed, decider.choices));
  console.log(messages.limitsOnOthers);
  tell(messages.limitsCounted, crossCount(items, rules, rules.leads, decider.choices, rules.parts));
  console.log(fill(messages.limitsHow, { path: join(documents, settings.documents.ownSettings) }));
  console.log(JSON.stringify({ decider: proposed }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
