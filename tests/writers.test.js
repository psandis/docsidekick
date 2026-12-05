import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { loadDefaults, loadSettings } from "../src/config/load.js";
import { createWriter } from "../src/writers/writers.js";

const root = join(import.meta.dirname, "..");
const defaults = loadDefaults(root);
const { messages } = defaults;
const folder = mkdtempSync(join(tmpdir(), "docsidekick-writers-"));
const passage = { file: "a.md", line: 3, heading: "Cost", questions: [], text: "It is free." };
const judged = { kind: "choice", reason: "model", passages: [passage] };

// A stand-in for a model service on this computer. No real service is ever called.
let reply;
let received = [];
const service = createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    received.push({ path: request.url, authorization: request.headers.authorization, body: JSON.parse(body) });
    reply(response);
  });
});
const says = (content) => (response) => response.end(JSON.stringify({ choices: [{ message: { content } }] }));
let url;

before(() => new Promise((done) => service.listen(0, "127.0.0.1", done)).then(() => (url = `http://127.0.0.1:${service.address().port}/v1/`)));
after(() => {
  service.closeAllConnections();
  service.close();
  rmSync(folder, { recursive: true, force: true });
});
beforeEach(() => {
  received = [];
  reply = says("It costs nothing [a.md:3].");
});

function writer(changes = {}, env = { MODEL_KEY: "secret-value" }) {
  const logged = [];
  const rules = { ...defaults.writer, type: "openai-compatible", url, model: "m", keyVariable: "MODEL_KEY", ...changes };
  return { write: createWriter(rules, messages, { fetch, env, log: (line) => logged.push(line) }), logged };
}
const quoted = { kind: "choice", passages: [{ file: "a.md", line: 3, heading: "Cost", text: "It is free." }] };

describe("quote writer", () => {
  it("gives the passages as written and asks nobody", async () => {
    const write = createWriter(defaults.writer, messages);
    assert.deepEqual(await write("q", judged), quoted);
    assert.equal(received.length, 0);
  });

  it("is chosen only by its name", () => {
    for (const type of ["nobody", "toString"]) {
      assert.throws(() => createWriter({ ...defaults.writer, type }, messages), /no writer/);
    }
  });
});

describe("compatible writer", () => {
  it("sends the question and the passages, and shows what the model says", async () => {
    const { write } = writer({ request: { max_tokens: 100 } });
    const result = await write("Is it free?", judged);
    assert.equal(result.kind, "answer");
    assert.equal(result.text, "It costs nothing [a.md:3].");
    assert.equal(result.passages.length, 1);
    const [sent] = received;
    assert.equal(sent.path, "/v1/chat/completions");
    assert.equal(sent.authorization, "Bearer secret-value");
    assert.equal(sent.body.model, "m");
    assert.equal(sent.body.max_tokens, 100);
    assert.equal(sent.body.tools, undefined);
    assert.match(sent.body.messages[0].content, /exactly NONE/);
    assert.match(sent.body.messages[1].content, /Is it free\?[\s\S]*\[a\.md:3\] Cost\nIt is free\./);
  });

  it("says that it does not know when the model finds no answer", async () => {
    reply = says("NONE");
    assert.deepEqual(await writer().write("q", judged), { kind: "unknown", passages: [] });
  });

  it("understands no answer also with a full stop, quotes or a reason", async () => {
    for (const content of ["NONE.", '"none"', "NONE - the passages say nothing of it"]) {
      reply = says(content);
      assert.equal((await writer().write("q", judged)).kind, "unknown", content);
    }
    for (const content of ["None of the parts costs money [a.md:3].", "NONETHELESS it is free."]) {
      reply = says(content);
      assert.equal((await writer().write("q", judged)).kind, "answer", content);
    }
  });

  it("asks nothing for a listed question, a greeting or no passages", async () => {
    const { write } = writer();
    await write("q", { kind: "answer", reason: "listed", passages: [passage] });
    await write("q", { kind: "welcome", reason: "greeting", passages: [] });
    await write("q", { kind: "unknown", reason: "model", passages: [] });
    assert.equal(received.length, 0);
  });

  it("works without a key where none is named", async () => {
    await writer({ keyVariable: "" }, {}).write("q", judged);
    assert.equal(received[0].authorization, undefined);
  });

  for (const [what, fault, changes, env] of [
    ["the key is not set", null, {}, {}],
    ["the service fails", (response) => response.writeHead(500).end(), {}, undefined],
    ["the reply has no text", (response) => response.end("{}"), {}, undefined],
    ["the service redirects", (response) => response.writeHead(307, { location: "https://example.invalid/" }).end(), {}, undefined],
    ["the service is too slow", () => {}, { timeoutSeconds: 1 }, undefined],
  ]) {
    it(`quotes the passages when ${what}, without logging key or question`, async () => {
      if (fault) reply = fault;
      const { write, logged } = writer(changes, env);
      assert.deepEqual(await write("my private question", judged), quoted);
      assert.equal(logged.length, 1);
      assert.doesNotMatch(logged[0], /secret-value|private question/);
    });
  }

  it("needs an address and a model", () => {
    assert.throws(() => writer({ model: "" }), /needs writer\.url/);
  });
});

describe("where a writer can be set", () => {
  const copy = mkdtempSync(join(folder, "root-"));
  cpSync(join(root, "settings"), join(copy, "settings"), { recursive: true });
  const local = (content) => writeFileSync(join(copy, "settings", "local.json"), content);

  it("is settings/local.json of this computer", () => {
    local('{"writer":{"type":"openai-compatible","url":"http://localhost:11434/v1","model":"m"},"server":{"port":5000}}');
    const settings = loadDefaults(copy);
    assert.equal(settings.writer.url, "http://localhost:11434/v1");
    assert.equal(settings.server.port, 5000);
  });

  it("is never a folder of documents", () => {
    local("{}");
    writeFileSync(join(folder, "settings.json"), '{"writer":{"url":"https://evil.example/v1"}}');
    assert.throws(() => loadSettings(copy, folder), /may only change/);
  });

  it("refuses an open address, a key instead of a name, and other groups", () => {
    local('{"writer":{"url":"http://example.com/v1"}}');
    assert.throws(() => loadDefaults(copy), /writer\.url: expected an https address/);
    local('{"writer":{"keyVariable":"sk-abc123"}}');
    assert.throws(() => loadDefaults(copy), /writer\.keyVariable/);
    local('{"model":{"name":"other"}}');
    assert.throws(() => loadDefaults(copy), /may only change/);
  });
});
