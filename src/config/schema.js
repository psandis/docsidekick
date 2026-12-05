// The shape of the settings. Only shapes live here: every value and text is in the settings files.

/** @typedef {(value: unknown) => string | null} Rule  returns the name of the expected kind, or null */

/** @type {Rule} */
const text = (value) => (typeof value === "string" && value.length > 0 ? null : "kindText");

/** @type {Rule} */
const count = (value) => (Number.isInteger(value) && value >= 1 ? null : "kindCount");

/** @type {Rule} */
const amount = (value) => (Number.isFinite(value) && value >= 0 ? null : "kindAmount");

/** @type {Rule} */
const texts = (value) =>
  Array.isArray(value) && value.every((item) => text(item) === null) ? null : "kindTexts";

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
const files = (value) =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every(
    (file) =>
      text(file?.path) === null &&
      !file.path.split("/").includes("..") &&
      !file.path.startsWith("/") &&
      /^[0-9a-f]{64}$/.test(file.sha256) &&
      Object.keys(file).length === 2,
  )
    ? null
    : "kindFiles";

/** @type {Rule} */
const yesOrNo = (value) => (typeof value === "boolean" ? null : "kindYesOrNo");

/** @type {Rule}  empty, https, or http to this computer */
const modelAddress = (value) =>
  value === "" || /^https:\/\/[^\s]+$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/[^\s]*)?$/.test(value)
    ? null
    : "kindModelAddress";

/** @type {Rule} */
const optionalText = (value) => (typeof value === "string" ? null : "kindText");

/** @type {Rule}  the name of an environment variable, never a key itself */
const variable = (value) => (typeof value === "string" && /^([A-Z][A-Z0-9_]{0,63})?$/.test(value) ? null : "kindVariable");

/** @type {Rule} */
const anyGroup = (value) => (typeof value === "object" && value !== null && !Array.isArray(value) ? null : "kindGroup");

/** @type {Rule} */
const share = (value) => (Number.isFinite(value) && value >= 0 && value <= 1 ? null : "kindShare");

/** @type {Rule} */
const amounts = (value) => (Array.isArray(value) && value.every((item) => amount(item) === null) ? null : "kindAmounts");

/** @type {Rule} */
const commands = (value) =>
  Array.isArray(value) &&
  value.every(
    (item) => text(item?.label) === null && text(item.command) === null && Object.keys(item).length === 2,
  )
    ? null
    : "kindCommands";

const textFields = (...names) => Object.fromEntries(names.map((name) => [name, text]));
const tool = textFields("name", "title", "description");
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
  "kindAmount",
  "kindTexts",
  "kindColour",
  "kindLinks",
  "listedNoAnswer",
  "listedTwice",
  "noDocuments",
  "skippedLink",
  "skippedLarge",
  "skippedMany",
  "modelMissing",
  "noWriter",
  "answeringFailed",
  "portInUse",
  "started",
  "read",
  "leftOut",
  "stop",
  "nodeTooOld",
  "installing",
  "installFailed",
  "trimmed",
  "fetching",
  "fetchFailed",
  "wrongChecksum",
  "badPath",
  "kindFiles",
  "kindYesOrNo",
  "kindModelAddress",
  "kindVariable",
  "kindGroup",
  "writerUnset",
  "writerNoKey",
  "writerFailed",
  "writerEmpty",
  "kindShare",
  "kindAmounts",
  "noQuestions",
  "badQuestion",
  "tooFewQuestions",
  "limitsNow",
  "limitsProposed",
  "limitsCounted",
  "limitsOnOthers",
  "limitsHow",
  "kindCommands",
  "mcpReady",
  "connectIntro",
  "connectJson",
  "connectCommand",
  "connectPrivacy",
  "connectName",
  "ownUnread",
  "passageCut",
  "vectorsUnsaved",
  "openYourself",
  "vectors",
  "vectorsUnusable",
  "measuredListed",
  "measuredWordings",
  "measuredTraps",
  "measuredSaved",
);

export const shape = {
  folders: textFields("demo", "own", "models", "cache", "web"),
  cache: textFields("vectors"),
  start: { openBrowser: yesOrNo, browser: { darwin: texts, linux: texts, win32: texts }, address: text },
  mcp: {
    name: text,
    results: count,
    maxResults: count,
    maxPassageCharacters: count,
    cut: text,
    instructions: text,
    search: tool,
    list: tool,
    read: tool,
    noPassage: text,
    commands,
  },
  limits: {
    questions: text,
    answeredShare: share,
    offeredShare: share,
    leads: amounts,
    parts: count,
    fewestCovered: count,
    fewestUncovered: count,
  },
  measure: textFields("questions", "development", "traps", "baseline"),
  documents: {
    extensions: texts,
    ignoredNames: texts,
    questionPrefix: text,
    ownSettings: text,
    maxFileBytes: count,
    maxFiles: count,
  },
  model: {
    name: text,
    precision: text,
    pooling: text,
    closestTexts: count,
    address: text,
    revision: text,
    fetchSeconds: count,
    files,
  },
  install: { packages: text, platformBinaries: text, unused: texts, downloads: text },
  decider: {
    sure: amount,
    lead: amount,
    offer: amount,
    choices: count,
    shortInputWords: count,
    shortestHeadingWord: count,
    greetings: texts,
    helpWords: texts,
  },
  writer: {
    type: text,
    url: modelAddress,
    model: optionalText,
    keyVariable: variable,
    timeoutSeconds: count,
    request: anyGroup,
    noAnswer: text,
    instructions: text,
    prompt: text,
    passage: text,
    notice: text,
    worded: text,
  },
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
    "short",
    "choice",
    "unknown",
    "emptyQuestion",
    "longQuestion",
    "tooMany",
    "notAllowed",
    "notFound",
    "unreadable",
    "failed",
  ),
  messages,
};

// What a folder of documents may change. Everything about safety stays with the program.
export const ownable = ["decider", "texts", "page"];

// What this computer may change for itself in a file that is never committed. Where answers are
// sent belongs here, so that a folder of documents from someone else cannot redirect them.
export const local = ["writer", "server", "start"];
