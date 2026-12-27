// The page only shows the conversation. Everything it says comes from the server, and all of
// it is put on the page as text, never as HTML.
const element = (id) => document.getElementById(id);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const { texts, page, topics, models, maxQuestionCharacters } = await (await fetch("/settings")).json();

for (const [name, value] of Object.entries(page.theme)) {
  document.documentElement.style.setProperty(`--${name}`, value);
}
document.documentElement.lang = page.language;
document.title = texts.title;
element("title").textContent = texts.title;
element("mark").textContent = texts.mark;
element("headline").textContent = texts.headline;
element("headline-accent").textContent = texts.headlineAccent;
element("subtitle").textContent = texts.subtitle;
element("footer").textContent = texts.footer;
element("send").textContent = texts.ask;
element("topics").setAttribute("aria-label", texts.topics);
const question = element("question");
question.placeholder = texts.placeholder;
question.setAttribute("aria-label", texts.placeholder);
question.maxLength = maxQuestionCharacters;

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (place, name) => values[name] ?? place);

// The same page for every model: only who answers changes
const chosen = element("models");
const REMEMBERED = "model";
element("engine-text").textContent = texts.model;
function named(model) {
  if (model.ready) return model.here ? fill(texts.here, model) : model.label;
  return fill(model.needs ? texts.needsKey : texts.needsStart, { label: model.label, variable: model.needs });
}
for (const model of models) {
  const option = make("option", "", named(model));
  option.value = model.id;
  option.disabled = !model.ready;
  chosen.append(option);
}
function tellReceiver() {
  const model = models.find((item) => item.id === chosen.value && item.ready);
  element("note").textContent = model ? fill(model.here ? texts.noteHere : texts.note, model) : texts.noModel;
}
const before = localStorage.getItem(REMEMBERED);
const first = models.find((model) => model.ready && model.id === before) ?? models.find((model) => model.ready);
chosen.value = first?.id ?? "";
chosen.addEventListener("change", () => {
  localStorage.setItem(REMEMBERED, chosen.value);
  tellReceiver();
});
tellReceiver();

page.links.forEach((link, index) => {
  const anchor = make("a", "link");
  anchor.href = link.url;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  anchor.append(make("small", "", String(index + 1).padStart(2, "0")), link.label);
  element("links").append(anchor);
});

// Documents often wrap their lines by hand: those breaks are joined, lists are kept
const flow = (text) => text.replace(/(?<!\n)\n(?!\n|\s*(?:[-*+|]|\d+\.)\s)/g, " ");

function body(text) {
  const box = make("div", "body");
  text.split(/^```.*$/m).forEach((part, index) => {
    const trimmed = part.trim();
    if (trimmed) box.append(index % 2 ? make("pre", "", trimmed) : make("p", "", flow(trimmed)));
  });
  return box;
}

const source = (tag, passage) => make(tag, "source", `${passage.file}:${passage.line} ${passage.heading}`);

const asWritten = (passage) => [make("h2", "", passage.heading), body(passage.text), source("p", passage)];

// A model's answer, the words of the document that it rests on, and the whole passage to check
function answered({ text, quote, passage, by }) {
  const whole = make("details");
  whole.append(source("summary", passage), body(passage.text));
  return [body(text), make("blockquote", "", quote), whole, make("p", "by", fill(texts.answeredBy, { label: by }))];
}

function show(node) {
  element("talk").append(node);
  node.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function asked(text) {
  show(make("p", "asked", text));
}

function reply(result) {
  const card = make("article", "card");
  if (result.text) card.append(...answered(result));
  else if (result.kind === "answer") card.append(...asWritten(result.passage));
  else card.append(make("p", "", result.error ?? texts[result.kind]));
  show(card);
}

for (const topic of topics) {
  const button = make("button", "pill", topic.heading);
  button.type = "button";
  button.addEventListener("click", () => {
    asked(topic.heading);
    reply({ kind: "answer", passage: topic });
  });
  element("topics").append(button);
}

element("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = question.value.trim();
  if (!text) return;
  question.value = "";
  asked(text);
  const waiting = make("p", "waiting", texts.waiting);
  show(waiting);
  element("send").disabled = true;
  let result = { error: texts.failed };
  try {
    const response = await fetch("/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: text, model: chosen.value }),
    });
    result = await response.json();
  } catch {
    // The text for a failure is there already
  }
  waiting.remove();
  element("send").disabled = false;
  reply(result);
});

reply({ kind: "welcome" });
question.focus();
