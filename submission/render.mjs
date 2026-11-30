import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const b = await chromium.launch(); const p = await b.newPage();
await p.goto("file:///home/user/Abhyas/submission/pitch-deck.html");
await p.pdf({ path: "Abhyaas-pitch-deck.pdf", width: "1280px", height: "720px", printBackground: true, preferCSSPageSize: true });
await b.close();
