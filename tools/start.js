// One command from a fresh copy to the page: installs and fetches what is missing, then serves
//   npm start
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { loadDefaults } from "../src/config/load.js";
import { ensureModel } from "../src/install/model.js";
import { missingPackages } from "../src/install/packages.js";
import { trimInstall } from "../src/install/trim.js";
import { fill } from "../src/text/fill.js";

const root = join(import.meta.dirname, "..");

function atLeast(found, needed) {
  const [a, b] = [found, needed].map((version) => version.split(".").map(Number));
  for (let i = 0; i < b.length; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

try {
  const settings = loadDefaults(root);
  const { messages, install, folders } = settings;
  const { engines } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const needed = engines.node.replace(/[^\d.]/g, "");
  if (!atLeast(process.versions.node, needed)) {
    throw new Error(fill(messages.nodeTooOld, { needed, found: process.versions.node }));
  }

  if (missingPackages(root, install.packages).length > 0) {
    console.log(messages.installing);
    const downloads = join(root, folders.cache, install.downloads);
    // Windows runs npm through its shell, which would split a path that has spaces
    const shell = process.platform === "win32";
    const cache = shell ? `"${downloads}"` : downloads;
    const done = spawnSync("npm", ["ci", "--cache", cache, "--no-audit", "--no-fund"], { cwd: root, stdio: "inherit", shell });
    if (done.status !== 0) throw new Error(messages.installFailed);
    // The downloaded packages are installed now: keeping them would only take space
    rmSync(downloads, { recursive: true, force: true });
    const removed = trimInstall(root, install, messages);
    console.log(fill(messages.trimmed, { megabytes: Math.round(removed / 1e6) }));
  }

  await ensureModel(settings.model, join(root, folders.models), messages);
  if (settings.start.openBrowser && !process.argv.includes("--no-open")) process.argv.push("--open");
  await import("./serve.js");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
