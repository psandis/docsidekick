import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { fill } from "../text/fill.js";

/**
 * Offers the documents to an assistant that speaks MCP. Every tool only reads, and only what
 * was read from the folder at the start: no tool takes a path to open.
 * @param {object} parts  settings, the index and the version
 */
export function createToolServer({ settings, index, version }) {
  const rules = settings.mcp;
  const server = new McpServer({ name: rules.name, version }, { instructions: rules.instructions });
  const annotations = { readOnlyHint: true, openWorldHint: false };

  const place = (passage) => ({ file: passage.file, line: passage.line, heading: passage.heading });
  const whole = (passage) => ({
    ...place(passage),
    text:
      passage.text.length > rules.maxPassageCharacters
        ? `${passage.text.slice(0, rules.maxPassageCharacters)} ${rules.cut}`
        : passage.text,
  });
  const result = (value) => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });
  const add = ({ name, title, description }, inputs, run) =>
    server.registerTool(name, { title, description, inputSchema: z.object(inputs), annotations }, run);

  add(
    rules.search,
    {
      query: z.string().trim().min(1).max(settings.server.maxQuestionCharacters),
      limit: z.number().int().min(1).max(rules.maxResults).optional(),
    },
    async ({ query, limit }) => {
      const hits = await index.rank(query);
      return result({
        passages: hits
          .slice(0, limit ?? Math.min(rules.results, rules.maxResults))
          .map((hit) => ({ score: Math.round(hit.score * 1000) / 1000, ...whole(hit.passage) })),
      });
    },
  );

  add(rules.list, {}, async () =>
    result({
      documents: [...new Set(index.passages.map((item) => item.file))].map((file) => ({
        file,
        sections: index.passages
          .filter((item) => item.file === file)
          .map(({ line, heading }) => ({ line, heading })),
      })),
    }),
  );

  add(rules.read, { file: z.string().min(1), line: z.number().int().min(1) }, async ({ file, line }) => {
    const passage = index.passages.find((item) => item.file === file && item.line === line);
    if (passage) return result(whole(passage));
    return { content: [{ type: "text", text: fill(rules.noPassage, { file, line }) }], isError: true };
  });

  return server;
}
