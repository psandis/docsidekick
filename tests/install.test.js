import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { loadDefaults } from "../src/config/load.js";
import { openBrowser } from "../src/install/browser.js";
import { ensureModel } from "../src/install/model.js";
import { trimInstall } from "../src/install/trim.js";

const settings = loadDefaults(join(import.meta.dirname, ".."));
const { messages } = settings;
const folder = mkdtempSync(join(tmpdir(), "docsidekick-install-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const sha = (text) => createHash("sha256").update(text).digest("hex");
const model = { name: "m", revision: "r1", address: "https://example.invalid/{name}/{revision}/{file}", files: [{ path: "onnx/a.bin", sha256: sha("right") }] };
const quietly = async (work) => {
  const log = console.log;
  console.log = () => {};
  try {
    return await work();
  } finally {
    console.log = log;
  }
};
const answers = (body, asked = []) => async (address) => {
  asked.push(address);
  return new Response(body);
};

describe("model files", () => {
  it("are fetched from the fixed version, and not again", async () => {
    const asked = [];
    const home = join(folder, "good");
    await quietly(() => ensureModel(model, home, messages, answers("right", asked)));
    await quietly(() => ensureModel(model, home, messages, answers("right", asked)));
    assert.deepEqual(asked, ["https://example.invalid/m/r1/onnx/a.bin"]);
    assert.equal(readFileSync(join(home, "m", "onnx", "a.bin"), "utf8"), "right");
  });

  it("are refused when they are not the expected ones", async () => {
    const home = join(folder, "bad");
    await assert.rejects(quietly(() => ensureModel(model, home, messages, answers("wrong"))), /not the expected/);
    assert.equal(existsSync(join(home, "m", "onnx", "a.bin")), false);
    const failing = async () => new Response("", { status: 404 });
    await assert.rejects(quietly(() => ensureModel(model, home, messages, failing)), /could not be fetched: 404/);
  });

  it("are fetched again when changed on disk", async () => {
    const home = join(folder, "changed");
    await quietly(() => ensureModel(model, home, messages, answers("right")));
    writeFileSync(join(home, "m", "onnx", "a.bin"), "spoiled");
    assert.deepEqual(await quietly(() => ensureModel(model, home, messages, answers("right"))), ["onnx/a.bin"]);
  });
});

describe("opening the browser", () => {
  const opened = (platform) => {
    const calls = [];
    const told = [];
    const log = console.log;
    console.log = (line) => told.push(line);
    openBrowser(settings.start, 4180, messages, { platform }, (program, args) => {
      calls.push([program, ...args]);
      return { on: () => {}, unref: () => {} };
    });
    console.log = log;
    return { calls, told };
  };

  it("uses the command of the system", () => {
    assert.deepEqual(opened("darwin").calls, [["open", "http://localhost:4180"]]);
    assert.deepEqual(opened("win32").calls, [["cmd", "/c", "start", "http://localhost:4180"]]);
    assert.deepEqual(opened("linux").calls, [["xdg-open", "http://localhost:4180"]]);
  });

  it("tells the address where it cannot", () => {
    assert.match(opened("sunos").told[0], /localhost:4180/);
  });
});

describe("trimming an install", () => {
  const make = (root, ...paths) => {
    for (const path of paths) {
      mkdirSync(join(root, path), { recursive: true });
      writeFileSync(join(root, path, "file"), "x".repeat(10));
    }
  };

  it("keeps only the engine of this system", () => {
    const root = join(folder, "trim");
    const bin = "node_modules/engine/bin";
    make(root, `${bin}/darwin/arm64`, `${bin}/linux/x64`, `${bin}/linux/arm64`, "node_modules/unused", "node_modules/used");
    const rules = { packages: "node_modules", platformBinaries: bin, unused: ["node_modules/unused"] };
    assert.equal(trimInstall(root, rules, messages, { platform: "linux", arch: "x64" }), 30);
    assert.deepEqual(
      [`${bin}/linux/x64`, `${bin}/linux/arm64`, `${bin}/darwin`, "node_modules/unused", "node_modules/used"].map((path) => existsSync(join(root, path))),
      [true, false, false, false, true],
    );
  });

  it("touches no engine when this system has none, and nothing outside the packages", () => {
    const root = join(folder, "other");
    make(root, "node_modules/engine/bin/darwin/arm64", "keep");
    const rules = { packages: "node_modules", platformBinaries: "node_modules/engine/bin", unused: [] };
    assert.equal(trimInstall(root, rules, messages, { platform: "sunos", arch: "x64" }), 0);
    for (const unused of [["keep"], ["node_modules/../keep"], ["/tmp"], ["node_modules"]]) {
      assert.throws(() => trimInstall(root, { ...rules, unused }, messages), /not inside/);
    }
    assert.equal(existsSync(join(root, "keep")), true);
  });
});
