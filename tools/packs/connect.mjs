// Plugs the shared backgrounds into a fork: copies packs-host/, then adds one line of
// CSS, three scripts and two manifest entries. Safe to run again to update.
//   node connect.mjs <folder of the extension>
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const kit = [resolve(here, "packs-host"), resolve(here, "../../packs-host")].find(existsSync);
const to = resolve(process.argv[2] || "");
if (!process.argv[2] || !existsSync(resolve(to, "manifest.json"))) {
  console.error("usage: node connect.mjs <folder of the extension>");
  process.exit(1);
}
const manifestPath = resolve(to, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const page = resolve(to, manifest.chrome_url_overrides?.newtab ?? "newtab.html");
const target = resolve(to, "packs-host");
// an adapter written for this fork is never overwritten
if (kit !== target) cpSync(kit, target, { recursive: true, filter: (f) => !(f.endsWith("adapter.js") && existsSync(resolve(target, "adapter.js"))) });

let html = readFileSync(page, "utf8");
if (!html.includes("packs-host/pack-host.js")) {
  const tag = html.match(/[ \t]*<script[^>]*src="[^"]*newtab\.js"[^>]*><\/script>/);
  if (!tag) throw new Error(`${page}: no <script src="newtab.js">. Add the lines of SPEC.md by hand after the main script.`);
  if (/type="module"/.test(tag[0])) console.warn("! newtab.js is a module: pack-host.js cannot pause it by itself, see SPEC.md");
  const scripts = ["pack-config.js", "pack-host.js", "pack-gallery.js"].map((f) => `    <script src="packs-host/${f}"></script>`).join("\n");
  html = html.replace(tag[0], `${tag[0]}\n${scripts}`).replace("</head>", `  <link rel="stylesheet" href="packs-host/packs.css" />\n  </head>`);
  writeFileSync(page, html);
}

const SANDBOX = "sandbox allow-scripts; default-src 'none'; script-src 'self' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:";
const file = "packs-host/pack-sandbox.html";
manifest.sandbox ??= { pages: [] };
if (!manifest.sandbox.pages.includes(file)) manifest.sandbox.pages.push(file);
if (manifest.manifest_version === 2) manifest.sandbox.content_security_policy ??= SANDBOX;
else manifest.content_security_policy = { ...manifest.content_security_policy, sandbox: manifest.content_security_policy?.sandbox ?? SANDBOX };
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log("connected:", to);
