// Command line version of the "Share" button, without the sharing.
//   node export-pack.mjs --animal koi --id remi-koi --author "Rémi" [--source newtab.js] [--out folder]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { exportPack } from "./exporter.mjs";

const at = (p) => resolve(dirname(fileURLToPath(import.meta.url)), p);
const text = { type: "string" };
const { values: a } = parseArgs({ options: { animal: text, id: text, author: text, name: text, source: text, adapter: text, out: text } });
if (!a.animal || !/^[a-z0-9]+(-[a-z0-9]+)+$/.test(a.id || "")) {
  console.error('usage: node export-pack.mjs --animal koi --id remi-koi --author "Rémi"');
  process.exit(1);
}
const { code, meta, loose, kept, total } = exportPack({
  source: readFileSync(a.source || at("../../newtab.js"), "utf8"),
  adapter: readFileSync(a.adapter || at("../../packs-host/adapter.js"), "utf8"),
  animal: a.animal,
  id: a.id,
  author: a.author,
  name: a.name,
});
if (loose.length) console.warn("! used but not included:", loose.join(", "));
const dir = a.out ? resolve(a.out) : at(`out/${a.id}`);
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, "pack.js"), code);
writeFileSync(resolve(dir, "pack.json"), JSON.stringify(meta, null, 2) + "\n");
console.log(`${a.id}: ${kept} of ${total} statements, ${(code.length / 1024).toFixed(0)} KB`);
