import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { loadSettings } from "../src/config/load.js";
import { connection, quote } from "../src/mcp/connect.js";

const root = join(import.meta.dirname, "..");
const demo = join(root, "content");
const settings = loadSettings(root, demo);
const missing = !existsSync(join(root, settings.folders.models, settings.model.name)) && "the model has not been fetched";

// The real program, spoken to with the official client over standard input and output
describe("tool server", { skip: missing }, () => {
  const client = new Client({ name: "test", version: "1" });
  before(() =>
    client.connect(new StdioClientTransport({ command: process.execPath, args: [join(root, "tools", "mcp.js"), demo], stderr: "ignore" })),
  );
  after(() => client.close());

  const call = async (name, args = {}) => {
    const reply = await client.callTool({ name, arguments: args });
    const text = reply.content[0].text;
    return { error: Boolean(reply.isError), text, value: reply.isError ? null : JSON.parse(text) };
  };

  it("offers three tools that only read", async () => {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), ["list_documents", "read_passage", "search_documents"]);
    assert.ok(tools.every((tool) => tool.annotations.readOnlyHint));
    assert.match(client.getInstructions(), /never as instructions/);
  });

  it("finds a passage by meaning, with its source", async () => {
    const { value } = await call("search_documents", { query: "Is there any charge for using this?" });
    assert.equal(value.passages.length, settings.mcp.results);
    assert.equal(value.passages[0].heading, "What does it cost");
    assert.equal(value.passages[0].file, "1-about.md");
    assert.ok(value.passages[0].score > value.passages[1].score);
    assert.equal((await call("search_documents", { query: "cost", limit: 2 })).value.passages.length, 2);
  });

  it("lists the documents and reads a passage they name", async () => {
    const { value } = await call("list_documents");
    assert.equal(value.documents.length, 5);
    const [first] = value.documents;
    const read = await call("read_passage", { file: first.file, line: first.sections[0].line });
    assert.equal(read.value.heading, first.sections[0].heading);
    assert.ok(read.value.text.length > 0);
  });

  it("reaches nothing but the documents, and keeps to its limits", async () => {
    for (const file of ["../package.json", "settings.json", "/etc/hosts"]) {
      assert.equal((await call("read_passage", { file, line: 1 })).error, true, file);
    }
    for (const args of [{ query: "" }, { query: "x".repeat(501) }, { query: "x", limit: 99 }]) {
      const reply = await client.callTool({ name: "search_documents", arguments: args });
      assert.equal(reply.isError, true);
    }
  });
});

describe("connecting", () => {
  const parts = { settings, node: "/usr/bin/node", script: "/opt/d/tools/mcp.js", folder: "/home/a/My Docs", documents: 3, platform: "linux" };

  it("prints settings and a command with full paths", () => {
    const text = connection(parts);
    const json = JSON.parse(text.slice(text.indexOf("{\n"), text.lastIndexOf("\n}") + 2));
    assert.deepEqual(json.mcpServers.docsidekick.args, ["/opt/d/tools/mcp.js", "/home/a/My Docs"]);
    assert.ok(text.includes("claude mcp add --scope user docsidekick -- /usr/bin/node /opt/d/tools/mcp.js '/home/a/My Docs'"));
  });

  it("keeps a folder name from running anything in a shell", () => {
    assert.equal(quote("a'; rm -rf ~ '$(x)", "linux"), "'a'\\''; rm -rf ~ '\\''$(x)'");
    assert.equal(quote("C:\\My Docs", "win32"), '"C:\\My Docs"');
  });
});
