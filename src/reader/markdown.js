/**
 * @typedef {object} Passage  the text under one heading
 * @property {string} file
 * @property {number} line  where its heading is
 * @property {string} heading  the closest heading
 * @property {string[]} questions  listed as answered by this passage
 * @property {string} text
 */

import { fill } from "../text/fill.js";

const HEADING = /^(#{1,6})\s+(.*)$/;
const FENCE = "```";

/**
 * Splits Markdown into passages. Lines that start with the question prefix list the questions
 * that the passage answers. Inside code blocks there are no headings or questions.
 * @returns {Passage[]}
 */
export function readMarkdown(file, markdown, questionPrefix, messages) {
  const passages = [];
  let heading = "";
  let line = 1;
  let body = [];
  let questions = [];
  let fenced = false;

  const finish = () => {
    const text = body.join("\n").trim();
    if (questions.length > 0 && !text) {
      throw new Error(fill(messages.listedNoAnswer, { place: `${file}:${line}` }));
    }
    if (text) passages.push({ file, line, heading, questions, text });
    body = [];
    questions = [];
  };

  markdown.split(/\r?\n/).forEach((content, index) => {
    if (content.startsWith(FENCE)) fenced = !fenced;
    const title = fenced ? null : HEADING.exec(content);
    if (title) {
      finish();
      heading = title[2].trim();
      line = index + 1;
    } else if (!fenced && content.startsWith(questionPrefix)) {
      const question = content.slice(questionPrefix.length).trim();
      if (question) questions.push(question);
    } else {
      body.push(content);
    }
  });
  finish();
  return passages;
}
