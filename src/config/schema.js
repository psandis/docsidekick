// The shape of the settings. Only shapes live here: every value and text is in the settings files.

/** @typedef {(value: unknown) => string | null} Rule  returns the name of the expected kind, or null */

/** @type {Rule} */
const text = (value) => (typeof value === "string" && value.length > 0 ? null : "kindText");

/** @type {Rule} */
const count = (value) => (Number.isInteger(value) && value >= 1 ? null : "kindCount");

/** @type {Rule} */
const texts = (value) =>
  Array.isArray(value) && value.every((item) => typeof item === "string") ? null : "kindTexts";

/** @type {Rule} */
const colour = (value) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? null : "kindColour");

/** @type {Rule} */
const links = (value) =>
  Array.isArray(value) &&
  value.every(
    (link) =>
      text(link?.label) === null &&
      typeof link.url === "string" &&
      link.url.startsWith("https://") &&
      Object.keys(link).length === 2,
  )
    ? null
    : "kindLinks";

/** @type {Rule} */
const yesOrNo = (value) => (typeof value === "boolean" ? null : "kindYesOrNo");

/** @type {Rule}  empty, https, or http to this computer */
const modelAddress = (value) =>
  value === "" || /^https:\/\/[^\s]+$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s]*)?$/.test(value)
    ? null
    : "kindModelAddress";

/** @type {Rule} */
const optionalText = (value) => (typeof value === "string" ? null : "kindTextOrNothing");

/** @type {Rule}  the name of an environment variable, never a key itself */
const variable = (value) => (typeof value === "string" && /^([A-Z][A-Z0-9_]{0,63})?$/.test(value) ? null : "kindVariable");

/** @type {Rule} */
const anyGroup = (value) => (typeof value === "object" && value !== null && !Array.isArray(value) ? null : "kindGroup");

export const EACH = Symbol("each");
const each = (rules) => ({ [EACH]: rules });
const optional = (rule) => Object.assign((value) => rule(value), { optional: true });

const textFields = (...names) => Object.fromEntries(names.map((name) => [name, text]));
const colourFields = (...names) => Object.fromEntries(names.map((name) => [name, colour]));

// What the person running the program is told
const messages = textFields(
  "invalidJson",
  "notAsExpected",
  "expected",
  "unknownName",
  "missing",
  "expectedGroup",
  "mayOnlyChange",
  "top",
  "kindText",
  "kindCount",
  "kindTexts",
  "kindColour",
  "kindLinks",
  "listedNoAnswer",
  "listedTwice",
  "noDocuments",
  "skippedLink",
  "skippedLarge",
  "skippedMany",
  "answeringFailed",
  "portInUse",
  "started",
  "read",
  "leftOut",
  "stop",
  "kindYesOrNo",
  "kindModelAddress",
  "kindVariable",
  "kindGroup",
  "ownUnread",
  "openYourself",
  "measuredListed",
  "kindTextOrNothing",
  "documentsTooLong",
  "noWay",
  "noCommand",
  "commandFailed",
  "measuredWordings",
  "measuredTraps",
  "measuredFailed",
  "modelReady",
  "modelHere",
  "modelsNone",
  "unknownModel",
  "modelUnset",
  "thisComputer",
);

export const shape = {
  folders: textFields("demo", "own", "web"),
  start: { openBrowser: yesOrNo, browser: { darwin: texts, linux: texts, win32: texts }, address: text },
  documents: {
    extensions: texts,
    ignoredNames: texts,
    questionPrefix: text,
    ownSettings: text,
    maxFileBytes: count,
    maxFiles: count,
  },
  answer: { maxCharacters: count, shortestQuote: count, instructions: text },
  model: {
    start: optionalText,
    timeoutSeconds: count,
    findSeconds: count,
    prompt: text,
    cloudNames: texts,
    claudeCode: { command: text, arguments: texts, check: texts },
    anthropic: { version: text, maxTokens: count },
  },
  // Any number of models under names of one's own
  models: each({
    title: optional(text),
    way: optional(text),
    url: optional(modelAddress),
    name: optional(text),
    keyVariable: optional(variable),
    receiver: optional(text),
    request: optional(anyGroup),
  }),
  measure: { ...textFields("questions", "development", "traps"), atOnce: count },
  server: {
    host: text,
    port: count,
    allowedHosts: texts,
    maxQuestionCharacters: count,
    maxBodyBytes: count,
    requestsPerMinute: count,
  },
  page: {
    language: text,
    links,
    theme: colourFields("ink", "glow", "card", "cardDeep", "line", "text", "soft", "accent"),
  },
  texts: textFields(
    "title",
    "mark",
    "headline",
    "headlineAccent",
    "subtitle",
    "footer",
    "note",
    "placeholder",
    "ask",
    "topics",
    "welcome",
    "unknown",
    "emptyQuestion",
    "longQuestion",
    "tooMany",
    "notAllowed",
    "notFound",
    "unreadable",
    "failed",
    "waiting",
    "noteHere",
    "model",
    "here",
    "needsKey",
    "needsStart",
    "noModel",
    "answeredBy",
  ),
  messages,
};

// What a folder of documents may change. Everything about safety stays with the program.
export const ownable = ["texts", "page"];

// What this computer may change for itself in a file that is never committed. Where texts are
// sent belongs here, so that a folder of documents from someone else cannot redirect them.
export const local = ["model", "models", "server", "start"];
