import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { join } from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { findModels } from "../src/model/model.js";

const { model: rules, models: ready, messages } = loadDefaults(join(import.meta.dirname, ".."));
const parts = { rules: "Be exact.", documents: "FILE a.md", question: "Why {documents}?" };

// A stand-in for a model service on this computer. No real service is ever called.
let reply;
let received;
const service = createServer((request, response) => {
  let body = "";
  request.on("data", (part) => (body += part));
  request.on("end", () => {
    received.push({ path: request.url, headers: request.headers, body: JSON.parse(body) });
    reply(response);
  });
});
let url;
before(() => new Promise((done) => service.listen(0, "127.0.0.1", done)).then(() => (url = `http://127.0.0.1:${service.address().port}/v1`)));
after(() => {
  service.closeAllConnections();
  service.close();
});
beforeEach(() => (received = []));
const says = (value) => (response) => response.end(JSON.stringify(value));

const find = (models, { env = { MODEL_KEY: "secret-value" }, run = spawn, send = fetch, ...changes } = {}) =>
  findModels({ model: { ...rules, ...changes }, models }, messages, { send, env, run });
const made = async (model, world) => (await find({ m: model }, world))[0];

describe("the Claude API", () => {
  it("is sent the documents to keep, and the question after them", async () => {
    reply = says({ content: [{ type: "thinking", thinking: "" }, { type: "text", text: "said" }] });
    const { ask } = await made({ ...ready.claude, url, keyVariable: "MODEL_KEY" });
    assert.equal(await ask(parts), "said");
    const [{ path, headers, body }] = received;
    assert.equal(path, "/v1/messages");
    assert.equal(headers["x-api-key"], "secret-value");
    assert.equal(headers["anthropic-version"], rules.anthropic.version);
    assert.equal(body.model, ready.claude.name);
    assert.equal(body.max_tokens, rules.anthropic.maxTokens);
    assert.deepEqual(body.system[1], { type: "text", text: "FILE a.md", cache_control: { type: "ephemeral" } });
    assert.deepEqual(body.messages, [{ role: "user", content: "Why {documents}?" }]);
  });

  it("tells which key it needs", async () => {
    const model = await made(ready.claude, { env: {} });
    assert.deepEqual([model.ready, model.needs, model.ask], [false, "ANTHROPIC_API_KEY", undefined]);
  });
});

describe("a compatible model", () => {
  it("is sent the rules, the documents and the question", async () => {
    reply = says({ choices: [{ message: { content: "said" } }] });
    assert.equal(await (await made({ url, name: "m", keyVariable: "MODEL_KEY", request: { extra: 1 } })).ask(parts), "said");
    const [{ path, headers, body }] = received;
    assert.equal(path, "/v1/chat/completions");
    assert.equal(headers.authorization, "Bearer secret-value");
    assert.equal(body.model, "m");
    assert.equal(body.extra, 1);
    assert.equal(body.tools, undefined);
    assert.match(body.messages[1].content, /FILE a\.md[\s\S]*Why \{documents\}\?/);
  });

  it("fails when it has no address", async () => {
    await assert.rejects(made({ name: "m" }), /models\.m needs a url/);
  });

  it("fails without telling the key or the question", async () => {
    for (const fault of [
      (response) => response.writeHead(500).end(),
      (response) => response.writeHead(307, { location: "https://example.invalid/" }).end(),
    ]) {
      reply = fault;
      const { ask } = await made({ url, name: "m", keyVariable: "MODEL_KEY" });
      await assert.rejects(ask(parts), (error) => {
        assert.doesNotMatch(error.message, /secret-value|Why/);
        return true;
      });
    }
  });
});

describe("Claude Code", () => {
  // Node stands in for the command and tells what it was given
  const stand = (script) => (command, given, options) => {
    assert.equal(command, "claude");
    return spawn(process.execPath, ["-e", script, "--", ...given], options);
  };

  it("is run without tools, with the documents and the question as its input", async () => {
    const tell = 'let t="";process.stdin.on("data",(d)=>t+=d).on("end",()=>console.log(JSON.stringify({given:process.argv.slice(1),t})))';
    const { ask, receiver } = await made(ready.claudeCode, { run: stand(tell) });
    const { given, t } = JSON.parse(await ask(parts));
    assert.equal(given[given.indexOf("--tools") + 1], "");
    assert.equal(given[given.indexOf("--model") + 1], ready.claudeCode.name);
    assert.equal(given[given.indexOf("--system-prompt") + 1], "Be exact.");
    assert.match(t, /FILE a\.md[\s\S]*Why \{documents\}\?/);
    assert.match(receiver, /Anthropic/);
  });

  it("is not ready without its command, and explains a failure", async () => {
    const missing = { ...rules.claudeCode, command: "no-such-command-here" };
    assert.equal((await made(ready.claudeCode, { claudeCode: missing })).ready, false);
    const { ask } = await made(ready.claudeCode, { run: stand('process.exit(process.argv.includes("--model") ? 1 : 0)') });
    await assert.rejects(ask(parts), /claude failed/);
  });
});

describe("looking for models", () => {
  const listing = (names) => async () => ({ ok: true, json: async () => ({ data: names.map((id) => ({ id })) }) });
  const silent = async () => {
    throw new Error("refused");
  };

  it("lists what is installed on this computer, and tells apart what is passed on", async () => {
    const found = await find({ ollama: ready.ollama }, { send: listing(["qwen:4b", "big:cloud", "big:120b-cloud"]) });
    assert.deepEqual(
      found.map(({ id, here, receiver }) => [id, here, receiver]),
      [
        ["ollama/qwen:4b", true, messages.thisComputer],
        ["ollama/big:cloud", false, "Ollama"],
        ["ollama/big:120b-cloud", false, "Ollama"],
      ],
    );
  });

  it("tells when nothing runs on this computer", async () => {
    const [model] = await find({ ollama: ready.ollama }, { send: silent });
    assert.deepEqual([model.id, model.ready, model.needs], ["ollama", false, undefined]);
  });

  it("names the host of one's own service as the receiver", async () => {
    const model = await made({ url: "https://ai.example.com/v1", name: "m" }, { send: listing(["m"]) });
    assert.deepEqual([model.ready, model.here, model.receiver], [true, false, "ai.example.com"]);
  });

  it("puts the model to start with first, then those on this computer", async () => {
    const models = { away: { url: "https://a.example/v1", name: "a", keyVariable: "MODEL_KEY" }, home: { ...ready.ollama, name: "q" } };
    const order = async (start) => (await find(models, { send: listing([]), start })).map(({ id }) => id);
    assert.deepEqual(await order(""), ["home", "away"]);
    assert.deepEqual(await order("away"), ["away", "home"]);
  });

  it("knows ready services by a key alone, and sends them nothing before a question", async () => {
    const env = { OPENAI_API_KEY: "a", GEMINI_API_KEY: "b", XAI_API_KEY: "c" };
    const { openai, gemini, grok } = ready;
    let sent = 0;
    const found = await find({ openai, gemini, grok }, { env, send: async () => sent++ });
    assert.deepEqual(found.map(({ ready: can, here }) => [can, here]), [[true, false], [true, false], [true, false]]);
    assert.equal(sent, 0);
  });

  it("knows only the ways it has", async () => {
    for (const way of ["nobody", "toString"]) await assert.rejects(made({ way, url }), /no way called/);
  });
});
