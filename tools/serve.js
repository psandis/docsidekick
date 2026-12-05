// Puts the parts together and serves the page
//   node tools/serve.js
import { join } from "node:path";
import { openVectors } from "../src/cache/vectors.js";
import { loadDefaults, loadSettings } from "../src/config/load.js";
import { createDecider } from "../src/decider/decider.js";
import { createEmbedder, modelIdentity } from "../src/embedder/embedder.js";
import { createIndex } from "../src/index/index.js";
import { openBrowser } from "../src/install/browser.js";
import { chooseFolder, readFolder } from "../src/reader/folder.js";
import { createPageServer } from "../src/server/server.js";
import { fill } from "../src/text/fill.js";
import { createWriter, shown } from "../src/writers/writers.js";

const root = join(import.meta.dirname, "..");

try {
  const documents = chooseFolder(root, loadDefaults(root));
  const settings = loadSettings(root, documents);
  const { messages, folders, server: rules } = settings;
  const { passages, files, skipped } = readFolder(documents, settings.documents, messages);
  const models = join(root, folders.models);
  const embed = await createEmbedder(settings.model, models, messages);
  const path = join(root, folders.cache, settings.cache.vectors);
  const vectors = openVectors(path, modelIdentity(settings.model, models), embed);
  if (vectors.unusable) console.log(fill(messages.vectorsUnusable, { path }));
  const index = await createIndex(passages, embed, settings.model, vectors.embed);
  vectors.save();
  const server = createPageServer({
    settings,
    web: join(root, folders.web),
    decide: createDecider(index, settings.decider),
    write: createWriter(settings.writer, messages),
    // Where something is sent away, the page says so, whatever a folder's own texts say
    notice: settings.writer.type === "quote" ? "" : fill(settings.writer.notice, { host: new URL(settings.writer.url).host }),
    topics: passages.map(shown),
  });
  server.on("error", (error) => {
    console.error(error.code === "EADDRINUSE" ? fill(messages.portInUse, rules) : error.message);
    process.exitCode = 1;
  });
  server.listen(rules.port, rules.host, () => {
    console.log(fill(messages.started, rules));
    console.log(fill(messages.read, { files: files.length, passages: passages.length, folder: documents }));
    for (const item of skipped) console.log(fill(messages.leftOut, item));
    console.log(fill(messages.vectors, vectors.counts));
    console.log(messages.stop);
    if (process.argv.includes("--open")) openBrowser(settings.start, rules.port, messages);
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
