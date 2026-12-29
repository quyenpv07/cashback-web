// Copy the standalone landing JS from scrollcraft/ into the landing route
// group and adapt it to run inside React:
//   - the engine is a plain IIFE that sets window.ScrollCraft; it is vendored
//     so the route does not depend on the ignored scrollcraft/ folder at build
//     time.
//   - app.js reads its DOM on load, so it is wrapped in mountLanding(root) and
//     returns a cleanup callback for React's useEffect.
//
// Usage: node scripts/vendor-scrollcraft-js.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = resolve(root, "scrollcraft/builds/cashback-web");
const outDir = resolve(root, "src/app/(landing)/gioi-thieu");

mkdirSync(outDir, { recursive: true });

// 1. Engine: verbatim, plus an `export {}` marker so it can be imported as an
// ES module. It is only evaluated in the browser via a dynamic import inside
// useEffect (it touches `window` at load time).
const engine = readFileSync(resolve(srcDir, "scrollcraft.js"), "utf8");
writeFileSync(
  resolve(outDir, "scrollcraft-engine.js"),
  `/* Vendored from scrollcraft/builds/cashback-web/scrollcraft.js. */\n/* eslint-disable @typescript-eslint/no-unused-vars */\n${engine}\nexport {};\n`,
  "utf8",
);

// 2. Page choreography: wrap the IIFE body in mountLanding(root).
const app = readFileSync(resolve(srcDir, "app.js"), "utf8");
const marker = "(function () {\n  'use strict';\n";
const start = app.indexOf(marker);
if (start === -1) {
  throw new Error("Unexpected app.js shape: could not find the IIFE prologue.");
}
const end = app.lastIndexOf("})();");
if (end === -1) {
  throw new Error("Unexpected app.js shape: could not find the IIFE epilogue.");
}
let body = app.slice(start + marker.length, end);

// Root every query at the landing container instead of the whole document.
// getElementById('x') -> querySelector('#x') (id lookup stays scoped too).
body = body.replace(/document\.getElementById\('([^']+)'\)/g, "root.querySelector('#$1')");
body = body.replaceAll("document.querySelectorAll(", "root.querySelectorAll(");
body = body.replaceAll("document.querySelector(", "root.querySelector(");

// Return a cleanup function when the act is missing too.
body = body.replace(
  "  var act = root.querySelector('#lat-tem');\n  if (!act) return;",
  "  var act = root.querySelector('#lat-tem');\n  if (!act) return function noop() {};",
);

// The original app.js starts an rAF loop that never stops; guard it so the
// cleanup can stop it on client-side navigation.
const loopFrom =
  "  var raf = function () {\n    paint();\n    requestAnimationFrame(raf);\n  };\n  requestAnimationFrame(raf);";
const loopTo =
  "  var disposed = false;\n  var rafId = 0;\n  var raf = function () {\n    if (disposed) return;\n    paint();\n    rafId = requestAnimationFrame(raf);\n  };\n  rafId = requestAnimationFrame(raf);";
if (!body.includes(loopFrom)) {
  throw new Error("Unexpected app.js shape: could not find the rAF loop.");
}
body = body.replace(loopFrom, loopTo);

// Name the document-level menu listeners so cleanup can remove them.
const menuFrom = `  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.open = false; });
    });
    document.addEventListener('click', function (e) {
      if (menu.open && !menu.contains(e.target)) menu.open = false;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
  }`;
const menuTo = `  function onDocumentClick(e) {
    if (menu && menu.open && !menu.contains(e.target)) menu.open = false;
  }
  function onDocumentKeydown(e) {
    if (e.key === 'Escape' && menu && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  }
  if (menu) {
    menu.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { menu.open = false; });
    });
    document.addEventListener('click', onDocumentClick);
    document.addEventListener('keydown', onDocumentKeydown);
  }`;
if (!body.includes(menuFrom)) {
  throw new Error("Unexpected app.js shape: could not find the folio menu block.");
}
body = body.replace(menuFrom, menuTo);

const wrapped = `/* Vendored from scrollcraft/builds/cashback-web/app.js. */
export function mountLanding(root) {
  'use strict';
  if (!root) return function noop() {};
${body}

  return function cleanup() {
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    removeEventListener('scroll', updateFolio);
    removeEventListener('resize', updateFolio);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onDocumentKeydown);
  };
}
`;

writeFileSync(resolve(outDir, "landing-app.js"), wrapped, "utf8");
console.log("vendored scrollcraft-engine.js and landing-app.js");
