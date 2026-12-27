# docsidekick

[![CI](https://img.shields.io/github/actions/workflow/status/psandis/docsidekick/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/psandis/docsidekick/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

Ask your own documents. A small open model on your computer finds the passage, shows where it is from, or says that it does not know.

![docsidekick answering from its own documents](assets/screenshot.png)

It quotes your documents and writes no text of its own, unless you set up a model to word the answers. No API keys, no fees, English only. An assistant that supports MCP can search the same documents.

## Why docsidekick exists

If your documents may be sent to a service and you want the best answers, use ChatGPT, Claude or a similar assistant directly: they understand far better. docsidekick is for the cases where that is not what you want:

| You need | docsidekick |
| --- | --- |
| Documents that must not leave your computer | Nothing is sent anywhere while it quotes, or words answers with a model on your own computer |
| No account and no bill | The search model runs locally |
| The exact wording, with its source | The passage is quoted. It can still pick the wrong one |
| To decide what a question is answered with | `Q:` lines under a heading |
| To see how such a tool works, with honest measurements | Small parts, settings in data files, tests and published results |

It is a search that understands other wordings moderately well, not a chat model that answers anything: read [How good is it](#how-good-is-it) before relying on it.

## Requirements

| What | Need |
| --- | --- |
| [Node.js](https://nodejs.org) | 22.12 or newer. Nothing else is installed by hand |
| Disk | About 183 MB after the first start: libraries 160 MB, model 23 MB (measured on macOS) |
| Memory | About 170 to 290 MB while running |
| Network | Only for the first start |
| Graphics card | Not needed |

## Start

```sh
git clone https://github.com/psandis/docsidekick.git
cd docsidekick
npm start
```

Or without a terminal, once the folder is on your computer:

| System | Do this |
| --- | --- |
| macOS | Double click `start.command` |
| Windows | Double click `start.bat`. **The file itself has not been tried by hand** |
| Linux | `sh start.sh`. **The file itself has not been tried by hand** |
| A terminal | `npm start` |

The first start installs the packages, removes the parts this computer does not need, fetches the model and checks it, and opens `http://localhost:4180` in your browser. From an empty copy this took 8 seconds on a fast connection. Later starts fetch nothing. Stop with Ctrl+C or by closing the window.

```text
docsidekick: http://localhost:4180
5 documents, 18 passages from /path/to/docsidekick/content
vectors: 63 read from the saved ones, 0 made
Press Ctrl+C to stop.
```

macOS may ask for permission the first time a downloaded file is opened. `npm start -- --no-open` does not open a browser.

## Use your own documents

1. Put `.md`, `.markdown` or `.txt` files in a folder called `private` inside the project. Subfolders are read too. Hidden files and links are not.
2. Start again. As long as `private` has documents they are used instead of the demo in [content](content/).
3. Optionally add `private/settings.json`, see [Configuration](#configuration).

`private` is ignored by Git.

## Writing documents

An answer is one passage: the text under one heading.

```markdown
## Publishing

Q: How do I publish it?
Q: Can I host it online?

Put the folder on a static web host.
```

| Do | Why |
| --- | --- |
| Write `Q:` lines in the words people use | A listed question always gets that answer, and they help other wordings most |
| One subject under each heading | The passage is shown as a whole |
| Keep a passage under about 150 words | The model's makers set 256 tokens. Beyond 512 the rest is not compared, and the start says which passage is too long |
| Write whole sentences that make sense alone | The passage is quoted as it is |

`Q:` lines are optional. The same question under two headings stops the start and names both places.

## How it answers

| Question | Reply |
| --- | --- |
| Same as a `Q:` line, ignoring capitals and punctuation | That passage |
| A greeting or a request for help | A welcome, and the topics |
| One or two words | Passages whose heading has the word, otherwise a request for a whole question |
| Clearly closest in meaning | The passage with file and line |
| Fairly close | Up to three passages to choose from |
| Nothing close | "I do not know" |

The model turns each listed question and passage into numbers. A passage scores the mean of its two closest texts.

## Let a model word the answers

By default passages are quoted. A model can word the answer instead: the program still finds the passages, and the model is given the question and those passages, and no tools. It is asked only when the program had to judge: a listed question, a greeting or "I do not know" never reaches it. If the model cannot be asked, the passages are quoted.

Create `settings/local.json`. It belongs to this computer and is ignored by Git:

```json
{
  "writer": {
    "type": "openai-compatible",
    "url": "http://localhost:11434/v1",
    "model": "the name of a model you have in Ollama"
  }
}
```

For a service that needs a key, name the environment variable that holds it. The key itself is never written in a file.

```json
{
  "writer": {
    "type": "openai-compatible",
    "url": "https://api.openai.com/v1",
    "model": "the name of the model",
    "keyVariable": "MODEL_API_KEY"
  }
}
```

| Service | `url` |
| --- | --- |
| Ollama on your computer | `http://localhost:11434/v1` |
| OpenAI | `https://api.openai.com/v1` |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` |
| xAI Grok | `https://api.x.ai/v1` |

The addresses of Ollama, Gemini and xAI were read from their documentation on 2026-12-05. **No real service or local model has been called:** the writer is tested against a stand-in service. How good the answers are with any model has not been measured. Anthropic's Claude needs its own writer, which is not built.

Set the key, then start: `export MODEL_API_KEY=...` (macOS, Linux), `$env:MODEL_API_KEY="..."` (Windows PowerShell). A key set in a terminal is not seen when starting by double click.

**With a service, your question and the found passages leave your computer and may cost money.** The page says so. Set a spending limit at the provider.

## Use it from an assistant (MCP)

An assistant that supports the [Model Context Protocol](https://modelcontextprotocol.io/) can search your documents with the same meaning search, and words the answer itself. No key is needed for docsidekick.

1. Start docsidekick once with `npm start`, so that everything is installed.
2. In the project folder run:

   ```sh
   node tools/connect.js
   ```

   It prints the settings for assistants that are set up with a JSON file, and a command for Claude Code, both with full paths. It changes nothing. Name a folder to connect other documents: `node tools/connect.js /path/to/folder`.
3. Copy the part your assistant needs, and restart the assistant.

The assistant starts `node tools/mcp.js <folder>` itself (`npm run mcp` shows the same for a person). `npm run connect` is the same as step 2.

| Tool | Does |
| --- | --- |
| `search_documents` | Finds the passages closest in meaning, with file, line and a score from 0 to 1 |
| `list_documents` | Lists the documents and their headings |
| `read_passage` | Reads the passage under a heading |

All three only read. Restart the assistant after changing documents. Run `connect` again after moving the project or updating Node.

**The passages an assistant reads are sent to whoever runs its model.** Connect only documents that may be sent there.

Checked on 2026-12-27 with the clients of versions 1 and 2 of the official MCP library, and in Claude Code 2.1.337 on macOS, which connected, searched the demo and answered one question with the right source. How well an assistant answers with it has not been measured, and other assistants have not been tried.

## How good is it

Measured on 2026-12-05 on the 18 passages of the demo, with `node tools/measure.js`:

```text
listed questions: 45 of 45
32 other wordings: 14 answered right, 13 offered right, 0 answered wrong, 5 missed
17 traps: 3 answered, 7 shown choices, 7 told "I do not know"
```

That is on an Apple processor. On the Linux and Windows machines of GitHub Actions the same version gave 3 answered, 6 shown choices and 8 told "I do not know": the 8 bit model scores a little differently on another processor.

In words: asked differently, it answers directly less than half of the time, and usually the person has to pick. **3 of 17 questions that the documents do not cover were still answered.** The aim was at most 1.

The content and the questions had the same author, and the limits were chosen on an earlier wording of the content, so real use is likely to be weaker. Quality with large content has not been measured. Changing a few sentences moved the results: the limits depend on the content, see [Set the limits for your documents](#set-the-limits-for-your-documents).

### What was tried

Measured on a test version with the same kind of questions.

| Tried | Result |
| --- | --- |
| Word search | Did not understand other wordings |
| Word vectors, 1.7 MB in the browser | 2 of 32 answered directly |
| Without `Q:` lines | 1 of 32 answered directly, against 6 with them, scoring by the best single match |
| Scoring by the two closest texts instead of one | 6 to 14 of 32 answered directly |
| The chosen model in full precision (90 MB) | No gain |
| `all-MiniLM-L12-v2`, `bge-small-en-v1.5`, `e5-small-v2` | No better |
| Reranker `ms-marco-MiniLM-L-6-v2` alone | Much weaker and about 100 times slower |

## Set the limits for your documents

The limits that decide between answering, offering choices and "I do not know" depend on the content. `npm run limits` proposes them from your own questions. It changes nothing.

Write `private/questions.json`: questions in other words than your `Q:` lines, with the file and heading that answer each, and questions that your documents do not answer without them.

```json
[
  { "question": "Is there any charge for using this?", "file": "1-about.md", "heading": "What does it cost" },
  { "question": "How do I bake sourdough bread?" }
]
```

At least 10 of the first kind and 5 of the second are needed, and more is better. The rule: as many right direct answers as possible while at most 6 % of the uncovered questions are answered, then the lowest limit of offering at which at most half of them are shown choices. On the demo:

```text
Limits now: sure 0.38, lead 0.08, offer 0.22
  32 answerable: 14 answered right, 13 offered right, 0 answered wrong, 5 missed
  17 uncovered: 3 answered, 7 shown choices, 7 told "I do not know"
Proposed limits: sure 0.486, lead 0, offer 0.221
  32 answerable: 7 answered right, 20 offered right, 0 answered wrong, 5 missed
  17 uncovered: 1 answered, 8 shown choices, 8 told "I do not know"
The same rule, counted on questions that did not help to choose (nearer to real use):
  32 answerable: 3 answered right, 24 offered right, 0 answered wrong, 5 missed
  17 uncovered: 1 answered, 8 shown choices, 8 told "I do not know"
```

**Fewer wrong answers cost direct answers:** here two fewer uncovered questions are answered, and 7 to 11 more of the right ones have to be picked from choices. To use the proposal, put the printed `decider` line in `private/settings.json`. The demo keeps its current limits.

## Capacity and load

Measured on 2026-12-05 on an Apple M3 Pro, macOS, Node 24.16.0. Small servers have not been measured.

| Passages | Preparing, first start | Preparing, later | A question, median / 95th | Peak memory | Saved vectors |
| --- | --- | --- | --- | --- | --- |
| 18 (demo) | under 1 s | at once | 1.3 / 2.0 ms | 174 MB | 0.1 MB |
| 1,000 | 2.3 s | 0.01 s | 2.3 / 5.1 ms | 190 MB | 3.2 MB |
| 5,000 | 10.4 s | 0.03 s | 5.8 / 8.8 ms | 218 MB | 16 MB |

The larger sets are generated text, which measures resources only. On the test version 20,000 passages took 26 ms a question and 285 MB.

| Load on the demo, with the request limit lifted | Result |
| --- | --- |
| 300 questions one after another | median 1.8 ms, 95th 4.0 ms |
| 50, 100 or 200 at the same moment | All answered, 200 in 0.32 s |
| 500 at the same moment | 328 answered, 172 connections refused. The server stayed up |
| Memory after the load | 288 MB |

By default one address may ask 120 questions a minute.

## Configuration

Every value and text is in [settings](settings/):

| File | Holds |
| --- | --- |
| `settings/defaults.json` | Values |
| `settings/texts.json` | What the page shows and says |
| `settings/messages.json` | What the person running it is told |

Do not edit these. `settings/local.json` changes the groups `writer`, `server` and `start` for this computer. A `settings.json` beside the documents, such as `private/settings.json`, changes only the groups `texts`, `page` and `decider`. Values are replaced. Unknown names and wrong values stop the start with the file and the name.

```json
{
  "texts": { "headline": "Ask our handbook.", "unknown": "I could not find that. Ask the office." },
  "page": { "links": [{ "label": "Intranet", "url": "https://example.com/" }] },
  "decider": { "sure": 0.45 }
}
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `decider.sure` | 0.38 | Score needed to answer directly. Higher answers less and less often wrongly |
| `decider.lead` | 0.08 | How far the best must be ahead of the next to answer directly |
| `decider.offer` | 0.22 | Score needed to be offered as a choice |
| `decider.choices` | 3 | Choices offered at most |
| `decider.shortInputWords` | 2 | Inputs this short are matched to headings only |
| `decider.shortestHeadingWord` | 4 | Shorter words are not matched to headings |
| `decider.greetings` | hello, hi, ... | Answered with a welcome |
| `decider.helpWords` | help, topics, ... | Answered with a welcome |
| `page.language` | en | Language of the page |
| `page.links` | none | Links in the header, https only |
| `page.theme` | dark blue and lime | Colours of the page and its icon |
| `writer.type` | quote | `quote` or `openai-compatible` |
| `writer.url` | none | Base address of the model service |
| `writer.model` | none | Name of the model |
| `writer.keyVariable` | none | Environment variable that holds the key |
| `writer.timeoutSeconds` | 30 | How long to wait for the model |
| `writer.request` | empty | Further fields of the request, such as a length limit your service uses |
| `writer.noAnswer` | NONE | What the model replies when the passages do not answer |
| `writer.instructions` | stay with the passages | What the model is told |
| `writer.prompt` | question and passages | The form of what is sent |
| `writer.passage` | source, heading, text | The form of one passage |
| `writer.notice` | names the host | Shown on the page when something is sent away |
| `writer.worded` | check the passages | Shown under a model's answer |
| `server.host` | 127.0.0.1 | Who can reach the server: this computer |
| `server.port` | 4180 | Port of the page |
| `server.allowedHosts` | localhost, 127.0.0.1 | Names a request may be addressed to |
| `server.maxQuestionCharacters` | 500 | Longest question |
| `server.maxBodyBytes` | 4096 | Largest request |
| `server.requestsPerMinute` | 120 | Questions a minute from one address |
| `documents.extensions` | .md, .markdown, .txt | Files read |
| `documents.ignoredNames` | node_modules | Folders and files skipped |
| `documents.questionPrefix` | Q: | Starts a listed question |
| `documents.ownSettings` | settings.json | Name of a folder's own settings |
| `documents.maxFileBytes` | 1048576 | Larger files are left out |
| `documents.maxFiles` | 2000 | Files read at most |
| `model.name` | Xenova/all-MiniLM-L6-v2 | The model |
| `model.precision` | q8 | Its 8 bit version |
| `model.pooling` | mean | As the model's makers set it |
| `model.closestTexts` | 2 | Texts whose mean is a passage's score |
| `model.address` | Hugging Face | Where model files are fetched from |
| `model.revision` | a fixed version | The version fetched |
| `model.fetchSeconds` | 300 | Longest time to fetch one file |
| `model.files` | four files | Their names and checksums |
| `folders.demo` | content | Demo documents |
| `folders.own` | private | Your documents |
| `folders.models` | models | The fetched model |
| `folders.cache` | cache | Saved vectors |
| `folders.web` | web | The page |
| `cache.vectors` | vectors.bin | File of saved vectors |
| `start.openBrowser` | true | Whether `npm start` opens a browser |
| `start.browser` | per system | The command that opens it |
| `start.address` | localhost | The address opened |
| `install.packages` | node_modules | Nothing outside this is ever trimmed |
| `install.platformBinaries` | the model engine's folder | Engines of other systems are removed here |
| `install.unused` | the browser engine | Packages removed after installing |
| `install.downloads` | npm | Download folder in the cache, removed after installing |
| `mcp.name` | docsidekick | Name of the connection |
| `mcp.results` | 5 | Passages given for a search |
| `mcp.maxResults` | 10 | Most an assistant may ask for |
| `mcp.maxPassageCharacters` | 4000 | Longer passages are cut |
| `mcp.cut` | [cut] | Marks a cut passage |
| `mcp.instructions` | stay with the passages | What assistants are told about the tools |
| `mcp.search` | search_documents | Name and description of the search tool |
| `mcp.list` | list_documents | Name and description of the listing tool |
| `mcp.read` | read_passage | Name and description of the reading tool |
| `mcp.noPassage` | a sentence | Said when no passage starts on the line |
| `mcp.commands` | Claude Code | Ready commands that `connect` prints |
| `limits.questions` | questions.json | Your questions, beside your documents |
| `limits.answeredShare` | 0.06 | Share of uncovered questions that may be answered |
| `limits.offeredShare` | 0.5 | Share of uncovered questions that may be shown choices |
| `limits.leads` | 0 to 0.2 | Leads tried |
| `limits.parts` | 5 | Parts of the check on questions that did not help to choose |
| `limits.fewestCovered` | 10 | Fewest questions with an answer |
| `limits.fewestUncovered` | 5 | Fewest questions without |
| `measure.questions` | tests/questions | Question sets of the demo |
| `measure.development` | development.json | Questions in other words |
| `measure.traps` | traps.json | Questions not covered |
| `measure.baseline` | tests/baseline/experiment.json | Saved replies the tests compare with |

## Commands

| Command | Does |
| --- | --- |
| `npm start` | Installs and fetches what is missing, starts, opens the browser |
| `npm run serve` | Starts without installing or fetching |
| `npm run fetch` | Only fetches the model |
| `npm run limits` | Proposes the limits from your questions |
| `npm run connect` | Prints how to connect an assistant over MCP |
| `npm run mcp` | The server an assistant starts |
| `npm test` | The tests |
| `node tools/measure.js` | Counts the replies to the demo's question sets. `--save` stores them for the tests |

The page asks the server with `POST /ask` and a body such as `{"question": "Is it free to use?"}`. The reply has `kind` (`answer`, `choice`, `unknown`, `short` or `welcome`) and `passages` with `file`, `line`, `heading` and `text`.

## Storage and privacy

| What | Where |
| --- | --- |
| Your documents | Only where you put them |
| Saved vectors of document texts | `cache/`. The texts are not in the file |
| The model | `models/` |
| Questions | Not saved and not logged |

Answering makes no outside calls, unless you set up a model service: the search model is read from disk. The first start downloads packages from npm and the model from Hugging Face. A link on the page leaves your computer only when clicked.

## Security

- Listens on this computer only, and refuses requests addressed to other names.
- No sign in. **Do not open it to a network as it is.**
- Limits the size of requests, the length of questions and the number a minute.
- Gives out only the page, its settings texts and the passages. Links in a document folder are not followed.
- Document text is shown as text, never as HTML, and the page loads nothing from elsewhere.
- Model files are fetched from a fixed version and used only if their checksums match.
- A folder's own settings cannot change the server, folders, search model or writer, so documents from someone else cannot redirect where text is sent.
- A model service is reached by https, or http on this computer. Redirects are not followed. The key comes from the environment, and neither it nor the question is logged.
- Text in documents can still try to steer a model. The model is given no tools, and its answer is shown as text with the passages to check.

Report a security problem privately to the repository owner.

## Where it can run

| Place | State |
| --- | --- |
| macOS | Tests run on GitHub Actions, and used by hand |
| Linux, Windows | Tests run on GitHub Actions. Starting and the page have not been tried by hand |
| GitHub Pages, Actions or Codespaces as the server | Not allowed or not possible. The code can be shared on GitHub |

## Project

| Folder | One job |
| --- | --- |
| `content/` | Demo documents |
| `private/` | Your documents, ignored by Git |
| `settings/` | Values, texts and messages |
| `src/config/` | Loads and checks settings |
| `src/reader/` | Markdown to passages and `Q:` lines |
| `src/embedder/` | Text to numbers, the only part that knows the model |
| `src/cache/` | Saved vectors |
| `src/index/` | Puts passages in order for a question |
| `src/decider/` | The only place that chooses the kind of reply |
| `src/writers/` | Words a reply from chosen passages |
| `src/limits/` | Proposes the limits from questions |
| `src/mcp/` | The tools for assistants and how to connect them |
| `src/server/` | The local page and `POST /ask` |
| `src/install/` | Fetches the model, trims the install, opens the browser |
| `src/text/` | Puts values into texts |
| `web/` | The page |
| `tools/` | Start, serve and measure |
| `tests/` | Tests, question sets and saved replies |

Which part may use which is listed in `tests/layers.test.js`. Tests also fail when a sentence appears in the code, or when a setting is missing from this file.

```sh
npm test
```

```text
ℹ tests 85
ℹ pass 85
ℹ fail 0
ℹ skipped 0
```

## Not built

- A writer for Anthropic's Claude
- Publishing for other people to use over a network

## Licences

The program is under the [MIT licence](LICENSE).

| Part | Licence |
| --- | --- |
| Model `all-MiniLM-L6-v2` | Apache 2.0 |
| `@huggingface/transformers` 4.3.2, `sharp` | Apache 2.0 |
| `@modelcontextprotocol/server` 2.6.0, and `@modelcontextprotocol/client` 2.6.0 for the tests | Apache 2.0 |
| `zod` 4.6.7 | MIT |
| `onnxruntime-node` | MIT |
| `libvips`, installed with `sharp` | LGPL 3.0 or later |
| Other installed packages | MIT, Apache 2.0, BSD 3-Clause, ISC, CC0 |
| Fonts Bricolage Grotesque and JetBrains Mono | SIL Open Font License 1.1, see [web/fonts](web/fonts/) |

Packages and the model are fetched at the first start and are not part of this repository.
