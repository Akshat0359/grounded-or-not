const sentenceSegmenter = new Intl.Segmenter("en", { granularity: "sentence" });
const heading = /^[ \t]*#{1,6}(?:[ \t]|$)/u;
const listMarker = /^[ \t]*(?:[-+*]|\d+[.)])[ \t]+/u;
const questionEnding = /\?["'’”)\]]*$/u;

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

function matchKey(sentence) {
  return sentence
    .normalize("NFC")
    .toLowerCase()
    .replace(/[‘’]/gu, "'")
    .replace(/\s+/gu, " ")
    .replace(/[.!]$/u, "")
    .replace(/^you are allowed to /u, "you may ")
    .replace(/^you are required to /u, "you must ")
    .replace(/\bno one\b/gu, "nobody");
}

export function checkAnswer(policy, answer) {
  const evidenceByKey = new Map();

  for (const sentence of sentences(policy)) {
    if (questionEnding.test(sentence)) continue;
    const key = matchKey(sentence);
    if (key && !evidenceByKey.has(key)) evidenceByKey.set(key, sentence);
  }

  return Array.from(sentences(answer), (claim) => {
    const evidence = evidenceByKey.get(matchKey(claim)) ?? null;
    return { claim, verdict: evidence ? "supported" : "unsupported", evidence };
  });
}
