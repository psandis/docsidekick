// Asks the question sets of the demo and counts the answers. It asks the model once for each.
//   npm run measure [-- the id of a model]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createAnswerer } from "../src/answer/answer.js";
import { loadDefaults, loadKeys, loadSettings } from "../src/config/load.js";
import { findModels } from "../src/model/model.js";
import { readFolder } from "../src/reader/folder.js";
import { fill } from "../src/text/fill.js";

const root = join(import.meta.dirname, "..");
loadKeys(root);
const demo = join(root, loadDefaults(root).folders.demo);
const settings = loadSettings(root, demo);
const { messages, measure } = settings;
const { passages } = readFolder(demo, settings.documents, messages);
const ready = (await findModels(settings, messages)).filter((model) => model.ready);
const wanted = process.argv[2] ?? ready[0]?.id;
const model = ready.find((item) => item.id === wanted);
if (!model) throw new Error(fill(messages.unknownModel, { id: wanted, ids: ready.map((item) => item.id).join(", ") }));
const answer = createAnswerer(passages, settings.answer, settings.documents.questionPrefix, messages);
const read = (name) => JSON.parse(readFileSync(join(root, measure.questions, name), "utf8"));

const listed = passages.flatMap(({ file, heading, questions }) => questions.map((question) => ({ question, file, heading })));
const development = read(measure.development);
const traps = read(measure.traps);

async function all(items) {
  const replies = [];
  const atOnce = model.here ? 1 : measure.atOnce;
  let next = 0;
  const work = async () => {
    while (next < items.length) {
      const item = items[next++];
      replies.push({ item, ...(await answer(item.question, model.ask).catch((error) => ({ kind: "failed", detail: error.message }))) });
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
  return replies;
}
const count = (replies, wanted) => replies.filter(wanted).length;
const from = ({ item, passage }) => passage?.file === item.file && passage?.heading === item.heading;

const known = await all(listed);
const asked = await all(development);
const uncovered = await all(traps);
console.log(model.label);
console.log(fill(messages.measuredListed, { right: count(known, from), all: listed.length }));
console.log(
  fill(messages.measuredWordings, {
    all: development.length,
    right: count(asked, from),
    other: count(asked, (reply) => reply.passage && !from(reply)),
    missed: count(asked, (reply) => reply.kind === "unknown"),
  }),
);
console.log(
  fill(messages.measuredTraps, {
    all: traps.length,
    answered: count(uncovered, (reply) => reply.kind === "answer"),
    refused: count(uncovered, (reply) => reply.kind === "unknown"),
  }),
);
const failed = [...asked, ...uncovered].filter((reply) => reply.kind === "failed");
if (failed.length > 0) {
  console.log(fill(messages.measuredFailed, { count: failed.length }), failed[0].detail);
  process.exitCode = 1;
}
for (const reply of asked.filter((item) => !from(item))) console.log("-", reply.item.question, "=>", reply.passage?.heading ?? reply.kind);
for (const reply of uncovered.filter((item) => item.kind === "answer")) console.log("-", reply.item.question, "=>", reply.text);
