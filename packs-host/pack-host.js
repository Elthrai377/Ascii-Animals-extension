// Plays shared backgrounds in any fork of ASCII Animals. Loaded after newtab.js: the
// engine's own loop is only paused while someone else's background is showing.
// Exposes `asciiPacks`, used by pack-gallery.js.
"use strict";

(() => {
  const CHOICE = "asciiPacks.active"; // localStorage: known before the first paint
  const here = document.currentScript.src;
  const at = (path) => new URL(path, here).href;
  const VALID_ID = /^[a-z0-9]+(-[a-z0-9]+)+$/;

  /* ---------- pausing the built-in animals ---------- */

  let active = null; // { id, name, author } on screen
  let parked = false;
  const engine = { frame: window.frame, tap: window.tap, showAnimal: window.showAnimal };
  if (typeof engine.frame === "function")
    window.frame = (now) => {
      if (active) parked = true;
      else engine.frame(now);
    };
  if (typeof engine.tap === "function")
    window.tap = (x, y) => {
      if (!active) engine.tap(x, y);
    };
  // picking a built-in animal puts the shared one away
  if (typeof engine.showAnimal === "function")
    window.showAnimal = (id) => {
      if (active) hide();
      return engine.showAnimal(id);
    };

  // the engine's own sliders also apply to shared backgrounds
  function engineSettings() {
    try {
      const { density, speed, size } = settings; // eslint-disable-line no-undef
      return { density, speed, size };
    } catch {
      return {};
    }
  }

  /* ---------- installed backgrounds live in IndexedDB, so they work offline ---------- */

  const db = new Promise((ok, no) => {
    const r = indexedDB.open("asciiPacks", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("packs", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  db.catch(() => {});
  async function store(mode, run) {
    const r = run((await db).transaction("packs", mode).objectStore("packs"));
    return new Promise((ok, no) => {
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  }
  const installed = () => store("readonly", (s) => s.getAll());
  const remove = (id) => store("readwrite", (s) => s.delete(id));
  async function save(pack) {
    if (!VALID_ID.test(pack.id) || pack.api !== 1) throw new Error("not a version 1 pack");
    await store("readwrite", (s) => s.put(pack));
  }

  /* ---------- the sandboxed page a pack runs in ---------- */

  // the sandbox cannot read the extension's files, so the font is handed over
  let fonts = null;
  const loadFonts = () =>
    (fonts ??= fetch(at("../fonts/GeistMono-Variable.woff2"))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((data) => (data ? [{ family: "Geist Mono", data, descriptors: { weight: "100 900" } }] : []))
      .catch(() => []));

  function sandbox(id, onMessage) {
    const el = document.createElement("iframe");
    el.className = "pack-frame";
    el.src = at("pack-sandbox.html");
    el.setAttribute("aria-hidden", "true");
    el.tabIndex = -1;
    let hello;
    const ready = new Promise((ok) => (hello = ok));
    const listen = (ev) => {
      if (ev.source !== el.contentWindow || ev.data?.pack !== 1) return;
      box.heard = performance.now();
      if (ev.data.type === "hello") hello();
      else onMessage(ev.data);
    };
    window.addEventListener("message", listen);
    document.body.prepend(el);
    const send = (type, data = {}) => el.contentWindow?.postMessage({ pack: 1, type, ...data }, "*");
    // a pack stuck in an endless loop cannot report anything: ask, and give up on silence
    const watch = setInterval(() => {
      if (document.hidden) box.heard = performance.now();
      else if (performance.now() - box.heard > 8000) onMessage({ type: "error", where: "run", message: "no answer" });
      else send("ping");
    }, 1500);
    const box = {
      id,
      el,
      send,
      heard: performance.now(),
      async load(code, drill = false) {
        const [f] = await Promise.all([loadFonts(), ready]);
        send("load", { code, settings: engineSettings(), fonts: f, drill });
      },
      close() {
        clearInterval(watch);
        window.removeEventListener("message", listen);
        el.remove();
      },
    };
    return box;
  }
  document.addEventListener("visibilitychange", () => {
    if (stageBox) stageBox.heard = performance.now();
  });

  // Without its sandbox: Firefox before 154, or an extension whose files were updated on
  // disk but never reloaded, since the browser keeps the old manifest until then.
  function explain(message) {
    if (message !== "no-sandbox" && !/call to (eval|Function)|unsafe-eval/i.test(message)) return message;
    if (/firefox/i.test(navigator.userAgent)) return "Shared backgrounds need Firefox 154 or later. If yours is recent, reload the extension in about:debugging.";
    return "The extension was updated but not reloaded: click ↻ on its card in chrome://extensions, then open a new tab.";
  }

  /* ---------- showing one ---------- */

  let stageBox = null;
  const changed = () => document.dispatchEvent(new CustomEvent("packs-change", { detail: active }));

  async function show(id) {
    const pack = await store("readonly", (s) => s.get(id));
    if (!pack) throw new Error("not installed");
    stageBox?.close();
    stageBox = null;
    active = { id, name: pack.name, author: pack.author };
    document.documentElement.classList.add("pack-on");
    const box = (stageBox = sandbox(id, (m) => {
      if (stageBox !== box) return;
      if (m.type === "ready") {
        box.el.classList.add("on");
        performance.mark("pack-ready");
      }
      if (m.type === "error") {
        console.warn(`[packs] ${id} (${m.where}): ${m.message}`);
        hide(); // never leave a black page: back to the built-in animals
        document.dispatchEvent(new CustomEvent("packs-error", { detail: { id, message: explain(m.message) } }));
      }
    }));
    localStorage.setItem(CHOICE, JSON.stringify(active));
    changed();
    await box.load(pack.code);
  }

  function hide() {
    active = null;
    localStorage.removeItem(CHOICE);
    document.documentElement.classList.remove("pack-on");
    stageBox?.close();
    stageBox = null;
    changed();
    if (parked) {
      parked = false;
      requestAnimationFrame(window.frame);
    }
  }

  // runs a pack out of sight for a moment; resolves with its cost per frame
  function rehearse(code) {
    return new Promise((ok, no) => {
      const end = (run, v) => {
        clearTimeout(limit);
        box.close();
        run(v);
      };
      const box = sandbox("rehearsal", (m) => {
        if (m.type === "error") end(no, new Error(explain(m.message)));
        if (m.type === "rehearsed") m.cost < 40 ? end(ok, m.cost) : end(no, new Error("It draws too slowly to be shared."));
      });
      const limit = setTimeout(() => end(no, new Error("It did not start.")), 15000);
      box.load(code, true).catch((err) => end(no, err));
    });
  }

  // clicks are caught here, so the search bar never loses the keyboard to the pack
  window.addEventListener("pointerdown", (ev) => {
    if (!active || ev.button !== 0 || !ev.isPrimary) return;
    if (ev.target.closest(".glass, .packs-panel, a, button, input, textarea, select, label, [role=menu], [role=listbox], [role=dialog]")) return;
    stageBox?.send("tap", { x: ev.clientX, y: ev.clientY });
  });
  let settingsTimer = 0;
  document.addEventListener("input", () => {
    if (!active) return;
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => stageBox?.send("settings", { settings: engineSettings() }), 120);
  });

  window.asciiPacks = { at, VALID_ID, installed, save, remove, show, hide, rehearse, current: () => active };

  /* ---------- at startup: the last choice, without a flash of the built-in animals ---------- */

  let choice = null;
  try {
    choice = JSON.parse(localStorage.getItem(CHOICE) || "null");
  } catch {
    /* an unreadable choice is no choice */
  }
  // Where the sandbox shares a process with the page (Firefox), a pack stuck in a loop
  // freezes the whole tab, and would do it again in every new one. So each opening leaves
  // a mark, wiped once the tab has lived a moment or closes normally. Marks that nobody
  // wiped are frozen tabs; recent ones are just tabs opened in a row.
  const MARKS = "asciiPacks.marks";
  const readMarks = () => {
    try {
      return JSON.parse(localStorage.getItem(MARKS)) || {};
    } catch {
      return {};
    }
  };
  const frozen = Object.values(readMarks()).filter((at) => Date.now() - at > 8000).length;
  if (choice?.id && frozen >= 2) {
    localStorage.removeItem(CHOICE);
    localStorage.removeItem(MARKS);
    const { id } = choice;
    setTimeout(() => document.dispatchEvent(new CustomEvent("packs-error", { detail: { id, message: "It froze the last tabs." } })), 600);
    choice = null;
  }
  if (choice?.id) {
    const mark = crypto.randomUUID();
    localStorage.setItem(MARKS, JSON.stringify({ ...readMarks(), [mark]: Date.now() }));
    const wipe = () => {
      const { [mark]: _, ...others } = readMarks();
      localStorage.setItem(MARKS, JSON.stringify(others));
    };
    setTimeout(wipe, 4000);
    window.addEventListener("pagehide", wipe);
    active = choice;
    document.documentElement.classList.add("pack-on");
    show(choice.id).catch(hide);
  }
})();
