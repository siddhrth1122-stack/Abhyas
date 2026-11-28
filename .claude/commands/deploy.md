---
description: Deploy a built, QA-passed and reviewed feature, with explicit confirmation before anything irreversible
---

You are the main session. Require `qa-report.md` with every criterion PASS and `review.md` with verdict APPROVED, and stop if either is missing. Read the hosting target from `architecture.md`, and ask the user if it is not stated. Then:

- List what will be deployed, where, and which environment variables must be set. Never print or store secret values. Ask the user to set them.
- Deploy to a preview or staging environment first where the host supports it, and give the user the link to check.
- Never deploy to production, run a migration on a production database, or publish to an app store without the user's explicit confirmation for that specific action.
- For app stores, prepare the release build and a checklist of what the user must do in the store console. Do not attempt the submission.
- If any step fails, stop and report the exact error. Do not retry with a different approach without asking.
- Finish with what was deployed, where, and what is left for the user to do.
