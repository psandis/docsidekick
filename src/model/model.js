import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { fill } from "../text/fill.js";

/** @typedef {{ rules: string, documents: string, question: string }} Parts */

const HERE = new Set(["localhost", "127.0.0.1"]);
const seconds = (count) => AbortSignal.timeout(count * 1000);
const written = (rules, { documents, question }) => fill(rules.prompt, { documents, question });
const bearer = (key) => (key ? { authorization: `Bearer ${key}` } : {});

async function post(address, headers, body, rules, model, send) {
  const response = await send(address, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    // A redirect could carry the key somewhere else
    redirect: "error",
    signal: seconds(rules.timeoutSeconds),
    body: JSON.stringify({ ...model.request, model: model.name, ...body }),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

// Runs a command in an empty place, so that no project's instructions are added
const start = (run, command, given, count, stdio) => run(command, given, { cwd: tmpdir(), timeout: count * 1000, stdio });

// Each way tells how a question is asked. A model that is not given a name is looked for.
const ways = {
  // Claude Code on this computer, with the person's own sign in. It is given no tools.
  claudeCode: (model, rules, messages, { run }) => (parts) =>
    new Promise((done, failed) => {
      const { command, arguments: first } = rules.claudeCode;
      const given = [...first, "--model", model.name, "--system-prompt", parts.rules];
      const child = start(run, command, given, rules.timeoutSeconds, ["pipe", "pipe", "ignore"]);
      const heard = [];
      child.stdout.on("data", (part) => heard.push(part));
      child.on("error", () => failed(new Error(fill(messages.noCommand, { command }))));
      child.on("close", (code) =>
        code === 0 ? done(Buffer.concat(heard).toString("utf8")) : failed(new Error(fill(messages.commandFailed, { command }))),
      );
      child.stdin.on("error", () => {});
      child.stdin.end(written(rules, parts));
    }),

  // The Claude API. The documents come first and are kept in its cache between questions.
  anthropic: (model, rules, _messages, { send, key }) => async ({ rules: system, documents, question }) => {
    const { version, maxTokens } = rules.anthropic;
    const body = {
      max_tokens: maxTokens,
      system: [
        { type: "text", text: system },
        { type: "text", text: documents, cache_control: { type: "ephemeral" } },
      ],
      messages: [{ role: "user", content: question }],
    };
    const headers = { "x-api-key": key, "anthropic-version": version };
    const reply = await post(`${model.url}/messages`, headers, body, rules, model, send);
    return reply.content.filter((part) => part.type === "text").map((part) => part.text).join("");
  },

  // The interface that OpenAI offers, also offered by others and by runners on one's own computer
  compatible: (model, rules, _messages, { send, key }) => async (parts) => {
    const messages = [
      { role: "system", content: parts.rules },
      { role: "user", content: written(rules, parts) },
    ];
    const reply = await post(`${model.url}/chat/completions`, bearer(key), { messages }, rules, model, send);
    return reply.choices?.[0]?.message?.content ?? "";
  },
};

const commandWorks = ({ command, check }, count, run) =>
  new Promise((done) => {
    const child = start(run, command, check, count, "ignore");
    child.on("error", () => done(false));
    child.on("close", (code) => done(code === 0));
  });

// The names of the models that a service has, or null when it does not reply
async function namesAt(url, key, count, send) {
  try {
    const response = await send(`${url}/models`, { headers: bearer(key), redirect: "error", signal: seconds(count) });
    return response.ok ? ((await response.json()).data ?? []).map((item) => item.id) : null;
  } catch {
    return null;
  }
}

/**
 * Looks which of the models in the settings can be used now. here: the texts stay on this computer.
 * @returns {Promise<{ id: string, label: string, ready: boolean, here: boolean, receiver: string,
 *   needs?: string, ask?: (parts: Parts) => Promise<string> }[]>}
 */
export async function findModels({ model: rules, models }, messages, world = { send: fetch, env: process.env, run: spawn }) {
  const found = await Promise.all(
    Object.entries(models).map(async ([id, given]) => {
      const item = { title: id, way: "compatible", url: "", keyVariable: "", ...given };
      if (!Object.hasOwn(ways, item.way)) throw new Error(fill(messages.noWay, { name: item.way, ways: Object.keys(ways).join(", ") }));
      if (item.way !== "claudeCode" && !item.url) throw new Error(fill(messages.modelUnset, { id }));
      const host = item.url ? new URL(item.url).hostname : "";
      const key = item.keyVariable ? world.env[item.keyVariable] : "";

      const one = (name, ready, needs) => {
        // Some runners on this computer pass models with such names on to a service of theirs
        const passedOn = rules.cloudNames.some((end) => name?.endsWith(end));
        const here = HERE.has(host) && !passedOn;
        return {
          id: item.name || !name ? id : `${id}/${name}`,
          label: name ? `${item.title} ${name}` : item.title,
          ready,
          here,
          receiver: here ? messages.thisComputer : (item.receiver ?? (passedOn ? item.title : host)),
          ...(needs && { needs }),
          ...(ready && { ask: ways[item.way]({ ...item, name }, rules, messages, { ...world, key }) }),
        };
      };

      if (item.keyVariable && !key) return [one(item.name, false, item.keyVariable)];
      if (item.way === "claudeCode") return [one(item.name, await commandWorks(rules.claudeCode, rules.findSeconds, world.run))];
      if (item.name && item.keyVariable) return [one(item.name, true)];
      const names = await namesAt(item.url, key, rules.findSeconds, world.send);
      if (item.name) return [one(item.name, names !== null)];
      return names?.length ? names.map((name) => one(name, true)) : [one(undefined, false)];
    }),
  );
  // The model to start with comes first, then those that keep the texts on this computer
  const rank = (item) => (item.id === rules.start ? 0 : item.ready && item.here ? 1 : item.ready ? 2 : 3);
  return found.flat().sort((a, b) => rank(a) - rank(b));
}
