# Grounded or not

A small Node.js checker that compares an AI answer with a policy document. It labels each claim **supported** or **unsupported** and quotes the original policy sentence for every supported claim. **Unsupported** means the checker couldn’t find enough evidence.

## Run it

Run this from the project folder with Node.js 22 or newer. Dependencies, API keys, and network access are unnecessary.

```sh
node check.mjs
```

That runs the mixed example. To check your own UTF-8 text files, run `node check.mjs "policy.txt" "answer.txt"`. A completed check exits with status 0, including when some claims are unsupported. Invalid arguments, unreadable files, and answers with zero claims exit with status 1.

| Example | Command | Expected verdicts |
| --- | --- | --- |
| Fully supported | `node check.mjs examples/library-policy.txt examples/supported.txt` | 2 supported |
| Unsupported | `node check.mjs examples/library-policy.txt examples/unsupported.txt` | 2 unsupported |
| Mixed | `node check.mjs examples/library-policy.txt examples/mixed.txt` | 2 supported, 1 unsupported |

Run the tests with `node --test`.

## Walk through the mixed example

The checker reads the Lantern Library policy and treats each of the answer’s three bullets as a separate claim.

1. **“You are allowed to renew a tool loan.” → Unsupported.** The checker treats “you are allowed to” and “you may” as equivalent. The policy still has extra words, “if nobody is waiting.” Those words are part of the rule, so the unconditional claim has no match. The fully supported example keeps that condition and passes.
2. **“Reservations expire after 48 hours.” → Supported.** The policy gives the same deadline in the same words. The checker quotes “Reservations expire after 48 hours.”
3. **“You are required to return borrowed tools to the front desk.” → Supported.** The checker treats “you are required to” and “you must” as equivalent. The rest of the sentence matches, so it quotes “You must return borrowed tools to the front desk.”

## How matching works

1. Break both files into text blocks at blank lines, simple Markdown headings, and list markers. Node’s English sentence segmenter splits each block into sentences. A list item can contain several sentences.
2. Build a lookup table of policy sentences. For comparison, normalize case, spacing, curly apostrophes, and a final period or exclamation mark. Standardize three wordings: “you are allowed to” to “you may,” “you are required to” to “you must,” and “no one” to “nobody.” Skip policy sentences that end in a question mark.
3. Look up each normalized claim as a whole. An exact lookup hit supplies the original policy sentence as evidence. When several policy sentences have the same key, the checker quotes the first one.

**Where it fails.** Compound sentences receive one verdict, and a valid paraphrase can miss the lookup. Evidence spread across several sentences can also be missed. Surrounding exceptions or conflicting rules can make a matched sentence misleading.

**One improvement.** Check for an exception in the sentence following a policy match before issuing a supported verdict.

## Files

| File | Role |
| --- | --- |
| `check.mjs` | Reads the two files and prints the verdicts and evidence. |
| `checker.mjs` | Splits text into claims and looks up supporting sentences. |
| `checker.test.mjs` | Tests matching, condition preservation, original quotes, and the CLI. |
| `examples/library-policy.txt` | Original fictional policy shared by all three examples. |
| `examples/supported.txt` | Two claims supported by the policy, including a conditional renewal. |
| `examples/unsupported.txt` | Two claims for which the checker finds no supporting sentence. |
| `examples/mixed.txt` | Three claims, including the renewal claim with its condition dropped. |
| `.gitignore` | Excludes local environment files, dependencies, and private inputs named `*.local.txt`. |
| `README.md` | Commands, walkthrough, and matching limits. |
