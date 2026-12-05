// Asks the question sets of the demo and counts the replies. With --save the replies are
// saved as the comparison point of the tests.
//   node tools/measure.js [--save]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadDefaults, loadSettings } from "../src/config/load.js";
import { createDecider } from "../src/decider/decider.js";
import { createEmbedder } from "../src/embedder/embedder.js";
import { createIndex } from "../src/index/index.js";
import { readFolder } from "../src/reader/folder.js";
import { fill } from "../src/text/fill.js";

const root = join(import.meta.dirname, "..");
const demo = join(root, loadDefaults(root).folders.demo);
const settings = loadSettings(root, demo);
const { messages, measure } = settings;
const read = (name) => JSON.parse(readFileSync(join(root, measure.questions, name), "utf8"));

const { passages } = readFolder(demo, settings.documents, messages);
const embed = await createEmbedder(settings.model, join(root, settings.folders.models), messages);
const decide = createDecider(await createIndex(passages, embed, settings.model), settings.decider);

const named = (passage) => `${passage.file} | ${passage.heading}`;
async function ask(question) {
  const { kind, passages: found } = await decide(question);
  return { question, kind, passages: found.map(named) };
}

const development = read(measure.development);
const counts = { direct: 0, offered: 0, wrong: 0, missed: 0 };
const replies = { development: [], traps: [] };
for (const item of development) {
  const reply = await ask(item.question);
  replies.development.push(reply);
  const hit = reply.passages.includes(`${item.file} | ${item.heading}`);
  if (reply.kind === "answer") counts[hit ? "direct" : "wrong"] += 1;
  else if (reply.kind === "choice" && hit) counts.offered += 1;
  else counts.missed += 1;
}
const traps = { answer: 0, choice: 0, unknown: 0 };
for (const item of read(measure.traps)) {
  const reply = await ask(item.question);
  replies.traps.push(reply);
  traps[reply.kind] += 1;
}
let right = 0;
const listed = passages.flatMap((passage) => passage.questions.map((question) => ({ question, passage })));
for (const { question, passage } of listed) {
  const reply = await ask(question);
  if (reply.kind === "answer" && reply.passages[0] === named(passage)) right += 1;
}

console.log(fill(messages.measuredListed, { right, all: listed.length }));
console.log(fill(messages.measuredWordings, { all: development.length, ...counts }));
console.log(fill(messages.measuredTraps, { all: replies.traps.length, ...traps }));

if (process.argv.includes("--save")) {
  const path = join(root, measure.baseline);
  const measured = new Date().toISOString().slice(0, 10);
  // The processor is saved too: another kind computes the scores a little differently
  writeFileSync(path, `${JSON.stringify({ measured, processor: process.arch, ...replies }, null, 2)}\n`);
  console.log(fill(messages.measuredSaved, { path }));
}
