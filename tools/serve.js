// Puts the parts together and serves the page
//   node tools/serve.js
import { join } from "node:path";
import { createDecider } from "../src/decider/decider.js";
import { openBrowser } from "../src/install/browser.js";
import { createPageServer } from "../src/server/server.js";
import { fill } from "../src/text/fill.js";
import { createWriter, shown } from "../src/writers/writers.js";
import { openIndex, readDocuments, root } from "./documents.js";

try {
  const documents = readDocuments(undefined, console.log);
  const { folder, settings, passages, files, skipped } = documents;
  const { messages, server: rules } = settings;
  const { index, counts } = await openIndex(documents, console.log);
  const server = createPageServer({
    settings,
    web: join(root, settings.folders.web),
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
    console.log(fill(messages.read, { files: files.length, passages: passages.length, folder }));
    for (const item of skipped) console.log(fill(messages.leftOut, item));
    console.log(fill(messages.vectors, counts));
    console.log(messages.stop);
    if (process.argv.includes("--open")) openBrowser(settings.start, rules.port, messages);
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
