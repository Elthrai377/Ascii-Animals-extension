// Cuts one animal out of this fork, with its scenery and just the engine code it
// needs, into a self-contained pack.
//   node export-pack.mjs --animal koi --id remi-koi --author "Rémi" [--source ../../newtab.js]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";
import { analyze } from "eslint-scope";

const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join("\u0000")
    .split(/\u0000?--/)
    .filter(Boolean)
    .map((a) => a.split("\u0000")),
);
const animal = args.animal;
const id = args.id;
if (!animal || !/^[a-z0-9]+(-[a-z0-9]+)+$/.test(id || "")) {
  console.error('usage: node export-pack.mjs --animal koi --id remi-koi --author "Rémi"');
  process.exit(1);
}
const file = (p) => resolve(here, p);
let code = readFileSync(args.source ? resolve(args.source) : file("../../newtab.js"), "utf8");
const adapter = readFileSync(args.adapter ? resolve(args.adapter) : file("adapter-remi.js"), "utf8");
const cut = adapter.indexOf("\n//#after\n");
const before = adapter.slice(adapter.indexOf("\n//#before\n") + 11, cut).trim();
const after = adapter.slice(cut + 10).trim().replaceAll("PACK_ANIMAL", JSON.stringify(animal));

const OPTIONS = { ecmaVersion: 2023, sourceType: "script", ranges: true, locations: true };
const topLevel = (ast, name) => ast.body.flatMap((n) => (n.type === "VariableDeclaration" ? n.declarations : [])).find((d) => d.id.name === name);
const keyOf = (p) => p.key.name ?? p.key.value;

// 1. keep only the wanted animal and its scenery
{
  const ast = parse(code, OPTIONS);
  const drop = [];
  let label = animal;
  let found = false;
  for (const el of topLevel(ast, "ANIMALS").init.elements) {
    const prop = (k) => el.properties.find((p) => p.type === "Property" && keyOf(p) === k);
    if (prop("id").value.value !== animal) drop.push(el);
    else {
      found = true;
      label = prop("label")?.value.value ?? animal;
    }
  }
  if (!found) throw new Error(`no animal called "${animal}"`);
  args.label = args.label || label;
  for (const p of topLevel(ast, "SCENES")?.init.properties ?? []) if (keyOf(p) !== animal) drop.push(p);
  for (const n of drop.sort((a, b) => b.start - a.start)) {
    let end = n.end;
    while (/[\s,]/.test(code[end])) end++;
    code = code.slice(0, n.start) + code.slice(end);
  }
}

// 1b. `//#omit NAME pattern` in the adapter drops personal defaults that have no
// business in a shared file
for (const [, name, pattern] of adapter.matchAll(/^\/\/#omit (\w+) (\S+)$/gm)) {
  const drop = topLevel(parse(code, OPTIONS), name).init.properties.filter((p) => new RegExp(pattern).test(keyOf(p)));
  for (const n of drop.sort((a, b) => b.start - a.start)) {
    let end = n.end;
    while (/[\s,]/.test(code[end])) end++;
    code = code.slice(0, n.start) + code.slice(end);
  }
}

// 2. follow every name from the adapter down, and keep the statements it reaches
const PREFIX = "function __adapter__() {\n";
const whole = code + "\n" + PREFIX + after + "\n}\n";
const ast = parse(whole, OPTIONS);
const scopes = analyze(ast, { ecmaVersion: 2023, sourceType: "script" });
const globals = scopes.globalScope;
const owner = (pos) => ast.body.findIndex((n) => pos >= n.start && pos < n.end);
const uses = ast.body.map(() => new Set());
const touched = ast.body.map(() => new Set()); // `X.y = ...` at the top level belongs to X
// in a script, references to top-level functions stay "through" the global scope
const loosely = Map.groupBy(globals.through, (r) => r.identifier.name);
for (const v of globals.variables) {
  const at = v.defs.map((d) => owner(d.name.start));
  for (const r of new Set([...v.references, ...(loosely.get(v.name) ?? [])])) {
    const from = owner(r.identifier.start);
    for (const to of at) {
      uses[from].add(to);
      if (ast.body[from].type === "ExpressionStatement" && !at.includes(from)) touched[to].add(from);
    }
  }
}
// a statement like `boot()` runs something; only setup lines such as `R.x = ...` are followed back
const isSetup = (n) => n.type === "ExpressionStatement" && n.expression.type === "AssignmentExpression";
const keep = new Set();
const queue = [ast.body.length - 1];
while (queue.length) {
  const n = queue.pop();
  if (keep.has(n)) continue;
  keep.add(n);
  queue.push(...uses[n], ...[...touched[n]].filter((m) => isSetup(ast.body[m])));
}
const parts = [];
for (const n of [...keep].sort((a, b) => a - b)) {
  if (n === ast.body.length - 1) continue;
  const node = ast.body[n];
  // bring along the comment written right above
  const start = n ? ast.body[n - 1].end : 0;
  const lead = whole.slice(start, node.start).match(/(?:^[ \t]*\/\/[^\n]*\n)+$/m)?.[0] ?? "";
  parts.push(lead + whole.slice(node.start, node.end));
}

// 3. what is left dangling would only show up at run time: say it now
const KNOWN = new Set("Array Object Math JSON Number String Boolean Date Map Set WeakMap Symbol Promise RegExp Error Float32Array Float64Array Int8Array Int16Array Int32Array Uint8Array Uint16Array Uint32Array Uint8ClampedArray ArrayBuffer DataView Infinity NaN undefined isNaN isFinite parseInt parseFloat performance structuredClone console Path2D OffscreenCanvas ImageData document window root env view layers real makeLayer".split(" "));
const loose = new Set();
for (const r of globals.through) if (keep.has(owner(r.identifier.start)) && !KNOWN.has(r.identifier.name) && !globals.set.has(r.identifier.name)) loose.add(r.identifier.name);
if (loose.size) console.warn("! used but not included:", [...loose].join(", "));

const version = args.version || "1.0.0";
const out = `// ${id} ${version}, by ${args.author || "?"}. Exported from a fork of ASCII Animals; made by export-pack.mjs, not by hand.
definePack({
  api: 1,
  id: ${JSON.stringify(id)},
  start(root, env) {
"use strict";
${before}

${parts.join("\n\n")}

${after}
  },
});
`;
parse(out, OPTIONS);
const dir = args.out ? resolve(args.out) : file(`../packs/${id}`);
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, "pack.js"), out);
const meta = { api: 1, id, name: args.label, author: args.author || "", version, license: "MIT", entry: "pack.js", preview: "preview.webp" };
writeFileSync(resolve(dir, "pack.json"), JSON.stringify(meta, null, 2) + "\n");
console.log(`${id}: ${keep.size - 1} of ${ast.body.length - 1} statements, ${(out.length / 1024).toFixed(0)} KB (from ${(code.length / 1024).toFixed(0)} KB)`);
