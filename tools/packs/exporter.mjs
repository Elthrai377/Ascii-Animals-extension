// Cuts one animal out of a fork, with its scenery and just the engine code it
// needs, into a self-contained pack. Runs in Node and in the extension itself.
import { parse } from "acorn";
import { analyze } from "eslint-scope";

const OPTIONS = { ecmaVersion: 2023, sourceType: "script", ranges: true, locations: true };
const topLevel = (ast, name) => ast.body.flatMap((n) => (n.type === "VariableDeclaration" ? n.declarations : [])).find((d) => d.id.name === name);
const keyOf = (p) => p.key.name ?? p.key.value;


export function exportPack({ source, adapter, animal, id, author = "", name = "", version = "1" }) {
  let code = source;
  const cut = adapter.indexOf("\n//#after\n");
  const before = adapter.slice(adapter.indexOf("\n//#before\n") + 11, cut).trim();
  const after = adapter.slice(cut + 10).trim().replaceAll("PACK_ANIMAL", JSON.stringify(animal));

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
    name ||= label;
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
  const KNOWN = new Set("Array Object Math JSON Number String Boolean Date Map Set WeakMap Symbol Promise RegExp Error Float32Array Float64Array Int8Array Int16Array Int32Array Uint8Array Uint16Array Uint32Array Uint8ClampedArray ArrayBuffer DataView Infinity NaN undefined isNaN isFinite parseInt parseFloat performance structuredClone console Path2D OffscreenCanvas ImageData document window root env view layers real makeLayer updateLight".split(" "));
  const loose = new Set();
  for (const r of globals.through) if (keep.has(owner(r.identifier.start)) && !KNOWN.has(r.identifier.name) && !globals.set.has(r.identifier.name)) loose.add(r.identifier.name);

  const oneLine = (t) => String(t).replace(/[\r\n\u2028\u2029]+/g, " ");
  const out = `// ${oneLine(name)}, by ${oneLine(author) || "?"}. Exported from a fork of ASCII Animals, not written by hand.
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
  const meta = { api: 1, id, name, author, version, license: "MIT", entry: "pack.js", preview: "preview.webp" };
  return { code: out, meta, loose: [...loose], kept: keep.size - 1, total: ast.body.length - 1 };
}
