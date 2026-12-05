// Prints how to connect the documents to an assistant. Changes nothing.
//   node tools/connect.js [folder of documents]
import { join } from "node:path";
import { connection } from "../src/mcp/connect.js";
import { readDocuments, root } from "./documents.js";

try {
  const { folder, settings, files } = readDocuments(process.argv[2], console.log);
  console.log(
    connection({
      settings,
      node: process.execPath,
      script: join(root, "tools", "mcp.js"),
      folder,
      documents: files.length,
      platform: process.platform,
    }),
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
