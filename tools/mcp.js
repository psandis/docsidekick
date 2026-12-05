// The server an assistant starts, over standard input and output
//   node tools/mcp.js [folder of documents]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createToolServer } from "../src/mcp/server.js";
import { fill } from "../src/text/fill.js";
import { openIndex, readDocuments, root } from "./documents.js";

try {
  const documents = readDocuments(process.argv[2], console.error);
  const { settings, files } = documents;
  const { index } = await openIndex(documents, console.error);
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  // Standard output belongs to the protocol, so the greeting goes to standard error
  console.error(fill(settings.messages.mcpReady, { documents: files.length }));
  await createToolServer({ settings, index, version }).connect(new StdioServerTransport());
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
