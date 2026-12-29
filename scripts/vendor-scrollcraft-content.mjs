// Copy the standalone landing markup from scrollcraft/ into a TypeScript
// module so the route does not read from the ignored scratch folder at build
// time. Script tags are removed; React mounts the markup and the runtime is
// loaded separately by LandingView.
//
// Usage: node scripts/vendor-scrollcraft-content.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(root, "scrollcraft/builds/cashback-web/index.html");
const outDir = resolve(root, "src/app/(landing)/gioi-thieu");
const out = resolve(outDir, "landing-content.ts");

const html = readFileSync(src, "utf8");
const bodyMatch = html.match(/<body>([\s\S]*?)<\/body>/);
if (!bodyMatch) throw new Error("Could not find <body> in landing index.html.");

const body = bodyMatch[1]
  .replace(/<script[\s\S]*?<\/script>\s*/g, "")
  .trim();

mkdirSync(outDir, { recursive: true });
writeFileSync(
  out,
  `/* Vendored from scrollcraft/builds/cashback-web/index.html — regenerate with node scripts/vendor-scrollcraft-content.mjs */\nexport const LANDING_HTML = ${JSON.stringify(body)};\n`,
  "utf8",
);
console.log("vendored landing-content.ts");
