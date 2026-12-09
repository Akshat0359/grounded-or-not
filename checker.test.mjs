import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { checkAnswer, findPolicyEvidence } from "./checker.mjs";
import { scenarios } from "./examples/scenarios.mjs";

test("matches a sentence with normalized case and known wording", () => {
  const policy = "You may renew a tool loan if nobody is waiting.";
  const claim = "YOU ARE ALLOWED TO RENEW A TOOL LOAN IF NO ONE IS WAITING";

  assert.deepEqual(checkAnswer(policy, claim), [
    { claim, verdict: "supported", evidence: policy },
  ]);
});

test("dropping a condition changes a supported claim to unsupported", () => {
  const conditional = "You can renew if nobody is waiting.";
  const unconditional = "You can renew.";

  assert.deepEqual(checkAnswer(conditional, `${conditional} ${unconditional}`), [
    { claim: conditional, verdict: "supported", evidence: conditional },
    { claim: unconditional, verdict: "unsupported", evidence: null },
  ]);
});

test("a matched claim keeps its condition when it contains more than one clause", () => {
  const policy = "If nobody is waiting, you may renew and you may keep the same pickup slot.";
  const dropped = "You may keep the same pickup slot.";

  assert.deepEqual(checkAnswer(policy, `${policy} ${dropped}`), [
    { claim: policy, verdict: "supported", evidence: policy },
    { claim: dropped, verdict: "unsupported", evidence: null },
  ]);
});

test("changed numbers and negations have no evidence", () => {
  const policy = "Reservations expire after 48 hours. You must show a library card.";
  const answer = "Reservations expire after 24 hours. You must not show a library card.";

  assert.deepEqual(checkAnswer(policy, answer), [
    { claim: "Reservations expire after 24 hours.", verdict: "unsupported", evidence: null },
    { claim: "You must not show a library card.", verdict: "unsupported", evidence: null },
  ]);
});

test("reads list items, skips headings, and quotes original line breaks", () => {
  const quote = "You may reserve a kit if you\r\n   have a library card.";
  const policy = `# Terms\r\n\r\n1. ${quote}\r\n2. You must collect it by Friday.\r\n`;
  const answer = "# Summary\n\n- You are allowed to reserve a kit if you have a library card.\n- You are required to collect it by Friday.";

  assert.deepEqual(checkAnswer(policy, answer), [
    {
      claim: "You are allowed to reserve a kit if you have a library card.",
      verdict: "supported",
      evidence: quote,
    },
    {
      claim: "You are required to collect it by Friday.",
      verdict: "supported",
      evidence: "You must collect it by Friday.",
    },
  ]);
});

test("splits multiple sentences within one list item", () => {
  const first = "The desk opens at noon.";
  const second = "You may renew a tool loan.";

  assert.deepEqual(checkAnswer(first, `- ${first} ${second}`), [
    { claim: first, verdict: "supported", evidence: first },
    { claim: second, verdict: "unsupported", evidence: null },
  ]);
});

test("a policy question does not supply evidence", () => {
  const question = "You may renew?";
  const answer = "You may renew.";

  assert.deepEqual(checkAnswer(question, `${question} ${answer}`), [
    { claim: question, verdict: "unsupported", evidence: null },
    { claim: answer, verdict: "unsupported", evidence: null },
  ]);
});

test("empty inputs produce sensible results", () => {
  assert.deepEqual(checkAnswer("You may renew.", " \n# Summary\n\n "), []);
  assert.deepEqual(checkAnswer("", "You may renew."), [
    { claim: "You may renew.", verdict: "unsupported", evidence: null },
  ]);
});

const expectedScenarios = {
  returns: {
    verdicts: ["supported", "unsupported", "supported", "unsupported"],
    quote: "You may return unused items within thirty days of delivery.",
  },
  expenses: {
    verdicts: ["supported", "unsupported", "unsupported"],
    quote: "Managers may approve reimbursements under $200.",
  },
  access: {
    verdicts: ["supported", "unsupported", "supported"],
    quote: "If a staff member is present, guests are permitted to enter the studio.",
  },
};

for (const { id, label, policy, answer, question } of scenarios) {
  test(`${label} checks paraphrases and preserves qualifiers`, () => {
    const expected = expectedScenarios[id];
    assert.deepEqual(checkAnswer(policy, answer).map(({ verdict }) => verdict), expected.verdicts);
    assert.equal(findPolicyEvidence(policy, question)[0], expected.quote);
  });
}

