// One-off generator: copy the standalone landing CSS from scrollcraft/ into
// src/app/(landing)/gioi-thieu/ and scope every selector under .gioi-thieu so
// the landing styles can never leak into the main Tailwind app.
//
// Usage: node scripts/scope-scrollcraft-css.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = resolve(root, "scrollcraft/builds/cashback-web");
const outDir = resolve(root, "src/app/(landing)/gioi-thieu");
const SCOPE = ".gioi-thieu";
// The landing root layout puts these classes on <html> and <body> so global
// element rules from the standalone page can be rewritten without touching
// the rest of the app.
const HTML_SCOPE = "html.gioi-thieu-html";
const BODY_SCOPE = "body.gioi-thieu";

// Element-level selectors that would leak a global reset if left bare.
const GLOBAL_ELEMENT_RE =
  /^(html|body|:root|\*|button|input|select|textarea|img|video|canvas|svg|a|table|summary|::selection|:focus-visible|:where\()/;

function scopeSelector(selector) {
  // Split selector lists on top-level commas only.
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const ch of selector) {
    if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    if (ch === "," && depth === 0) {
      parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());

  return parts
    .map((sel) => {
      if (!sel) return sel;
      if (sel.startsWith(SCOPE)) return sel;

      // html / body / :root -> the landing layout's own root elements
      if (sel === "html") return HTML_SCOPE;
      if (sel === "body") return BODY_SCOPE;
      if (sel === ":root") return HTML_SCOPE;

      // Universal reset: apply to the landing root and every descendant
      if (sel === "*") return `${SCOPE}, ${SCOPE} *`;

      // Engine adds .sc-ready to documentElement; match it only on the
      // landing html element.
      if (sel.startsWith(".sc-ready")) {
        return `${HTML_SCOPE}.sc-ready${sel.slice(".sc-ready".length)}`;
      }

      if (sel.startsWith("html ")) return `${HTML_SCOPE}${sel.slice("html".length)}`;
      if (sel.startsWith("body ")) return `${BODY_SCOPE}${sel.slice("body".length)}`;
      if (sel.startsWith(":root ")) return `${HTML_SCOPE}${sel.slice(":root".length)}`;

      if (GLOBAL_ELEMENT_RE.test(sel)) return `${SCOPE} ${sel}`;
      return `${SCOPE} ${sel}`;
    })
    .join(", ");
}

// next/font exposes its families through CSS variables on the landing layout,
// so point the landing tokens at those variables instead of literal names.
function swapFonts(css) {
  return css
    .replaceAll('"Fraunces"', "var(--font-landing-display)")
    .replaceAll('"Be Vietnam Pro"', "var(--font-landing-text)");
}

function scopeCss(css, from) {
  const rootNode = postcss.parse(css, { from });
  rootNode.walkRules((rule) => {
    // Skip keyframes selectors ("0%", "to", "from")
    if (rule.parent && rule.parent.type === "atrule" && /keyframes$/.test(rule.parent.name)) {
      return;
    }
    rule.selector = scopeSelector(rule.selector);
  });
  return swapFonts(rootNode.toString());
}

const files = [
  ["scrollcraft.css", "landing-scrollcraft.css"],
  ["styles.css", "landing-styles.css"],
];

mkdirSync(outDir, { recursive: true });
for (const [from, to] of files) {
  const css = readFileSync(resolve(srcDir, from), "utf8");
  const scoped = scopeCss(css, from);
  const banner = `/* Generated from scrollcraft/builds/cashback-web/${from} — scoped under ${SCOPE}.\n   Do not edit by hand; regenerate with node scripts/scope-scrollcraft-css.mjs */\n`;
  writeFileSync(resolve(outDir, to), banner + scoped, "utf8");
  console.log(`scoped ${from} -> src/app/(landing)/gioi-thieu/${to}`);
}
