# Changelog

Times are CET.

## 0.2.1, 2026-12-27

### 22:39 Answers in the language of the question

- Every model is now told to answer in the language of the question and to leave the quote as it is
- Claude Haiku 5.5 followed this in Finnish and answered ten test questions right. Before, three of its answers to Finnish questions were in English
- The English demo questions went as before: 29 and 30 of 32 from the right place, and none of 25 without an answer was answered
- The README tells which model suits which task, with measurements in English and Finnish. Of three local models `gemma4:12b` was the best: 27 of 32 in English and 23 of 25 in Finnish. `qwen3.5:9b` refused too much, and `qwen3.5:4b` words Finnish wrongly at times
- The README starts Ollama so that it does not save handled documents on the disk, and warns that the Ollama app does not use these values

## 0.2.0, 2026-12-27

### 14:46 Version 0.2.0

- The README tells how each model gets your knowledge base: docsidekick reads the files and gives their text with every question, the same way for all
- To update from 0.1, run `git pull` and `npm start`, then choose a model

### 14:43 Choose who reads your documents

- A menu on the page chooses the model, without a restart. The page says where the texts go and which model answered
- Ready to use: models on your own computer through Ollama, Claude Code, the Claude API, OpenAI, Gemini and Grok. Any other service with an interface like OpenAI's, such as a private one, is added in `settings/local.json`
- A model on this computer comes first when one is ready. Ollama's cloud models are not marked as this computer
- Keys can be kept in `.env`, which Git ignores
- `npm run measure` can measure any of the models
- Tried with a real local model: Qwen 3.5 4B in Ollama 0.40.26 answered one demo question with the right source and refused one that the demo does not cover. OpenAI, Gemini, Grok and the Claude API have not been tried for real
- The README is rewritten: what the benefit is, how to start with any model, how to change model X to Y and what to do when a model does not work

### 13:57 A new engine, and almost nothing to install

- A language model answers now, by default Claude Haiku 5.5 through Claude Code. An answer is shown only when its quote is found in the documents, with the file and the line
- 30 to 31 of 32 questions in other words were answered from the right place in three runs, against 14 of 32 before. None of 25 questions without an answer was answered, against 3 of 17
- Under 1 MB instead of 183 MB: no packages and no model to download
- **The documents and questions are now sent to the model you use.** Before, they stayed on the computer
- Removed the own search model, its engine and saved vectors, the limits of answering, the choices, the MCP server and all libraries. Claude Code can read a folder of documents by itself
- Settings of 0.1 for `writer` and `decider` no longer work: see the README

## 0.1.1, 2026-12-27

### 13:16 Version 0.1.1

- Gathers the changes of this day: version 2 of the MCP library, newer libraries, `hono` gone and tests that Finder does not disturb
- To update, run `git pull` and `npm start`, which installs the new libraries. Restart a connected assistant

### 13:13 Checked in Claude Code

- Claude Code 2.1.337 on macOS connected to the server with version 2 of the MCP library, searched the demo and answered one question with the right source. The README says so

### 13:09 Version 2 of the MCP library

- Replaced `@modelcontextprotocol/sdk` 1.32.3 with `@modelcontextprotocol/server` 2.6.0, and `@modelcontextprotocol/client` 2.6.0 for the tests. Version 1 gets only fixes now
- `hono`, `express` and other web server packages that docsidekick never used are no longer installed: 84 packages in the lock file instead of 161
- The installed libraries take 160 MB instead of 155 MB
- The three tools work as before, also with a client of version 1

### 13:01 Newest compatible libraries

- Updated `@modelcontextprotocol/sdk` from 1.32.2 to 1.32.3, and ten packages that come with the libraries to their newest compatible versions
- `hono` stays in version 4, because version 1 of the MCP library does not accept version 5

### 13:00 Library update

- Updated `hono`, which comes with the MCP library, from 4.13.23 to 4.13.28. It had a known fault of low severity in a part that docsidekick does not use

### 12:56 Tests on macOS

- Two tests no longer fail when Finder has left a `.DS_Store` file in `src`. The program itself is unchanged

## 0.1.0, 2026-12-05

### 22:28 Published

- First public version on GitHub
- The comparison of replies allows for another kind of processor: checks pass on Linux, macOS and Windows

### 22:23 Prepared for GitHub

- README explains why and when to use docsidekick, with a screenshot
- Added `npm run fetch`, and checks on Linux, macOS and Windows with GitHub Actions

### 22:16 Fixes after a code review

- `npm start` installs again when the project asks for a library or version that is not installed
- A letter split between two parts of a request is no longer spoiled
- A model's "no answer" is understood also with a full stop, quotes or a reason
- A passage too long for the model is told about at start, and the README states the real limit
- A stalled model download ends after a time limit
- Failing to save vectors no longer stops the program
- Files in `private` that cannot be read are told about instead of silently showing the demo

### 22:03 Assistant connection

- Added a server for assistants over MCP with three tools that only read: `search_documents`, `list_documents` and `read_passage`
- Added `node tools/connect.js`, which prints how to connect an assistant and changes nothing
- Added `tools/documents.js`, shared by the tools
- Added the libraries `@modelcontextprotocol/sdk` 1.32.2 and `zod` 4.6.7
- Corrected demo documents that said the connection did not exist

### 22:01 First commit (`cf8b0ad`)

- Fixed `.gitignore`, which would have left `src/cache` out of the commit

### 21:56 Limits from your own questions

- Added `npm run limits`, which proposes the limits of answering and changes nothing

### 21:49 A model can word the answers

- Added a writer for services and local runners with an OpenAI compatible interface
- Added `settings/local.json` for settings of one computer, ignored by Git
- The passages are quoted when the model cannot be asked, and the page says when text is sent away
- Tested against a stand-in service only

### 21:42 Documentation

- Added the README with measured capacity, load and quality, the licence and this changelog
- Added a test that fails when a setting, part or script is missing from the README

### 21:33 Start files

- Added `start.command`, `start.sh` and `start.bat`, and the browser opens by itself
- Windows and Linux have not been tested

### 21:22 One step install

- Added `npm start`: installs, removes what the computer does not need, fetches the model from a fixed version and checks it

### 21:16 Saved vectors

- Vectors of document texts are saved and made again only for new or changed texts

### 21:12 Texts and values out of the code

- Moved messages, paths and colours to the settings files
- Added a test that fails when a sentence or a colour appears in the code

### 20:40 Measuring and truthful demo documents

- Added `node tools/measure.js`
- Rewrote demo documents that described things that did not exist

### 20:35 Page

- Added the local server with limits on requests, and the page with the look of psandis.github.io

### 20:31 Search and decision

- Added the model, the index and the one place that decides between an answer, choices and "I do not know"
- The program gave the same reply as the experiment to all 49 saved questions

### 20:26 Settings and reading

- Added checked settings files and the reading of Markdown with `Q:` lines

### 17:08 to 18:32 Experiments

- Word vectors of about 1.7 MB: 2 of 32 questions answered directly. Rejected
- The small model `all-MiniLM-L6-v2`: chosen
- Other models, full precision and a reranker were no better
- Scoring a passage by its two closest texts raised direct answers from 6 to 14 of 32

### 16:13 New start

- Started again from an empty folder after the first version was deleted

### 01:54 to 15:19 First version (deleted)

- A word search with a command line, a chat, a web page and an MCP server. It did not understand questions in other words
- Nothing of it was published