test("formatting and equivalent inclusive limits still quote the original policy", () => {
  const policy = "Members may borrow **at most two** kits.";
  const claim = "Members are allowed to borrow up to 2 kits!";
  assert.deepEqual(checkAnswer(policy, claim), [
    { claim, verdict: "supported", evidence: policy },
  ]);
});

test("different actors, quantities, time units, and obligations stay distinct", () => {
  const policy = "Only employees must return 2 kits within 3 business days.";
  const answer = [
    "Only members must return 2 kits within 3 business days.",
    "Only employees must return 3 kits within 3 business days.",
    "Only employees must return 2 kits within 3 calendar days.",
    "Only employees should return 2 kits within 3 business days.",
  ].join(" ");
  assert.deepEqual(checkAnswer(policy, answer).map(({ verdict }) => verdict), [
    "unsupported", "unsupported", "unsupported", "unsupported",
  ]);
});

test("question search with no relevant text returns no evidence", () => {
  const policy = "Can I borrow a telescope? You may borrow a tool for seven days.";
  assert.deepEqual(findPolicyEvidence(policy, "Can I borrow a telescope?"), []);
  assert.deepEqual(findPolicyEvidence(policy, "What does the policy say?"), []);
});

test("a quantity question ranks a matching limit above a general permission", () => {
  const limit = "Riders may rent at most two bicycles.";
  const policy = `Riders may rent bicycles if helmets are available. ${limit}`;
  assert.equal(findPolicyEvidence(policy, "How many bicycles may riders rent?")[0], limit);
});

const cliPath = fileURLToPath(new URL("./check.mjs", import.meta.url));
const examplePolicyPath = fileURLToPath(new URL("./examples/library-policy.txt", import.meta.url));

const cliExamples = [
  ["supported", ["SUPPORTED", "SUPPORTED"], [
    "You may renew a tool loan if nobody is waiting.",
    "You may borrow up to two tools at a time.",
  ]],
  ["unsupported", ["UNSUPPORTED", "UNSUPPORTED"], []],
  ["mixed", ["UNSUPPORTED", "SUPPORTED", "SUPPORTED"], [
    "Reservations expire after 48 hours.",
    "You must return borrowed tools to the front desk.",
  ]],
];

for (const [name, expectedVerdicts, expectedQuotes] of cliExamples) {
  test(`the CLI reports each verdict and quote for the ${name} example files`, () => {
    const answerPath = fileURLToPath(new URL(`./examples/${name}.txt`, import.meta.url));
    const result = spawnSync(process.execPath, [cliPath, examplePolicyPath, answerPath], {
      encoding: "utf8",
    });

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    const verdicts = Array.from(result.stdout.matchAll(/^\d+\. (SUPPORTED|UNSUPPORTED) \|/gmu), ([, verdict]) => verdict);
    const quotes = Array.from(result.stdout.matchAll(/^   Policy: (.+)$/gmu), ([, quote]) => JSON.parse(quote));
    assert.deepEqual(verdicts, expectedVerdicts);
    assert.deepEqual(quotes, expectedQuotes);
  });
}

test("the default CLI run prints mixed verdicts and original policy quotes", () => {
  const result = spawnSync(process.execPath, [cliPath], { encoding: "utf8" });

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  assert.match(result.stdout, /1\. UNSUPPORTED \| You are allowed to renew a tool loan\./u);
  assert.match(result.stdout, /Policy: "You must return borrowed tools to the front desk\."/u);
  assert.match(result.stdout, /2 supported, 1 unsupported\./u);
  assert.match(result.stdout, /the checker couldn’t find enough evidence/u);
});

test("the CLI rejects a missing argument or an unreadable file", () => {
  const badArgs = spawnSync(process.execPath, [cliPath, "policy.txt"], { encoding: "utf8" });
  const readFailure = spawnSync(process.execPath, [cliPath, "", ""], { encoding: "utf8" });

  assert.equal(badArgs.status, 1);
  assert.match(badArgs.stderr, /Usage: node check\.mjs/u);
  assert.equal(readFailure.status, 1);
  assert.match(readFailure.stderr, /Could not read an input file/u);
});
