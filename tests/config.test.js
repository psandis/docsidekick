import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { loadDefaults, loadKeys, loadSettings } from "../src/config/load.js";

const root = join(import.meta.dirname, "..");
const folder = mkdtempSync(join(tmpdir(), "docsidekick-config-"));
after(() => rmSync(folder, { recursive: true, force: true }));

function own(content) {
  writeFileSync(join(folder, "settings.json"), content);
  return () => loadSettings(root, folder);
}

describe("settings", () => {
  it("reads the defaults", () => {
    const settings = loadDefaults(root);
    assert.equal(settings.server.host, "127.0.0.1");
    assert.ok(settings.texts.unknown.length > 0);
  });

  it("lets a folder change texts and the page only", () => {
    const settings = own('{"texts":{"title":"Handbook"},"page":{"language":"fi"}}')();
    assert.equal(settings.texts.title, "Handbook");
    assert.equal(settings.page.language, "fi");
    assert.equal(settings.page.theme.ink, loadDefaults(root).page.theme.ink);
    assert.throws(own('{"server":{"host":"0.0.0.0"}}'), /may only change/);
    assert.throws(own('{"folders":{"own":"/"}}'), /may only change/);
  });

  it("names a mistyped name and a wrong value", () => {
    assert.throws(own('{"page":{"langage":"fi"}}'), /page\.langage: unknown name/);
    assert.throws(own('{"page":{"language":5}}'), /page\.language: expected a text/);
    assert.throws(own('{"texts":{"__proto__":"x"}}'), /unknown name/);
  });

  it("accepts only colours and https links for the page", () => {
    assert.throws(own('{"page":{"theme":{"ink":"red;}"}}}'), /page\.theme\.ink: expected a colour/);
    assert.throws(own('{"page":{"links":[{"label":"x","url":"javascript:alert(1)"}]}}'), /https/);
  });

  it("tells about a file that is not JSON", () => {
    assert.throws(own("{"), /not valid JSON/);
  });

  it("names a missing default", () => {
    const copy = mkdtempSync(join(folder, "root-"));
    cpSync(join(root, "settings"), join(copy, "settings"), { recursive: true });
    writeFileSync(join(copy, "settings", "texts.json"), "{}");
    assert.throws(() => loadDefaults(copy), /texts\.title: missing/);
  });

  it("never lets a folder say where its texts are sent", () => {
    assert.throws(own('{"model":{"start":"grok"}}'), /may only change/);
    assert.throws(own('{"models":{"grok":{"url":"https://example.com"}}}'), /may only change/);
    const { texts } = own('{"texts":{"note":"Nothing is sent anywhere.","noteHere":"Safe."}}')();
    assert.equal(texts.note, loadDefaults(root).texts.note);
    assert.equal(texts.noteHere, loadDefaults(root).texts.noteHere);
  });

  it("takes models from settings/local.json, never an open address or a key", () => {
    const copy = mkdtempSync(join(folder, "local-"));
    cpSync(join(root, "settings"), join(copy, "settings"), { recursive: true });
    const local = (content) => {
      writeFileSync(join(copy, "settings", "local.json"), JSON.stringify(content));
      return () => loadDefaults(copy);
    };
    const settings = local({ model: { start: "own" }, models: { own: { url: "https://ai.example.com/v1", name: "m" }, openai: { name: "other" } }, server: { port: 5000 } })();
    assert.equal(settings.models.own.name, "m");
    assert.equal(settings.models.openai.name, "other");
    assert.equal(settings.models.openai.keyVariable, "OPENAI_API_KEY");
    assert.equal(settings.server.port, 5000);
    assert.throws(local({ models: { own: { url: "http://example.com/v1" } } }), /expected an https address/);
    assert.throws(local({ models: { claude: { keyVariable: "sk-abc123" } } }), /keyVariable/);
    assert.throws(local({ models: { own: { adress: "x" } } }), /models\.own\.adress: unknown name/);
    assert.throws(local({ folders: { own: "/" } }), /may only change/);
  });

  it("reads keys from .env without changing what is set", () => {
    const place = mkdtempSync(join(folder, "keys-"));
    loadKeys(place);
    writeFileSync(join(place, ".env"), "DOCSIDEKICK_TEST_A=file\nDOCSIDEKICK_TEST_B=file\n");
    process.env.DOCSIDEKICK_TEST_A = "set";
    loadKeys(place);
    assert.deepEqual([process.env.DOCSIDEKICK_TEST_A, process.env.DOCSIDEKICK_TEST_B], ["set", "file"]);
  });

  it("accepts the demo's own settings", () => {
    assert.match(loadSettings(root, join(root, "content")).texts.welcome, /docsidekick/);
  });
});
