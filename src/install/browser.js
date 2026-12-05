import { spawn } from "node:child_process";
import { fill } from "../text/fill.js";

// Opens the page in the person's browser. Where that cannot be done, the address is told.
export function openBrowser(rules, port, messages, system = process, run = spawn) {
  const address = fill(rules.address, { port });
  const tell = () => console.log(fill(messages.openYourself, { address }));
  const command = rules.browser[system.platform];
  if (!command) return tell();
  const [program, ...first] = command;
  const child = run(program, [...first, address], { stdio: "ignore", detached: true });
  child.on("error", tell);
  child.unref();
}
