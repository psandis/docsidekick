import { fill } from "../text/fill.js";

// A folder name must not be able to run anything when a line is pasted into a shell
export function quote(value, platform) {
  if (/^[\w./:@-]+$/.test(value)) return value;
  if (platform === "win32") return `"${value.replaceAll('"', "")}"`;
  return `'${value.replaceAll("'", "'\\''")}'`;
}

// The text to copy, with full paths, for connecting a folder of documents to an assistant
export function connection({ settings, node, script, folder, documents, platform }) {
  const { mcp: rules, messages } = settings;
  if (!/^[\w-]+$/.test(rules.name)) throw new Error(messages.connectName);
  const args = [script, folder];
  const line = [node, ...args].map((value) => quote(value, platform)).join(" ");
  const json = JSON.stringify({ mcpServers: { [rules.name]: { command: node, args } } }, null, 2);
  return [
    fill(messages.connectIntro, { documents, folder }),
    "",
    messages.connectJson,
    "",
    json,
    ...rules.commands.flatMap(({ label, command }) => [
      "",
      fill(messages.connectCommand, { label }),
      "",
      `  ${fill(command, { name: rules.name, line })}`,
    ]),
    "",
    messages.connectPrivacy,
  ].join("\n");
}
