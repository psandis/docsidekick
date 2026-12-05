import assert from "node:assert/strict";
import { request } from "node:http";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { createLimit } from "../src/server/limit.js";
import { createPageServer } from "../src/server/server.js";
import { createWriter } from "../src/writers/writers.js";

const root = join(import.meta.dirname, "..");
const defaults = loadDefaults(root);
const settings = { ...defaults, server: { ...defaults.server, requestsPerMinute: 8, maxBodyBytes: 200, maxQuestionCharacters: 50 } };
const passage = { file: "a.md", line: 1, heading: "A", text: "<b>text</b>", questions: ["secret"] };

const server = createPageServer({
  settings,
  web: join(root, settings.folders.web),
  decide: async (question) => {
    if (question === "break") throw new Error("broken on purpose");
    return { kind: "answer", reason: "model", passages: [passage] };
  },
  write: createWriter(settings.writer, settings.messages),
  topics: [],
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
    assert.deepEqual(Object.keys(about).sort(), ["maxQuestionCharacters", "page", "texts", "topics", "worded"]);
  });

  it("refuses requests addressed to another name", async () => {
    assert.equal((await call({ host: `evil.example:${port}` })).status, 403);
  });

  it("answers with the passage and nothing else about it", async () => {
    const reply = JSON.parse((await ask('{"question":"hello there"}')).text);
    assert.deepEqual(reply, { kind: "answer", passages: [{ file: "a.md", line: 1, heading: "A", text: "<b>text</b>" }] });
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
      decide: async (question) => {
        heard = question;
        return { kind: "unknown", reason: "model", passages: [] };
      },
      write: createWriter(defaults.writer, defaults.messages),
      topics: [],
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

