import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fill } from "../text/fill.js";
import { readMarkdown } from "./markdown.js";
import { normalise } from "./normalise.js";

// The readable files of a folder. Links are not followed, so nothing outside the folder can be
// pulled in, and hidden files are left alone.
function listFiles(folder, rules, messages) {
  const files = [];
  const skipped = [];
  const skip = (file, reason) => skipped.push({ file, reason });
  const visit = (directory) => {
    for (const name of readdirSync(directory).sort()) {
      if (name.startsWith(".") || rules.ignoredNames.includes(name)) continue;
      const path = join(directory, name);
      const file = relative(folder, path).split(sep).join("/");
      const info = lstatSync(path);
      if (info.isSymbolicLink()) skip(file, messages.skippedLink);
      else if (info.isDirectory()) visit(path);
      else if (!rules.extensions.includes(extname(name).toLowerCase())) continue;
      else if (info.size > rules.maxFileBytes) skip(file, messages.skippedLarge);
      else if (files.length >= rules.maxFiles) skip(file, messages.skippedMany);
      else files.push(file);
    }
  };
  if (existsSync(folder)) visit(folder);
  return { files, skipped };
}

const place = (passage) => `${passage.file}:${passage.line}`;

// The same question under two headings would leave no telling which answer is meant
function refuseDoubles(passages, messages) {
  const seen = new Map();
  for (const passage of passages) {
    for (const question of passage.questions) {
      const key = normalise(question);
      const other = seen.get(key);
      if (other && other !== passage) {
        throw new Error(fill(messages.listedTwice, { question, first: place(other), second: place(passage) }));
      }
      seen.set(key, passage);
    }
  }
}

export function readFolder(folder, rules, messages) {
  const { files, skipped } = listFiles(folder, rules, messages);
  if (files.length === 0) throw new Error(fill(messages.noDocuments, { folder }));
  const passages = files.flatMap((file) =>
    readMarkdown(file, readFileSync(join(folder, file), "utf8"), rules.questionPrefix, messages),
  );
  refuseDoubles(passages, messages);
  return { files, passages, skipped };
}

// Whether something was put in your own folder although nothing in it can be read
export function unreadOwn(root, settings) {
  const own = join(root, settings.folders.own);
  if (!existsSync(own) || listFiles(own, settings.documents, settings.messages).files.length > 0) return false;
  return readdirSync(own).some((name) => !name.startsWith("."));
}

// Your own documents when there are any, otherwise the demo
export function chooseFolder(root, settings) {
  const own = join(root, settings.folders.own);
  const { files } = listFiles(own, settings.documents, settings.messages);
  return files.length > 0 ? own : join(root, settings.folders.demo);
}
