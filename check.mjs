import { readFileSync } from "node:fs";
import { checkAnswer } from "./checker.mjs";

const usage = "Usage: node check.mjs [<policy.txt> <answer.txt>]";
const exampleFiles = [
  new URL("./examples/library-policy.txt", import.meta.url),
  new URL("./examples/mixed.txt", import.meta.url),
];

function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    console.log("With no arguments, run the included mixed example.");
    return 0;
  }

  if (args.length !== 0 && args.length !== 2) {
    console.error(usage);
    return 1;
  }

  const [policyPath, answerPath] = args.length === 0 ? exampleFiles : args;
  let policy;
  let answer;
  try {
    policy = readFileSync(policyPath, "utf8");
    answer = readFileSync(answerPath, "utf8");
  } catch (error) {
    console.error(`Could not read an input file. ${error.message}`);
    return 1;
  }

  const results = checkAnswer(policy, answer);
  if (results.length === 0) {
    console.error("The answer did not contain any claims to check.");
    return 1;
  }

  let supported = 0;
  for (const [index, { claim, verdict, evidence }] of results.entries()) {
    console.log(`${index + 1}. ${verdict.toUpperCase()} | ${claim.replace(/\s+/gu, " ")}`);
    if (evidence !== null) {
      supported += 1;
      console.log(`   Policy: ${JSON.stringify(evidence)}`);
    }
  }

  console.log(`\n${supported} supported, ${results.length - supported} unsupported.`);
  console.log("Unsupported means the checker couldn’t find enough evidence.");
  return 0;
}

process.exitCode = main(process.argv.slice(2));
