import { existsSync, lstatSync, readdirSync, rmSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fill } from "../text/fill.js";

function sizeOf(path) {
  const info = lstatSync(path);
  if (!info.isDirectory()) return info.size;
  return readdirSync(path).reduce((sum, name) => sum + sizeOf(join(path, name)), 0);
}

/**
 * Removes from a fresh install what this computer does not need: engines of other systems and
 * packages that are never loaded. Nothing outside the installed packages can be removed.
 * @returns {number}  bytes removed
 */
export function trimInstall(root, rules, messages, system = process) {
  const home = resolve(root, rules.packages);
  let removed = 0;
  const remove = (path) => {
    if (!path.startsWith(home + sep)) throw new Error(fill(messages.badPath, { path }));
    if (!existsSync(path)) return;
    removed += sizeOf(path);
    rmSync(path, { recursive: true, force: true });
  };

  for (const path of rules.unused) remove(resolve(root, path));
  // Laid out as <system>/<processor>. Without the folder of this system nothing is touched.
  const binaries = resolve(root, rules.platformBinaries);
  if (existsSync(join(binaries, system.platform, system.arch))) {
    for (const platform of readdirSync(binaries)) {
      if (platform !== system.platform) remove(join(binaries, platform));
    }
    for (const processor of readdirSync(join(binaries, system.platform))) {
      if (processor !== system.arch) remove(join(binaries, system.platform, processor));
    }
  }
  return removed;
}
