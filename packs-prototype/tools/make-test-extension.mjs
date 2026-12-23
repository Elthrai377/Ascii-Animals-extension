// Builds ../test-extension: the original extension everyone forked, plus the pack
// host. newtab.js is copied as is, to prove that nothing has to change in it.
//   node make-test-extension.mjs <folder of the original extension>
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const from = resolve(process.argv[2] || "original");
const to = resolve(here, "../test-extension");
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const f of ["newtab.js", "newtab.css", "newtab.html", "fonts", "icons", "LICENSE"]) cpSync(resolve(from, f), resolve(to, f), { recursive: true });
cpSync(resolve(here, "../host"), resolve(to, "packs-host"), { recursive: true });
cpSync(resolve(here, "../packs"), resolve(to, "packs-host/packs"), { recursive: true });

// the whole integration: one line of HTML and two manifest entries
const html = readFileSync(resolve(to, "newtab.html"), "utf8");
const tag = '<script src="newtab.js"></script>';
if (!html.includes(tag)) throw new Error("newtab.html does not load newtab.js the usual way");
writeFileSync(resolve(to, "newtab.html"), html.replace(tag, `${tag}\n    <script src="packs-host/pack-host.js"></script>`));
const manifest = JSON.parse(readFileSync(resolve(from, "manifest.json"), "utf8"));
manifest.name = "ASCII Animals (pack prototype)";
manifest.sandbox = { pages: ["packs-host/pack-sandbox.html"] };
manifest.content_security_policy = {
  sandbox: "sandbox allow-scripts; default-src 'none'; script-src 'self' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:",
};
writeFileSync(resolve(to, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("test extension ready:", to);
