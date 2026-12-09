import { checkAnswer, findPolicyEvidence } from "./checker.mjs";
import { scenarios } from "./examples/scenarios.mjs";

const form = document.querySelector("#checker");
const policy = document.querySelector("#policy");
const input = document.querySelector("#input");
const inputLabel = document.querySelector("#input-label");
const inputHint = document.querySelector("#input-hint");
const example = document.querySelector("#example");
const submitLabel = document.querySelector("#submit-label");
const modeButtons = document.querySelectorAll("[data-mode]");
const heading = document.querySelector("#results-heading");
const summary = document.querySelector("#summary");
const list = document.querySelector("#results");
const resultNote = document.querySelector("#result-note");

const samples = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
const drafts = { check: "", ask: "" };
let mode = "check";

const modeText = {
  check: {
    label: "AI answer",
    placeholder: "Paste an AI answer to check.",
    hint: "Use separate sentences or bullets for separate claims.",
    action: "Check claims",
    heading: "Verdicts",
    note: "Unsupported means the checker couldn’t find enough evidence.",
  },
  ask: {
    label: "Question",
    placeholder: "For example, how long do I have to return an item?",
    hint: "Ask about one rule at a time for more focused results.",
    action: "Find evidence",
    heading: "Policy evidence",
    note: "Matches are based on shared terms. Read each quote to check whether it answers your question.",
  },
};

function quoteFor(sentence) {
  const quote = document.createElement("blockquote");
  quote.textContent = `“${sentence}”`;
  return quote;
}

function show(message, items = []) {
  summary.textContent = message;
  list.replaceChildren(...items);
}

function render() {
  if (!policy.value.trim()) {
    show("Paste a policy document to get started.");
    return;
  }

  if (mode === "ask") {
    if (!input.value.trim()) {
      show("Enter a question about the policy.");
      return;
    }
    const sentences = findPolicyEvidence(policy.value, input.value);
    const items = sentences.map((sentence) => {
      const item = document.createElement("li");
      item.append(quoteFor(sentence));
      return item;
    });
    const count = items.length;
    const message = count
      ? `${count} relevant ${count === 1 ? "sentence" : "sentences"}`
      : "No relevant policy sentence found.";
    show(message, items);
    return;
  }

  const verdicts = checkAnswer(policy.value, input.value);
  if (verdicts.length === 0) {
    show("Enter an AI answer to check.");
    return;
  }
  if (verdicts.length === 1 && verdicts[0].claim.endsWith("?")) {
    drafts.ask = verdicts[0].claim;
    show("Switch to Ask a question to look for policy evidence.");
    return;
  }

  let supported = 0;
  const items = verdicts.map(({ claim, verdict, evidence }) => {
    const item = document.createElement("li");
    const line = document.createElement("div");
    line.className = "claim";
    const badge = document.createElement("span");
    badge.className = `badge ${verdict}`;
    badge.textContent = verdict === "supported" ? "Supported" : "Unsupported";
    const text = document.createElement("p");
    text.textContent = claim;
    line.append(badge, text);
    item.append(line);
    if (evidence !== null) {
      supported += 1;
      item.append(quoteFor(evidence));
    }
    return item;
  });
  show(`${supported} supported · ${verdicts.length - supported} unsupported`, items);
}

function setMode(nextMode) {
  if (nextMode === mode) return;
  drafts[mode] = input.value;
  mode = nextMode;
  const text = modeText[mode];
  input.value = drafts[mode];
  inputLabel.textContent = text.label;
  input.placeholder = text.placeholder;
  inputHint.textContent = text.hint;
  submitLabel.textContent = text.action;
  heading.textContent = text.heading;
  resultNote.textContent = text.note;
  for (const button of modeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
  render();
}

function loadSample() {
  const sample = samples.get(example.value);
  if (!sample) return;
  policy.value = sample.policy;
  drafts.check = sample.answer;
  drafts.ask = sample.question;
  input.value = drafts[mode];
  render();
}

function editInputs() {
  example.value = "custom";
  show(mode === "check" ? "Ready to check claims." : "Ready to find evidence.");
}

async function readFixture(name) {
  const response = await fetch(`/examples/${name}.txt`);
  if (!response.ok) throw new Error(`Could not load ${name}`);
  return response.text();
}

for (const { id, label } of scenarios) {
  document.querySelector("#other-samples").append(new Option(label, id));
}
for (const button of modeButtons) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}
form.addEventListener("submit", (event) => {
  event.preventDefault();
  render();
  if (policy.value.trim() && input.value.trim() && window.matchMedia("(max-width: 760px)").matches) {
    heading.scrollIntoView({ block: "start" });
  }
});
policy.addEventListener("input", editInputs);
input.addEventListener("input", editInputs);
example.addEventListener("change", loadSample);

try {
  const variants = ["mixed", "supported", "unsupported"];
  const [libraryPolicy, ...answers] = await Promise.all([
    readFixture("library-policy"),
    ...variants.map(readFixture),
  ]);
  for (const [index, variant] of variants.entries()) {
    samples.set(variant, {
      policy: libraryPolicy,
      answer: answers[index],
      question: "Can I renew a tool loan?",
    });
  }
  loadSample();
} catch {
  show("Library samples could not load. Choose another sample or paste your policy.");
}
example.disabled = false;
