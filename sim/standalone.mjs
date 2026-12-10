// Starts the shipped runtime for `npm run test:standalone` (QA M-1): the same files and command as the Dockerfile
// run stage (`.next/standalone`, plus `.next/static` and `public` copied in, then `node server.js`). PORT and
// HOSTNAME=0.0.0.0 come from playwright.standalone.config.ts, DATABASE_URL from sim/run.mjs. Run after `next build`.

import fs from "node:fs";
import { createRequire } from "node:module";

fs.cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
fs.cpSync("public", ".next/standalone/public", { recursive: true });
createRequire(import.meta.url)("../.next/standalone/server.js");
