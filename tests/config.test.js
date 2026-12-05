import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { loadDefaults, loadSettings } from "../src/config/load.js";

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

  it("lets a folder change texts and the decider only", () => {
    const settings = own('{"texts":{"title":"Handbook"},"decider":{"sure":0.5}}')();
    assert.equal(settings.texts.title, "Handbook");
    assert.equal(settings.decider.sure, 0.5);
    assert.equal(settings.decider.lead, loadDefaults(root).decider.lead);
    assert.throws(own('{"server":{"host":"0.0.0.0"}}'), /may only change/);
    assert.throws(own('{"folders":{"own":"/"}}'), /may only change/);
  });

  it("names a mistyped name and a wrong value", () => {
    assert.throws(own('{"decider":{"surre":0.5}}'), /decider\.surre: unknown name/);
    assert.throws(own('{"decider":{"sure":"high"}}'), /decider\.sure: expected a number/);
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

  it("accepts the demo's own settings", () => {
    assert.match(loadSettings(root, join(root, "content")).texts.welcome, /docsidekick/);
  });
});
