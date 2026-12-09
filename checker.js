const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });
const heading = /^[ \t]*#{1,6}(?:[ \t]|$)/u;
const listMarker = /^[ \t]*(?:[-+*•]|\d+[.)])[ \t]+/u;
const questionEnding = /\?["'’”)\]]*$/u;
const smallNumbers = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const numberValues = new Map(smallNumbers.map((word, index) => [word, index]));
for (const [index, word] of tens.entries()) numberValues.set(word, (index + 2) * 10);

const numberPhrase = `(?:${tens.join("|")})(?:[- ](?:${smallNumbers.slice(1, 10).join("|")}))?|${smallNumbers.join("|")}|\\d+(?:\\.\\d+)?`;
const durationUnit = "(?:business |calendar )?days?|minutes?|hours?|weeks?|months?|years?";
const durationNumber = new RegExp(`\\b(${numberPhrase}) (?=(?:${durationUnit})\\b)`, "gu");
const quantityLimit = new RegExp(`\\b(up to|at most|no more than|at least|no fewer than) (${numberPhrase})\\b`, "gu");
const numberCue = new RegExp(`\\b(?:${numberPhrase})\\b`, "u");
const durationCue = new RegExp(`\\b\\d+(?:\\.\\d+)? (?:${durationUnit})\\b`, "gu");
const asksForDuration = new RegExp(`\\b(?:how long|how much time|how many (?:${durationUnit}))\\b`, "u");
const questionFillers = new Set(
  "a an and are as at be by can could did do does for from get had has have how i if in is it long many may me much must my of on or our policy say should the their them there these they this to us was we were what when where which who why will with would you your".split(" "),
);
const searchForms = new Map(Object.entries({
  borrowed: "borrow", borrowing: "borrow",
  canceled: "cancel", cancelled: "cancel", cancellation: "cancel",
  expiration: "expire", expired: "expire",
  refunding: "refund", refunded: "refund",
  renewal: "renew", renewed: "renew", renewing: "renew",
  reserved: "reservation", reserving: "reservation", reserve: "reservation",
  returned: "return", returning: "return",
  submitting: "submit", submitted: "submit", submission: "submit",
}));

function* textBlocks(text) {
  let block = "";

  for (const line of text.split(/(?<=\n)/u)) {
    if (!line.trim() || heading.test(line)) {
      if (block) yield block;
      block = "";
      continue;
    }

    const marker = listMarker.exec(line);
    if (marker) {
      if (block) yield block;
      block = line.slice(marker[0].length);
      continue;
    }

    block += line;
  }

  if (block) yield block;
}

function* sentences(text) {
  for (const block of textBlocks(text)) {
    // Replace line breaks with same-length spaces so offsets still locate the original quote.
    const unwrapped = block.replace(/[\r\n]/gu, " ");
    for (const { index, segment } of sentenceSegmenter.segment(unwrapped)) {
      yield block.slice(index, index + segment.length).trim();
    }
  }
}

function numberKey(number) {
  if (!numberValues.has(number.split(/[- ]/u)[0])) return number;
  return number.split(/[- ]/u).reduce((total, part) => total + numberValues.get(part), 0);
}

function matchKey(sentence) {
  return sentence
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‘’]/gu, "'")
    .replace(/\s+/gu, " ")
    .replace(/(\*\*|__)(\S(?:.*?\S)?)\1/gu, "$2")
    .replace(/[.!]$/u, "")
    .replace(/\b(?:is|are) not (?:allowed|permitted) to\b/gu, "may not")
    .replace(/\b(?:is|are) (?:allowed|permitted) to\b/gu, "may")
    .replace(/\b(?:is|are) required to\b/gu, "must")
    .replace(/\b(?:can't|can not)\b/gu, "cannot")
    .replace(/\bcan\b/gu, "may")
    .replace(/\bno one\b/gu, "nobody")
    .replace(/\bbooking(s?)\b/gu, "reservation$1")
    .replace(/\bprior to\b/gu, "before")
    .replace(durationNumber, (_, number) => `${numberKey(number)} `)
    .replace(quantityLimit, (_, bound, number) => {
      const limit = bound === "at least" || bound === "no fewer than" ? "at least" : "up to";
      return `${limit} ${numberKey(number)}`;
    })
    .replace(/^(if|unless) ([^,;]+), ([^,;]+)$/u, (original, connector, condition, rule) => {
      // A conjunction in the rule can change what the condition applies to.
      if (/\b(?:and|or|but|if|unless|except|when)\b/u.test(rule)) return original;
      return `${rule} ${connector} ${condition}`;
    })
    .trim();
}

function* policySentences(policy) {
  for (const sentence of sentences(policy)) {
    if (!questionEnding.test(sentence)) yield sentence;
  }
}

export function checkAnswer(policy, answer) {
  const evidenceByKey = new Map();

  for (const sentence of policySentences(policy)) {
    const key = matchKey(sentence);
    if (key && !evidenceByKey.has(key)) evidenceByKey.set(key, sentence);
  }

  return Array.from(sentences(answer), (claim) => {
    const evidence = evidenceByKey.get(matchKey(claim)) ?? null;
    return { claim, verdict: evidence ? "supported" : "unsupported", evidence };
  });
}

function searchTerms(key) {
  const words = key.match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = new Set();
  for (const word of words) {
    if (questionFillers.has(word)) continue;
    const singular = word.replace(/(?<=.{3}[^su])s$/u, "");
    terms.add(searchForms.get(singular) ?? singular);
  }
  return terms;
}

export function findPolicyEvidence(policy, question) {
  const questionKey = matchKey(question);
  const query = Array.from(searchTerms(questionKey));
  if (query.length === 0) return [];

  const minimumMatches = Math.ceil(query.length * 2 / 3);
  const durationQuestion = asksForDuration.test(questionKey);
  const quantityQuestion = /\bhow (?:many|much)\b/u.test(questionKey);
  const results = [];
  for (const sentence of new Set(policySentences(policy))) {
    const key = matchKey(sentence);
    const terms = searchTerms(key);
    const matches = query.filter((term) => terms.has(term)).length;
    if (matches < minimumMatches) continue;

    // Break topical ties with the kind of measurement the question asks for.
    const measurement = durationQuestion
      ? key.replace(durationCue, "") !== key
      : quantityQuestion && numberCue.test(key.replace(durationCue, ""));
    results.push({ sentence, matches, measurement: Number(measurement) });
  }

  return results
    .sort((left, right) => right.matches - left.matches || right.measurement - left.measurement)
    .slice(0, 3)
    .map(({ sentence }) => sentence);
}
