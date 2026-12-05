import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fill } from "../text/fill.js";

const digest = (data) => createHash("sha256").update(data).digest("hex");

/**
 * Makes sure the model's files are there and are exactly the expected ones. A file that is
 * missing or differs is fetched from a fixed version, and taken into use only if it matches.
 * @returns {Promise<string[]>}  what was fetched
 */
export async function ensureModel(model, folder, messages, fetcher = fetch) {
  const fetched = [];
  for (const { path, sha256 } of model.files) {
    const target = join(folder, model.name, path);
    if (existsSync(target) && digest(readFileSync(target)) === sha256) continue;
    console.log(fill(messages.fetching, { file: path }));
    const address = fill(model.address, { name: model.name, revision: model.revision, file: path });
    let data;
    try {
      // A stalled download must end, or the start would wait for ever
      const response = await fetcher(address, { signal: AbortSignal.timeout(model.fetchSeconds * 1000) });
      if (!response.ok) throw new Error(String(response.status));
      data = Buffer.from(await response.arrayBuffer());
    } catch (error) {
      throw new Error(fill(messages.fetchFailed, { file: path, detail: error.message }));
    }
    if (digest(data) !== sha256) throw new Error(fill(messages.wrongChecksum, { file: path }));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(`${target}.part`, data);
    renameSync(`${target}.part`, target);
    fetched.push(path);
  }
  return fetched;
}
