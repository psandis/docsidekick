// Puts the parts together, serves the page and opens it
//   npm start [-- --no-open]
import { join } from "node:path";
import { createAnswerer, shown } from "../src/answer/answer.js";
import { loadDefaults, loadKeys, loadSettings } from "../src/config/load.js";
import { findModels } from "../src/model/model.js";
import { chooseFolder, readFolder, unreadOwn } from "../src/reader/folder.js";
import { openBrowser } from "../src/server/browser.js";
import { createPageServer } from "../src/server/server.js";
import { fill } from "../src/text/fill.js";

const root = join(import.meta.dirname, "..");

try {
  loadKeys(root);
  const defaults = loadDefaults(root);
  if (unreadOwn(root, defaults)) {
    const kinds = defaults.documents.extensions.join(", ");
    console.log(fill(defaults.messages.ownUnread, { folder: join(root, defaults.folders.own), kinds }));
  }
  const folder = chooseFolder(root, defaults);
  const settings = loadSettings(root, folder);
  const { messages, server: rules } = settings;
  const { files, passages, skipped } = readFolder(folder, settings.documents, messages);
  const find = () => findModels(settings, messages);
  const ready = (await find()).filter((model) => model.ready);
  const server = createPageServer({
    settings,
    web: join(root, settings.folders.web),
    answer: createAnswerer(passages, settings.answer, settings.documents.questionPrefix, messages),
    topics: passages.map(shown),
    findModels: find,
  });
  server.on("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? fill(messages.portInUse, rules) : error.message);
    process.exitCode = 1;
  });
  server.listen(rules.port, rules.host, () => {
    console.log(fill(messages.started, rules));
    console.log(fill(messages.read, { files: files.length, passages: passages.length, folder }));
    for (const item of skipped) console.log(fill(messages.leftOut, item));
    for (const model of ready) console.log(fill(model.here ? messages.modelHere : messages.modelReady, model));
    if (ready.length === 0) console.log(messages.modelsNone);
    console.log(messages.stop);
    if (settings.start.openBrowser && !process.argv.includes("--no-open")) openBrowser(settings.start, rules.port, messages);
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
