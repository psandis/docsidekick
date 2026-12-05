import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fill } from "../text/fill.js";
import { local, ownable, shape } from "./schema.js";

const isGroup = (value) => typeof value === "object" && value !== null && !Array.isArray(value);

// Where the program's own settings are. Everything else is named inside them.
const FOLDER = "settings";
const FILES = { defaults: "defaults.json", texts: "texts.json", messages: "messages.json", local: "local.json" };

function readJson(path, messages) {
  const content = readFileSync(path, "utf8");
  try {
    return JSON.parse(content);
  } catch (error) {
    // The messages themselves cannot be told about in their own words
    if (!messages) throw error;
    throw new Error(fill(messages.invalidJson, { path, detail: error.message }));
  }
}

// Every name must be known, present and of the right kind
function problems(value, rules, where, messages) {
  if (typeof rules === "function") {
    const kind = rules(value);
    return kind ? [fill(messages.expected ?? "{where}: {what}", { where, what: messages[kind] ?? kind })] : [];
  }
  if (!isGroup(value)) return [fill(messages.expectedGroup ?? "{where}", { where: where || messages.top })];
  const at = (name) => (where ? `${where}.${name}` : name);
  const tell = (message, name) => fill(message ?? "{where}", { where: at(name) });
  const unknown = Object.keys(value)
    .filter((name) => !Object.hasOwn(rules, name))
    .map((name) => tell(messages.unknownName, name));
  const known = Object.entries(rules).flatMap(([name, rule]) =>
    Object.hasOwn(value, name) ? problems(value[name], rule, at(name), messages) : [tell(messages.missing, name)],
  );
  return [...unknown, ...known];
}

function checked(settings, path, messages) {
  const found = problems(settings, shape, "", messages);
  if (found.length > 0) {
    throw new Error(fill(messages.notAsExpected ?? "{path}\n{problems}", { path, problems: found.join("\n") }));
  }
  return settings;
}

// Groups are gone through name by name, other values are replaced
function overlay(base, changes) {
  if (!isGroup(base) || !isGroup(changes)) return changes;
  const names = new Set([...Object.keys(base), ...Object.keys(changes)]);
  return Object.fromEntries(
    [...names].map((name) => {
      if (!Object.hasOwn(changes, name)) return [name, base[name]];
      return [name, Object.hasOwn(base, name) ? overlay(base[name], changes[name]) : changes[name]];
    }),
  );
}

export function loadDefaults(root) {
  const folder = join(root, FOLDER);
  const messages = readJson(join(folder, FILES.messages));
  const settings = {
    ...readJson(join(folder, FILES.defaults), messages),
    texts: readJson(join(folder, FILES.texts), messages),
    messages,
  };
  checked(settings, folder, messages);
  return changed(settings, join(folder, FILES.local), local, messages);
}

// Lays the changes of a file over the settings, if there is one and it keeps to its groups
function changed(settings, path, allowed, messages) {
  if (!existsSync(path)) return settings;
  const changes = readJson(path, messages);
  if (!isGroup(changes)) throw new Error(fill(messages.expectedGroup, { where: path }));
  const refused = Object.keys(changes).filter((name) => !allowed.includes(name));
  if (refused.length > 0) {
    throw new Error(fill(messages.mayOnlyChange, { path, allowed: allowed.join(", "), refused: refused.join(", ") }));
  }
  return checked(overlay(settings, changes), path, messages);
}

// The defaults with the changes that a folder of documents makes for itself
export function loadSettings(root, documents) {
  const defaults = loadDefaults(root);
  return changed(defaults, join(documents, defaults.documents.ownSettings), ownable, defaults.messages);
}
