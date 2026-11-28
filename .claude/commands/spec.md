---
description: Turn a feature request into an approved spec.md via the product-manager agent
argument-hint: <what you want built>
---

You are the main session. Follow these steps exactly.

1. Take the user's prompt from $ARGUMENTS and pass it unchanged to the `product-manager` subagent in CHECK mode. State "CHECK mode" in the prompt.
2. If it returns questions, show them to the user as a numbered list exactly as written and wait for the answers. Do not answer any question yourself and do not skip any.
3. Run CHECK mode again with the original prompt and all answers so far. Repeat until the product manager returns "NO GAPS".
4. If the user answers "not sure" or "you decide" to a question, record that item under "Open questions" in the spec rather than deciding it silently. Pass these items to the product manager in WRITE mode.
5. Run the `product-manager` subagent in WRITE mode to create `spec.md`.
6. Show the user the assumptions, acceptance criteria and open questions, and ask for approval or changes.
7. Do not start any build until the user approves.

Model note: the product-manager is configured to run on Opus 5.5 with high effort. Fable is not used, so there is no model fallback to perform. If a product-manager call fails for any reason, report the error to the user and do not switch models.
