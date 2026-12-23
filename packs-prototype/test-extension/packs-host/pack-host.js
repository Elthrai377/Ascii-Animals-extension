// Adds shared packs to any fork of ASCII Animals. Loaded after newtab.js, which
// stays untouched: the engine's own loop is only paused while a pack is showing.
"use strict";

(() => {
  const PACKS = "packs/";
  const CHOICE = "asciiPacks.active"; // localStorage: read before the first paint
  const script = document.currentScript;
  const at = (path) => new URL(path, script.src).href;

  const css = document.createElement("style");
  css.textContent = `
    #packFrame { position: fixed; inset: 0; width: 100vw; height: 100vh; border: 0; z-index: 1; pointer-events: none; opacity: 0; transition: opacity .25s; background: #000; }
    #packFrame.on { opacity: 1; }
    .pack-on #world, .pack-on #bokeh { visibility: hidden; }
    #packButton { position: fixed; left: 14px; bottom: 14px; z-index: 6; font: 500 12px/1 inherit; color: #fff; opacity: .45; background: rgb(255 255 255 / .08); border: 1px solid rgb(255 255 255 / .14); border-radius: 99px; padding: 8px 12px; cursor: pointer; transition: opacity .2s; }
    #packButton:hover, #packButton:focus-visible { opacity: 1; }`;
  document.head.append(css);

  /* ---------- pausing the built-in animals ---------- */

  let active = null; // the pack on screen
  let parked = false;
  const own = { frame: window.frame, tap: window.tap };
  if (typeof own.frame === "function")
    window.frame = (now) => {
      if (active) parked = true;
      else own.frame(now);
    };
  if (typeof own.tap === "function")
    window.tap = (x, y) => {
      if (!active) own.tap(x, y);
    };

  // picking a built-in animal puts the pack away
  if (typeof window.showAnimal === "function") {
    const showAnimal = window.showAnimal;
    window.showAnimal = (id) => {
      if (active) hide();
      return showAnimal(id);
    };
  }

  /* ---------- installed packs live in IndexedDB: they work offline ---------- */

  const db = new Promise((ok, no) => {
    const r = indexedDB.open("asciiPacks", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("packs", { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  const store = async (mode, run) => {
    const tx = (await db).transaction("packs", mode);
    const r = run(tx.objectStore("packs"));
    return new Promise((ok, no) => {
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  };

  // `base` is any folder holding pack.json and pack.js: in the extension or online
  async function install(base) {
    const root = new URL(base.endsWith("/") ? base : `${base}/`, script.src);
    const get = async (name) => {
      const res = await fetch(new URL(name, root));
      if (!res.ok) throw new Error(`${name}: ${res.status}`);
      return res;
    };
    const meta = await (await get("pack.json")).json();
    if (meta.api !== 1 || !/^[a-z0-9-]{3,60}$/.test(meta.id)) throw new Error("not a version 1 pack");
    const code = await (await get("pack.js")).text();
    if (code.length > 2e6) throw new Error("pack too large");
    const pack = { ...meta, code, from: root.href };
    await store("readwrite", (s) => s.put(pack));
    return pack;
  }

  /* ---------- the sandboxed page the pack runs in ---------- */

  let frame = null;
  let hello = null;
  let fonts = null;
  const settings = {};
  const send = (type, data = {}, transfer) => frame?.contentWindow?.postMessage({ pack: 1, type, ...data }, "*", transfer);

  function openFrame() {
    if (frame) return hello;
    frame = document.createElement("iframe");
    frame.id = "packFrame";
    frame.src = at("pack-sandbox.html");
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    hello = new Promise((ok) => (frame.onhello = ok));
    document.body.prepend(frame);
    return hello;
  }

  // the sandbox cannot read the extension's files, so the font is handed over
  const loadFonts = () =>
    (fonts ??= fetch(at("../fonts/GeistMono-Variable.woff2"))
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((data) => (data ? [{ family: "Geist Mono", data, descriptors: { weight: "100 900" } }] : []))
      .catch(() => []));

  // a pack stuck in an endless loop cannot report anything: ask it, and give up on silence
  let heard = 0;
  let watch = 0;
  function guard() {
    clearInterval(watch);
    heard = performance.now();
    watch = setInterval(() => {
      if (!active) return clearInterval(watch);
      if (document.hidden) heard = performance.now();
      else if (performance.now() - heard > 6000) {
        console.warn(`[packs] ${active}: no answer`);
        hide();
      } else send("ping");
    }, 1500);
  }
  document.addEventListener("visibilitychange", () => (heard = performance.now()));

  async function show(id) {
    active = id;
    document.documentElement.classList.add("pack-on");
    label();
    try {
      const [pack, f] = await Promise.all([store("readonly", (s) => s.get(id)), loadFonts(), openFrame()]);
      if (!pack) throw new Error("not installed");
      if (active !== id) return;
      localStorage.setItem(CHOICE, id);
      send("load", { code: pack.code, settings, fonts: f });
      guard();
    } catch (err) {
      console.warn(`[packs] ${id}:`, err);
      hide();
    }
  }

  function hide() {
    active = null;
    localStorage.removeItem(CHOICE);
    document.documentElement.classList.remove("pack-on");
    frame?.remove();
    frame = null;
    label();
    if (parked) {
      parked = false;
      requestAnimationFrame(window.frame);
    }
  }

  window.addEventListener("message", (ev) => {
    if (!frame || ev.source !== frame.contentWindow || ev.data?.pack !== 1) return;
    const m = ev.data;
    heard = performance.now();
    if (m.type === "hello") frame.onhello();
    if (m.type === "ready") {
      frame.classList.add("on");
      performance.mark("pack-ready");
    }
    if (m.type === "error") {
      console.warn(`[packs] ${active} (${m.where}): ${m.message}`);
      hide(); // never leave a black page: back to the built-in animals
    }
  });

  // clicks are caught here, so the search bar never loses the keyboard to the pack
  window.addEventListener("pointerdown", (ev) => {
    if (!active || ev.button !== 0 || !ev.isPrimary) return;
    if (ev.target.closest(".glass, a, button, input, textarea, select, label, [role=menu], [role=dialog]")) return;
    send("tap", { x: ev.clientX, y: ev.clientY });
  });

  /* ---------- prototype switch: one small button, one bundled pack ---------- */

  const button = document.createElement("button");
  button.id = "packButton";
  button.type = "button";
  const label = () => (button.textContent = active ? "◆ Shared pack: on" : "◇ Shared pack: off");
  button.addEventListener("click", async () => {
    if (active) return hide();
    try {
      show((await install(at(`${PACKS}remi-koi/`))).id);
    } catch (err) {
      console.warn("[packs]", err);
    }
  });
  document.body.append(button);

  const choice = localStorage.getItem(CHOICE);
  if (choice) show(choice);
  else label();

  window.asciiPacks = { install, show, hide, send };
})();
