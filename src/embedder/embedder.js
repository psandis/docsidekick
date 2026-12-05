import { existsSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fill } from "../text/fill.js";

// What tells one model from another: how it is used, and the sizes of its files
export function modelIdentity(model, folder) {
  const home = join(folder, model.name);
  const files = existsSync(home)
    ? readdirSync(home, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => join(entry.parentPath, entry.name))
        .sort()
        .map((path) => [relative(home, path).split(sep).join("/"), statSync(path).size])
    : [];
  return JSON.stringify([model.name, model.precision, model.pooling, files]);
}

/**
 * Turns a text into a vector with the model on this computer. This is the only part that knows
 * the model. Nothing is fetched: a missing model is an error.
 * @param {{ name: string, precision: string, pooling: string }} model
 * @param {string} folder  where the models are
 * @param {{ modelMissing: string }} messages
 */
export async function createEmbedder(model, folder, messages) {
  if (!existsSync(join(folder, model.name))) {
    throw new Error(fill(messages.modelMissing, { name: model.name, folder }));
  }
  const { env, pipeline } = await import("@huggingface/transformers");
  env.allowRemoteModels = false;
  env.localModelPath = `${folder}${sep}`;
  const extract = await pipeline("feature-extraction", model.name, { dtype: model.precision });
  const embed = async (text) => (await extract(text, { pooling: model.pooling, normalize: true })).data;
  // Whether the model would read only the beginning of a text
  embed.cuts = (text) => extract.tokenizer.encode(text).length > extract.tokenizer.model_max_length;
  return embed;
}
