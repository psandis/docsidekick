// What the tools share: reading a folder of documents and putting the search together over it
import { join, resolve } from "node:path";
import { openVectors } from "../src/cache/vectors.js";
import { loadDefaults, loadSettings } from "../src/config/load.js";
import { createEmbedder, modelIdentity } from "../src/embedder/embedder.js";
import { createIndex, textsOf } from "../src/index/index.js";
import { chooseFolder, readFolder, unreadOwn } from "../src/reader/folder.js";
import { fill } from "../src/text/fill.js";

export const root = join(import.meta.dirname, "..");

export function readDocuments(named, tell) {
  const defaults = loadDefaults(root);
  if (!named && unreadOwn(root, defaults)) {
    tell(
      fill(defaults.messages.ownUnread, {
        folder: join(root, defaults.folders.own),
        kinds: defaults.documents.extensions.join(", "),
      }),
    );
  }
  const folder = named ? resolve(named) : chooseFolder(root, defaults);
  const settings = loadSettings(root, folder);
  return { folder, settings, ...readFolder(folder, settings.documents, settings.messages) };
}

// Standard output may belong to a protocol, so anything to be told goes to tell
export async function openIndex({ settings, passages }, tell) {
  const { messages, folders } = settings;
  const models = join(root, folders.models);
  const embed = await createEmbedder(settings.model, models, messages);
  for (const passage of passages) {
    if (textsOf(passage).some((text) => embed.cuts(text))) {
      tell(fill(messages.passageCut, { place: `${passage.file}:${passage.line}` }));
    }
  }
  const path = join(root, folders.cache, settings.cache.vectors);
  const vectors = openVectors(path, modelIdentity(settings.model, models), embed);
  if (vectors.unusable) tell(fill(messages.vectorsUnusable, { path }));
  const index = await createIndex(passages, embed, settings.model, vectors.embed);
  const failed = vectors.save();
  if (failed) tell(fill(messages.vectorsUnsaved, { path, detail: failed.message }));
  return { index, counts: vectors.counts };
}
