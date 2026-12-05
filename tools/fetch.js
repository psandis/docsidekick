// Fetches the model if it is missing, without starting anything
//   node tools/fetch.js
import { join } from "node:path";
import { loadDefaults } from "../src/config/load.js";
import { ensureModel } from "../src/install/model.js";

const root = join(import.meta.dirname, "..");

try {
  const settings = loadDefaults(root);
  await ensureModel(settings.model, join(root, settings.folders.models), settings.messages);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
