import assert from "node:assert/strict";
import { request } from "node:http";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { openBrowser } from "../src/server/browser.js";
import { createLimit } from "../src/server/limit.js";
import { createPageServer } from "../src/server/server.js";

const root = join(import.meta.dirname, "..");
const defaults = loadDefaults(root);
const settings = { ...defaults, server: { ...defaults.server, requestsPerMinute: 11, maxBodyBytes: 200, maxQuestionCharacters: 50 } };
const reply = { kind: "answer", text: "Yes.", quote: "text", passage: { file: "a.md", line: 1, heading: "A", text: "<b>text</b>" } };

const models = [
  { id: "one", label: "One", ready: true, here: false, receiver: "someone", ask: async () => "from one" },
  { id: "two", label: "Two", ready: true, here: true, receiver: "this computer", ask: async () => "from two" },
  { id: "off", label: "Off", ready: false, here: false, receiver: "nobody", needs: "OFF_KEY" },
];
const server = createPageServer({
  settings,
  web: join(root, settings.folders.web),
  answer: async (question, ask) => {
    if (question === "by") return { ...reply, text: await ask() };
    if (question === "break") throw new Error("broken on purpose");
    return reply;
  },
  topics: [],
  findModels: async () => models,
});
let port;

before(() => new Promise((done) => server.listen(0, "127.0.0.1", done)).then(() => (port = server.address().port)));
after(() => server.close());

// node:http, because the name a request is addressed to must be settable
const call = ({ method = "GET", path = "/", body, host }) =>
  new Promise((done, failed) => {
    const sent = request({ port, host: "127.0.0.1", method, path, headers: { host: host ?? `localhost:${port}` } }, (response) => {
      let text = "";
      response.on("data", (part) => (text += part));
      response.on("end", () => done({ status: response.statusCode, headers: response.headers, text }));
    });
    sent.on("error", failed);
    sent.end(body);
  });
const ask = (body) => call({ method: "POST", path: "/ask", body });

describe("page server", () => {
  it("serves the page with headers that keep it closed", async () => {
    const page = await call({});
    assert.equal(page.status, 200);
    assert.match(page.headers["content-security-policy"], /default-src 'self'/);
    assert.equal(page.headers["cache-control"], "no-store");
    assert.equal((await call({ path: "/app.js" })).status, 200);
    assert.equal((await call({ path: "/fonts/bricolage.woff2" })).status, 200);
    assert.match((await call({ path: "/icon.svg" })).text, new RegExp(settings.page.theme.ink));
  });

  it("gives out nothing but the page and its settings", async () => {
    for (const path of ["/../package.json", "/%2e%2e/package.json", "/settings/defaults.json", "/content/1-about.md"]) {
      assert.equal((await call({ path })).status, 404, path);
    }
    const about = JSON.parse((await call({ path: "/settings" })).text);
    assert.deepEqual(Object.keys(about).sort(), ["maxQuestionCharacters", "models", "page", "texts", "topics"]);
    assert.deepEqual(about.models[2], models[2]);
    assert.ok(about.models.every((model) => !("ask" in model)));
  });

  it("refuses requests addressed to another name", async () => {
    assert.equal((await call({ host: `evil.example:${port}` })).status, 403);
  });

  it("asks the chosen model, by default the first, and tells which one answered", async () => {
    assert.deepEqual(JSON.parse((await ask('{"question":"hello there"}')).text), { ...reply, by: "One" });
    const chosen = JSON.parse((await ask('{"question":"by","model":"two"}')).text);
    assert.deepEqual([chosen.text, chosen.by], ["from two", "Two"]);
  });

  it("never asks another model than the chosen one", async () => {
    assert.equal((await ask('{"question":"by","model":"off"}')).status, 503);
    assert.equal((await ask('{"question":"by","model":"nobody"}')).status, 503);
  });

  it("refuses what it cannot or will not read, then too many requests", async () => {
    assert.equal((await ask("not json")).status, 400);
    assert.equal((await ask('{"question":"  "}')).status, 400);
    assert.equal((await ask(JSON.stringify({ question: "x".repeat(60) }))).status, 400);
    assert.equal((await ask("x".repeat(400))).status, 413);
    const logged = console.error;
    console.error = () => {};
    const broken = await ask('{"question":"break"}');
    console.error = logged;
    assert.equal(broken.status, 500);
    assert.doesNotMatch(broken.text, /on purpose/);
    const statuses = [];
    for (let i = 0; i < 4; i++) statuses.push((await ask('{"question":"again"}')).status);
    assert.equal(statuses.at(-1), 429);
  });
});

describe("a question sent in parts", () => {
  it("keeps a letter that is split between two", async () => {
    let heard;
    const own = createPageServer({
      settings: defaults,
      web: join(root, defaults.folders.web),
      answer: async (question) => {
        heard = question;
        return { kind: "unknown" };
      },
      topics: [],
      findModels: async () => models,
    });
    await new Promise((done) => own.listen(0, "127.0.0.1", done));
    const body = Buffer.from('{"question":"älä unohda"}');
    const cut = body.indexOf(0xc3) + 1;
    await new Promise((done, failed) => {
      const sent = request(
        { port: own.address().port, host: "127.0.0.1", method: "POST", path: "/ask", headers: { host: "localhost" } },
        (response) => response.resume().on("end", done),
      );
      sent.on("error", failed);
      sent.write(body.subarray(0, cut));
      setTimeout(() => sent.end(body.subarray(cut)), 50);
    });
    own.closeAllConnections();
    own.close();
    assert.equal(heard, "älä unohda");
  });
});

describe("limit", () => {
  it("opens again after a minute", () => {
    let time = 0;
    const allow = createLimit(2, () => time);
    assert.deepEqual([allow("a"), allow("a"), allow("a"), allow("b")], [true, true, false, true]);
    time = 60_001;
    assert.equal(allow("a"), true);
  });
});


describe("opening the browser", () => {
  const opened = (platform) => {
    const calls = [];
    const told = [];
    const log = console.log;
    console.log = (line) => told.push(line);
    openBrowser(defaults.start, 4180, defaults.messages, { platform }, (program, args) => {
      calls.push([program, ...args]);
      return { on: () => {}, unref: () => {} };
    });
    console.log = log;
    return { calls, told };
  };

  it("uses the command of the system, or tells the address", () => {
    assert.deepEqual(opened("darwin").calls, [["open", "http://localhost:4180"]]);
    assert.deepEqual(opened("win32").calls, [["cmd", "/c", "start", "http://localhost:4180"]]);
    assert.deepEqual(opened("linux").calls, [["xdg-open", "http://localhost:4180"]]);
    assert.match(opened("sunos").told[0], /localhost:4180/);
  });
});
