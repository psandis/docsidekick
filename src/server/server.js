import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative, sep } from "node:path";
import { fill } from "../text/fill.js";
import { createLimit } from "./limit.js";

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
const HEADERS = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
};

// Only the files found in the page's folder can be asked for
function pageFiles(folder) {
  const files = new Map();
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const path = join(entry.parentPath, entry.name);
    files.set(`/${relative(folder, path).split(sep).join("/")}`, path);
  }
  files.set("/", join(folder, "index.html"));
  return files;
}

// The parts are joined before they are read as text: a letter may be split between two
async function readBody(request, limit) {
  const parts = [];
  let size = 0;
  for await (const part of request) {
    size += part.length;
    if (size > limit) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString("utf8");
}

/**
 * The page and its one question address. It answers nothing itself.
 * @param {object} parts  settings, the page's folder, answer, the topics and findModels
 */
export function createPageServer({ settings, web, answer, topics, findModels }) {
  const { server: rules, texts, page, messages } = settings;
  // Drawings take their colours from the settings
  const read = (file) =>
    extname(file) === ".svg" ? fill(readFileSync(file, "utf8"), page.theme) : readFileSync(file);
  const files = pageFiles(web);
  const allow = createLimit(rules.requestsPerMinute);
  // Kept between questions, so that a question does not wait for the looking
  let models = [];
  const pick = (wanted) => models.find(({ id, ready }) => ready && (!wanted || id === wanted));
  const about = {
    texts,
    page,
    maxQuestionCharacters: rules.maxQuestionCharacters,
    topics,
  };

  return createServer(async (request, response) => {
    const send = (status, type, body) => {
      response.writeHead(status, { ...HEADERS, "content-type": `${type}; charset=utf-8` });
      response.end(body);
    };
    const json = (status, value) => send(status, "application/json", JSON.stringify(value));
    const refuse = (status, message) => json(status, { error: message });

    // Only requests addressed to this computer by name: another web page cannot reach in
    const host = (request.headers.host ?? "").replace(/:\d+$/, "");
    if (!rules.allowedHosts.includes(host)) return refuse(403, texts.notAllowed);

    const path = (request.url ?? "").split("?")[0];
    if (request.method === "GET" && path === "/settings") {
      // Looked for each time: a model may have been started or added since
      models = await findModels();
      return json(200, { ...about, models: models.map(({ ask, ...model }) => model) });
    }
    if (request.method === "GET") {
      const file = files.get(path);
      if (!file) return refuse(404, texts.notFound);
      return send(200, TYPES[extname(file)] ?? "application/octet-stream", read(file));
    }
    if (request.method !== "POST" || path !== "/ask") return refuse(404, texts.notFound);
    if (!allow(request.socket.remoteAddress)) return refuse(429, texts.tooMany);

    let question;
    let wanted;
    try {
      const body = await readBody(request, rules.maxBodyBytes);
      if (body === null) return refuse(413, texts.longQuestion);
      ({ question, model: wanted } = JSON.parse(body));
    } catch {
      return refuse(400, texts.unreadable);
    }
    if (typeof question !== "string" || !question.trim()) return refuse(400, texts.emptyQuestion);
    if (question.length > rules.maxQuestionCharacters) return refuse(400, texts.longQuestion);

    try {
      if (!pick(wanted)) models = await findModels();
      const model = pick(wanted);
      if (!model) return refuse(503, texts.noModel);
      const reply = await answer(question, model.ask);
      return json(200, reply.text ? { ...reply, by: model.label } : reply);
    } catch (error) {
      // The question is not written to the log
      console.error(fill(messages.answeringFailed, { detail: error.message }));
      return refuse(500, texts.failed);
    }
  });
}
