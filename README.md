# docsidekick

[![CI](https://img.shields.io/github/actions/workflow/status/psandis/docsidekick/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/psandis/docsidekick/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

Ask questions about your own documents, with any language model, also one that runs only on your own computer. Every answer comes with a quote that the program has found in your documents. No match, no answer.

![docsidekick answering from its own documents](assets/screenshot.png)

## Why use docsidekick

Handbooks, contracts, meeting notes and instructions hold the answers, but finding them takes time. A chat service can answer from them, but then your files go to that service, and you have to trust that the answer is not made up. docsidekick helps with both:

| Benefit | How |
| --- | --- |
| **Your documents can stay with you** | Use a model on your own computer and nothing leaves it. Or use your organisation's private service |
| **You can check every answer** | You see the quote, the file and the line. If the quote is not in your documents, the answer is not shown |
| **It says when it does not know** | A question your documents do not cover gets "I do not know" |
| **You are not tied to one model** | Pick another in a menu. Your documents, the page and the checks stay the same |
| **You decide the important answers** | Fix the answer to a question with a `Q:` line, without any model |
| **It is small and free** | Under 1 MB, no packages to install, MIT licence. A cloud model may cost money |

**When you do not need it:** if your files may go to a chat service and you do not need checked quotes, use that service directly. docsidekick reads text files only, answers one question at a time and does not remember earlier ones.

## Start

**1. Install [Node.js](https://nodejs.org)** 22.12 or newer.

**2. Choose a model.** You need one, and you can change it at any time:

| You want | Use | Do this |
| --- | --- | --- |
| Nothing to leave your computer | A local model, free | [On your own computer](#on-your-own-computer) |
| The quickest start | [Claude Code](https://claude.com/claude-code), if you have it | Sign in to it. Nothing else |
| A cloud service you pay for | OpenAI, Gemini, Grok or Claude API | [With a key](#with-a-key) |
| Your organisation's own service | A private service | [Your own private service](#your-own-private-service-or-any-other) |

**3. Start docsidekick:**

```sh
git clone https://github.com/psandis/docsidekick.git
cd docsidekick
npm start
```

The page opens at `http://localhost:4180` with a demo that answers questions about docsidekick itself. Without a terminal: double click `start.command` on macOS or `start.bat` on Windows, or run `sh start.sh` on Linux. The Windows and Linux files have not been tried by hand.

## Use your own documents

1. Put `.md`, `.markdown` or `.txt` files in a folder called `private` inside the project. Git ignores it.
2. Start docsidekick again. Folders inside `private` are read too. Your documents now replace the demo. Do this also after you change them.
3. Ask. Whichever model you pick, it gets your documents with every question and is told to answer from them only. docsidekick then checks that its quote is really in them.

**All of the documents and each question are sent to the model you use.** The page says who gets them. If they must not leave your computer, choose a model marked "this computer" **before you ask anything**.

All documents together may have 300,000 characters. Hidden files and links are not read.

### How a model gets your knowledge base

The `private` folder is your knowledge base. No model opens it: docsidekick reads the files and gives their text to the model you picked, in the same way for every model. There is nothing to set up, train or upload for each one.

```text
private/*.md, *.txt  ->  docsidekick  ->  the model you picked  ->  answer and quote
                              ^                                           |
                              +------- is the quote in the files? <-------+
```

| Model | How it gets the text of your documents | Where the text goes |
| --- | --- | --- |
| Ollama | With each question, to `localhost` | Stays on this computer |
| Your own private service | With each question, to its address | Your organisation's service |
| Claude Code | With each question, through its command. It gets no tools, so it cannot open your files | Anthropic |
| Claude API, OpenAI, Gemini, Grok | With each question, over https | That service |

Every model also gets the same instructions: answer from these documents only, use the language of the question, copy a quote exactly, and give no answer when the documents have none. They are in `answer.instructions` in `settings/defaults.json`.

### Fixed answers

A line that starts with `Q:` lists a question. It always gets the text under that heading, at once and without asking the model:

```markdown
## Opening hours

Q: When are you open?

We are open on weekdays from 9 to 17.
```

## Choose the model

Open the menu **Answers from** above the question. Models that are ready can be picked, and the change works at once, without a restart. The others say what they need. The browser remembers your choice.

| Where the texts go | Model in the menu | What makes it ready |
| --- | --- | --- |
| **Nowhere: this computer** | Ollama, each model you have installed | Ollama is running. See below |
| **Your organisation** | Your own private service | Its address in `settings/local.json`. See below |
| Anthropic | Claude Code | Claude Code is installed and signed in |
| Anthropic | Claude API | `ANTHROPIC_API_KEY` |
| OpenAI | OpenAI | `OPENAI_API_KEY` |
| Google | Gemini | `GEMINI_API_KEY` |
| xAI | Grok | `XAI_API_KEY` |

If you have not chosen, a model on this computer comes first when one is ready.

### Which model for what

| Your task | Use |
| --- | --- |
| The best answers, and the documents may go to Anthropic | Claude Haiku 5.5 |
| Documents must stay on your computer, 18 GB of memory or more | `gemma4:12b` in Ollama, best of the local models measured, also in Finnish |
| Documents must stay on your computer, less memory, in English | `qwen3.5:4b` in Ollama. Check the quote each time |
| The same answer every time, such as opening hours | No model: a `Q:` line |
| OpenAI, Gemini, Grok or a private service | Not measured. Run `npm run measure -- openai`, or another name, first |

| Measured | Claude Haiku 5.5 | `gemma4:12b` | `qwen3.5:9b` | `qwen3.5:4b` |
| --- | --- | --- | --- | --- |
| English: answered from the right place | 29 to 31 of 32 | 27 of 32 | 18 of 32 | 23 of 32 |
| English: answered a question that the documents do not cover | 0 of 25 | 5 of 25 | 0 of 25 | 3 of 25 |
| Finnish: right answer | 25 of 25 | 23 of 25 | 19 of 25 | 15 of 25 |
| Finnish: answered a question that the documents do not cover | 0 of 12 | 1 of 12 | 0 of 12 | 3 of 12 |
| Usual time for an answer in Finnish | 3 s | 3 s | 2 s | 1 s |
| Download | None | 7.7 GB | 6.6 GB | 4.0 GB |

The local models were run once on a Mac with an M3 Pro and 18 GB of memory. The first answer takes up to 16 seconds. `gemma4:12b` used 8 to 10 GB of memory, which is tight beside a browser and an editor. Four of its six answers to questions the documents do not cover only said so in other words, and one was about the wrong subject. The Finnish questions are a separate small test, checked by reading the answers, and not part of `npm run measure`.

### On your own computer

1. Install the newest [Ollama](https://ollama.com). Close its app if it opened: the next step starts it in another way.
2. Start it in a terminal and leave that open. It has started when a line says `Listening on 127.0.0.1:11434`.

   macOS and Linux:
   ```sh
   OLLAMA_CONTEXT_LENGTH=64000 OLLAMA_NO_CLOUD=1 OLLAMA_KV_CACHE_DISK_SIZE=0 ollama serve
   ```
   Windows PowerShell:
   ```powershell
   $env:OLLAMA_CONTEXT_LENGTH=64000; $env:OLLAMA_NO_CLOUD=1; $env:OLLAMA_KV_CACHE_DISK_SIZE=0; ollama serve
   ```
3. Fetch a model in another terminal, once:
   ```sh
   ollama pull gemma4:12b
   ```
4. Start docsidekick, or reload its page, and pick the model marked "this computer".

**What the three values do.** `OLLAMA_CONTEXT_LENGTH` is the room for your documents. Without it the room can be too small, and part of them is left out without a warning. 64000 has room for about 200,000 characters of English. For more text use a larger number, which needs more memory. `OLLAMA_NO_CLOUD` turns off Ollama's own cloud models, whose names end in `cloud`. docsidekick never marks those as "this computer". `OLLAMA_KV_CACHE_DISK_SIZE=0` keeps Ollama from saving the text it has handled, your documents included, in its own form on the disk. Without it, on a Mac, that is kept for a day after its last use and may take up to a tenth of the disk.

**Which model?** `gemma4:12b` is the best of the three measured here. With less than 18 GB of memory try `qwen3.5:4b`, which is clearly weaker and words Finnish wrongly at times: a key "in a red box under the porch" became "under the sink". See [Which model for what](#which-model-for-what). Trust the quote, not the answer.

**Always start Ollama with the line above first.** On a Mac, commands such as `ollama pull` and `ollama list` open the Ollama app when nothing is running, and the app does not use these values. If the line above says `address already in use`, the app is running: quit it from the menu bar and try again.

Any other model of Ollama appears in the menu once you have fetched it.

### With a key

1. Get a key from the service: [OpenAI](https://platform.openai.com), [Gemini](https://aistudio.google.com), [Grok](https://console.x.ai) or [Claude](https://platform.claude.com).
2. Create a file called `.env` in the docsidekick folder, with the line of your service. Git ignores the file.
   ```sh
   OPENAI_API_KEY=your-key
   GEMINI_API_KEY=your-key
   XAI_API_KEY=your-key
   ANTHROPIC_API_KEY=your-key
   ```
3. Start docsidekick again and pick the service in the menu.

### Your own private service, or any other

Any service with an interface like OpenAI's (`/chat/completions`) can be added. Create `settings/local.json`, which Git ignores, and start again:

```json
{
  "models": {
    "company": {
      "title": "Company AI",
      "url": "https://ai.example.com/v1",
      "name": "the name of the model",
      "keyVariable": "COMPANY_AI_KEY"
    }
  }
}
```

Leave out `keyVariable` if no key is needed; the service must then answer at `/models`. The address must be https, or http on this computer. docsidekick can only tell the address: who runs the service and what it keeps is for you to know.

### Change model X to Y

| You want | Do this |
| --- | --- |
| Another model in the menu | Pick it |
| Another service | Add its key to `.env`, start again and pick it |
| Another model of a service, for example of OpenAI | `{ "models": { "openai": { "name": "the new name" } } }` in `settings/local.json` |
| Another model on your computer | `ollama pull` and its name, then reload the page |
| A certain model first | `{ "model": { "start": "openai" } }` in `settings/local.json`. `npm start` lists the names |

`settings/local.json` is one JSON file: put all your changes inside the same outer `{ }`, and start again after a change.

**What has been tried:** Claude Code and Ollama with real models. OpenAI, Gemini, Grok, the Claude API and private services are tested against stand-ins only, and the addresses of the ready ones were checked on 2026-12-27.

### If a model does not work

| You see | Do this |
| --- | --- |
| "not running, or has no models" | Start Ollama, fetch a model and reload the page |
| "needs" and a name such as `OPENAI_API_KEY` | Add that line to `.env` and start again |
| It fails when you ask | See the terminal. 401 means a wrong key, 404 a wrong model name or address, 429 too many questions or no credit |
| A local model misses things that are in the documents | Give it more room with `OLLAMA_CONTEXT_LENGTH`, or try a larger model |

## How good is it

Measured on 2026-12-27 on the demo documents, in English, with Claude Haiku 5.5 through Claude Code. Local models are in [Which model for what](#which-model-for-what). Repeat it with `npm run measure`, or `npm run measure -- openai` for another model. It asks the model once for each question. Measure another model before you rely on it.

| | 0.1, own search model | Claude Haiku 5.5 |
| --- | --- | --- |
| Answered from the right place | 14 of 32 | 29 to 31 of 32, five runs |
| Answered a question that the documents do not cover | 3 of 17 | 0 of 25, every run |
| Installed size | 183 MB | under 1 MB |

Versions 0.1 and 0.2 have different demo documents, so some of the questions differ too. The documents are short, and the instructions to the model were adjusted once after seeing these questions, so real use may be weaker. An answer from Haiku took about 3 seconds.

**What the check does not do:** it proves that the quote is in the documents, not that the answer explains it correctly. Read the quote.

## Settings

Values are in `settings/defaults.json`, the texts of the page in `settings/texts.json` and those of the terminal in `settings/messages.json`. Do not edit them: `settings/local.json` changes the groups `model`, `models`, `server` and `start`, and a `settings.json` beside your documents changes `texts` and `page`.

| Setting | Meaning |
| --- | --- |
| `answer.maxCharacters` | Most text that is given to the model |
| `answer.shortestQuote` | Shorter quotes prove nothing |
| `answer.instructions` | What the model is told |
| `model.start` | The model that comes first |
| `model.timeoutSeconds` | How long to wait for an answer |
| `model.findSeconds` | How long to look whether a model is ready |
| `model.prompt` | How the documents and the question are put together |
| `model.cloudNames` | Endings of names that are not run on this computer |
| `model.claudeCode` | The command, its arguments and how it is looked for |
| `model.anthropic` | Version of the Claude API and the longest answer |
| `models.ollama` | Models on this computer |
| `models.claudeCode` | Claude Code |
| `models.claude` | The Claude API |
| `models.openai` | OpenAI |
| `models.gemini` | Gemini |
| `models.grok` | Grok |

Each of `models` may have `title`, `way` (`compatible`, `claudeCode` or `anthropic`), `url`, `name`, `keyVariable`, `receiver` (who the page says gets the texts) and `request` (further fields of a request).

| Setting | Meaning |
| --- | --- |
| `server.host` | Who can reach the page: this computer |
| `server.port` | Port of the page |
| `server.allowedHosts` | Names a request may be addressed to |
| `server.maxQuestionCharacters` | Longest question |
| `server.maxBodyBytes` | Largest request |
| `server.requestsPerMinute` | Questions a minute |
| `page.language` | Language of the page |
| `page.links` | Links in the header, https only |
| `page.theme` | Colours |
| `documents.extensions` | Files read |
| `documents.ignoredNames` | Folders and files skipped |
| `documents.questionPrefix` | Starts a listed question |
| `documents.ownSettings` | Name of a folder's own settings |
| `documents.maxFileBytes` | Larger files are left out |
| `documents.maxFiles` | Files read at most |
| `folders.demo` | Demo documents |
| `folders.own` | Your documents |
| `folders.web` | The page |
| `start.openBrowser` | Whether `npm start` opens a browser |
| `start.browser` | The command that opens it |
| `start.address` | The address opened |
| `measure.questions` | Folder of the question sets |
| `measure.development` | Questions in other words |
| `measure.traps` | Questions the demo does not answer |
| `measure.atOnce` | Questions asked at the same time |

## Safety

- The page listens on this computer only and has no sign in. **Do not open it to a network.**
- The model is given no tools. Text in the documents can still try to steer its words.
- A folder of documents cannot change where texts are sent. A question goes only to the model you picked, never to another in its place.
- Keys stay in `.env` or the environment, and never reach the page.
- Questions are not saved or logged by docsidekick. The model service has its own rules.

## Project

| Folder | One job |
| --- | --- |
| `src/reader/` | Reads documents and their `Q:` lines |
| `src/model/` | Finds the models that are ready and asks them |
| `src/answer/` | Asks the model and checks the quote |
| `src/server/` | The page and `POST /ask` |
| `src/config/` | Loads and checks the settings |
| `src/text/` | Puts values into texts |

`npm test` runs the tests. They ask no real model.

## Licence

[MIT](LICENSE). The fonts Bricolage Grotesque and JetBrains Mono are under the SIL Open Font License 1.1, see [web/fonts](web/fonts/).
