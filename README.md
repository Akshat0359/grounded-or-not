# Grounded or not

[Open the live checker](https://akshat0359.github.io/grounded-or-not/)

A small Node.js checker that compares an AI answer with a policy document. It labels each claim **supported** or **unsupported** and quotes the original policy sentence for every supported claim. **Unsupported** means the checker couldn’t find enough evidence.

## Run it

Run this from the project folder with Node.js 22 or newer. Dependencies, API keys, and network access are unnecessary.

```sh
node check.mjs
```

That runs the mixed example. To check your own UTF-8 text files, run `node check.mjs "policy.txt" "answer.txt"`. A completed check exits with status 0, including when some claims are unsupported. Invalid arguments, unreadable files, and answers with zero claims exit with status 1.

For the browser version, run `node serve.mjs` and open the local address it prints. Use **Check answer** to verify claims, or **Ask a question** to find relevant policy sentences. Paste your own policy or choose a sample. The browser evaluates both modes locally.

| Example | Command | Expected verdicts |
| --- | --- | --- |
| Fully supported | `node check.mjs examples/library-policy.txt examples/supported.txt` | 2 supported |
| Unsupported | `node check.mjs examples/library-policy.txt examples/unsupported.txt` | 2 unsupported |
| Mixed | `node check.mjs examples/library-policy.txt examples/mixed.txt` | 2 supported, 1 unsupported |

Run the tests with `node --test`.

The browser also includes retail returns, travel expenses, and studio access. These examples exercise a return window, an approval limit, and a condition that applies to guests.

## Walk through the mixed example

The checker reads the Lantern Library policy and treats each of the answer’s three bullets as a separate claim.

1. **“You are allowed to renew a tool loan.” → Unsupported.** The checker treats “you are allowed to” and “you may” as equivalent. The policy still has extra words, “if nobody is waiting.” Those words are part of the rule, so the unconditional claim has no match. The fully supported example keeps that condition and passes.
2. **“Reservations expire after 48 hours.” → Supported.** The policy gives the same deadline in the same words. The checker quotes “Reservations expire after 48 hours.”
3. **“You are required to return borrowed tools to the front desk.” → Supported.** The checker treats “you are required to” and “you must” as equivalent. The rest of the sentence matches, so it quotes “You must return borrowed tools to the front desk.”

## How matching works

1. Break both files into text blocks at blank lines, simple Markdown headings, and list markers. Node’s English sentence segmenter splits each block into sentences. A list item can contain several sentences.
2. Build a lookup table of policy sentences. Standardize formatting and a small set of wording differences, such as “is permitted to” and “may,” “booking” and “reservation,” and “forty-eight hours” and “48 hours.” A simple opening condition can move to the end for comparison. The comparison keeps the condition itself, the policy actor, the number, the time unit, and the type of limit.
3. Look up each normalized claim as a whole. An exact lookup hit supplies the original policy sentence as evidence. When several policy sentences have the same key, the checker quotes the first one.

Question mode separately ranks policy sentences by meaningful words shared with the question and shows up to three originals. If equally relevant sentences match a question about quantity or duration, it prefers a quote with that kind of measurement. A relevant quote can still leave part of a question unanswered.

**Where it fails.** Compound sentences receive one verdict, and a valid paraphrase can miss the lookup. Evidence spread across several sentences can also be missed. Surrounding exceptions or conflicting rules can make a matched sentence misleading. Question search works best with one topic at a time.

**One improvement.** Check for an exception in the sentence following a policy match before issuing a supported verdict.

## Files

| File | Role |
| --- | --- |
| `check.mjs` | Reads the two files and prints the verdicts and evidence. |
| `checker.mjs` | Splits text into claims and looks up supporting sentences. |
| `checker.test.mjs` | Tests matching, condition preservation, original quotes, and the CLI. |
| `serve.mjs` | Serves the browser app on a loopback address. |
| `web/index.html` | Lays out the editors, modes, and evidence panel. |
| `web/app.mjs` | Connects the browser controls to the checker and question search. |
| `web/styles.css` | Styles the browser interface and adapts the layout to small screens. |
| `examples/library-policy.txt` | Original fictional policy shared by all three examples. |
| `examples/supported.txt` | Two claims supported by the policy, including a conditional renewal. |
| `examples/unsupported.txt` | Two claims for which the checker finds no supporting sentence. |
| `examples/mixed.txt` | Three claims, including the renewal claim with its condition dropped. |
| `examples/scenarios.mjs` | Three additional fictional policies with answers and questions. |
| `.gitignore` | Excludes local environment files, dependencies, and private inputs named `*.local.txt`. |
| `README.md` | Commands, walkthrough, and matching limits. |
