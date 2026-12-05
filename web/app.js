// The page only shows the conversation. Everything it says comes from the server, and all of
// it is put on the page as text, never as HTML.
const element = (id) => document.getElementById(id);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const { texts, worded, page, topics, maxQuestionCharacters } = await (await fetch("/settings")).json();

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
element("note").textContent = texts.note;
element("footer").textContent = texts.footer;
element("send").textContent = texts.ask;
element("topics").setAttribute("aria-label", texts.topics);
const question = element("question");
question.placeholder = texts.placeholder;
question.setAttribute("aria-label", texts.placeholder);
question.maxLength = maxQuestionCharacters;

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

const answer = (passage) => [
  make("h2", "", passage.heading),
  body(passage.text),
  make("p", "source", `${passage.file}:${passage.line}`),
];

function show(node) {
  element("talk").append(node);
  node.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function asked(text) {
  show(make("p", "asked", text));
}

// A model's own words are shown as such, with the passages they came from to check
function wording(text, passages) {
  const sources = make("div", "choices");
  for (const passage of passages) {
    const part = make("details");
    part.append(make("summary", "source", `${passage.file}:${passage.line} ${passage.heading}`), body(passage.text));
    sources.append(part);
  }
  return [body(text), make("p", "source", worded), sources];
}

function reply({ kind, passages = [], text, error }) {
  const card = make("article", "card");
  if (text) {
    card.append(...wording(text, passages));
  } else if (kind === "answer") {
    card.append(...answer(passages[0]));
  } else if (kind === "choice") {
    const list = make("div", "choices");
    for (const passage of passages) {
      const button = make("button", "pill", passage.heading);
      button.type = "button";
      button.addEventListener("click", () => card.replaceChildren(...answer(passage)));
      list.append(button);
    }
    card.append(make("p", "", texts.choice), list);
  } else {
    card.append(make("p", "", error ?? texts[kind]));
  }
  show(card);
}

for (const topic of topics) {
  const button = make("button", "pill", topic.heading);
  button.type = "button";
  button.addEventListener("click", () => {
    asked(topic.heading);
    reply({ kind: "answer", passages: [topic] });
  });
  element("topics").append(button);
}

element("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = question.value.trim();
  if (!text) return;
  question.value = "";
  asked(text);
  try {
    const response = await fetch("/ask", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: text }),
    });
    reply(await response.json());
  } catch {
    reply({ error: texts.failed });
  }
});

reply({ kind: "welcome" });
question.focus();
