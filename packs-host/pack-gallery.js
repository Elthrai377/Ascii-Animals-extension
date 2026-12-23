// The gallery of shared backgrounds, and the button that adds yours to it.
// Reading needs nothing; sharing needs the group's key, typed once and kept on this
// computer only.
"use strict";

(() => {
  const { repo, branch, engine } = globalThis.PACK_GALLERY;
  const packs = window.asciiPacks;
  const API = `https://api.github.com/repos/${repo}`;
  const RAW = `https://raw.githubusercontent.com/${repo}/${branch}`;
  const MAX = 2e6;

  /* ---------- small tools ---------- */

  const el = (tag, props = {}, ...children) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...children);
    return n;
  };
  const slug = (t) =>
    String(t)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 24);
  const sha256 = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");

  // what this person typed last time; never synced, never sent anywhere but GitHub
  const area = globalThis.chrome?.storage?.local;
  const ME = "asciiPacks.me";
  let me = { nick: "", key: "", mine: [] };
  const meReady = (async () => {
    try {
      const saved = area ? (await area.get(ME))[ME] : JSON.parse(localStorage.getItem(ME) || "null");
      me = { ...me, ...saved };
    } catch {
      /* start fresh */
    }
  })();
  const saveMe = () => (area ? area.set({ [ME]: me }) : localStorage.setItem(ME, JSON.stringify(me)));

  /* ---------- reading the gallery ---------- */

  const LAST = "asciiPacks.index"; // the last list seen, for when there is no network
  let index = { api: 1, packs: [] };
  try {
    index = clean(JSON.parse(localStorage.getItem(LAST) || "null"));
  } catch {
    /* no list yet */
  }

  // the list is written by other people's browsers: keep only what makes sense
  function clean(raw) {
    const text = (v, n) => String(v ?? "").slice(0, n);
    const list = Array.isArray(raw?.packs) ? raw.packs : [];
    return {
      api: 1,
      packs: list
        .filter((p) => p && p.api === 1 && packs.VALID_ID.test(p.id) && /^[0-9a-f]{64}$/.test(p.sha256))
        .map((p) => ({ api: 1, id: p.id, name: text(p.name, 40) || p.id, author: text(p.author, 24) || "?", version: Math.max(1, p.version | 0), updated: text(p.updated, 30), sha256: p.sha256 })),
    };
  }

  // straight from the repository when possible: the public copy lags by a few minutes
  async function read(path, fresh = false) {
    const headers = { Accept: "application/vnd.github.raw+json" };
    if (me.key) headers.Authorization = `Bearer ${me.key}`;
    if (fresh) {
      const res = await fetch(`${API}/contents/${path}?ref=${branch}`, { headers, cache: "no-store" }).catch(() => null);
      if (res?.ok) return res;
      if (res?.status === 404) return null;
    }
    const res = await fetch(`${RAW}/${path}`, { cache: "no-cache" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    return res;
  }

  async function refresh() {
    const res = await read("index.json", true);
    index = clean(res ? await res.json() : null);
    localStorage.setItem(LAST, JSON.stringify(index));
    return index;
  }

  async function install(p) {
    for (const fresh of [false, true]) {
      const res = await read(`packs/${p.id}/pack.js`, fresh);
      const code = res ? await res.text() : "";
      if (code.length > MAX) throw new Error("this background is too large");
      if (code && (await sha256(code)) === p.sha256) return packs.save({ ...p, code });
    }
    throw new Error("this background is being updated, try again in a few minutes");
  }

  /* ---------- writing to it: one commit per share ---------- */

  async function github(method, path, body) {
    const res = await fetch(`${API}/${path}`, {
      method,
      cache: "no-store",
      headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${me.key}` },
      body: body && JSON.stringify(body),
    }).catch(() => {
      throw new Error("GitHub cannot be reached. Are you online?");
    });
    if (res.ok) return res.json();
    const err = new Error(
      res.status === 401
        ? "This key is not valid any more. Ask for a new one."
        : res.status === 403 || res.status === 404
          ? "This key cannot write to the gallery."
          : `GitHub answered ${res.status}.`,
    );
    err.status = res.status;
    throw err;
  }

  // `change(list)` returns the files to write (or null to delete) and edits the list
  async function commit(message, nick, change) {
    for (let attempt = 0; ; attempt++) {
      const head = (await github("GET", `git/ref/heads/${branch}`)).object.sha;
      const base = (await github("GET", `git/commits/${head}`)).tree.sha;
      const known = await fetch(`${API}/contents/index.json?ref=${head}`, { cache: "no-store", headers: { Accept: "application/vnd.github.raw+json", Authorization: `Bearer ${me.key}` } });
      if (!known.ok && known.status !== 404) throw new Error(`GitHub answered ${known.status}.`);
      const next = clean(known.ok ? await known.json() : null);
      const files = await change(next);
      files["index.json"] = JSON.stringify(next, null, 2) + "\n";
      const tree = [];
      for (const [path, content] of Object.entries(files)) {
        const entry = { path, mode: "100644", type: "blob" };
        if (content === null) entry.sha = null;
        else if (typeof content === "string") entry.content = content;
        else entry.sha = (await github("POST", "git/blobs", { encoding: "base64", content: content.base64 })).sha;
        tree.push(entry);
      }
      const made = await github("POST", "git/trees", { base_tree: base, tree });
      const done = await github("POST", "git/commits", { message, tree: made.sha, parents: [head], author: { name: nick, email: "shared@ascii-animals.invalid" } });
      try {
        await github("PATCH", `git/refs/heads/${branch}`, { sha: done.sha, force: false });
      } catch (err) {
        // someone shared at the same moment: start again from their version
        if (err.status === 422 && attempt < 4) continue;
        throw err;
      }
      index = next;
      localStorage.setItem(LAST, JSON.stringify(index));
      return;
    }
  }

  /* ---------- sharing the animal on screen ---------- */

  // `current` and `ANIMALS` belong to the engine
  function onScreen() {
    try {
      return ANIMALS.find((a) => a.id === current) || null; // eslint-disable-line no-undef
    } catch {
      return null;
    }
  }

  function picture() {
    const from = document.getElementById("world");
    const to = el("canvas", { width: 640, height: 400 });
    if (!from?.width) return to;
    const k = Math.max(640 / from.width, 400 / from.height);
    const g = to.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(from, (640 - from.width * k) / 2, (400 - from.height * k) / 2, from.width * k, from.height * k);
    return to;
  }

  // same nickname and same name: the same background, updated
  const plain = (t) => slug(t) || String(t).trim().toLowerCase();
  const twin = (list, nick, title) => list.find((p) => plain(p.author) === plain(nick) && plain(p.name) === plain(title));

  function newId(list, nick, title, animal) {
    const base = `${slug(nick)}-${slug(title) || slug(animal.id)}`;
    let id = base;
    for (let n = 2; list.some((p) => p.id === id); n++) id = `${base}${n}`;
    return id;
  }

  async function share({ animal, nick, title, shot, say, replace }) {
    if (!slug(nick)) throw new Error("Use letters or digits in your nickname.");
    say("Looking at the gallery…");
    const { packs: before } = await refresh();
    const id = twin(before, nick, title)?.id ?? newId(before, nick, title, animal);
    if (!packs.VALID_ID.test(id)) throw new Error("Use letters or digits in the name.");
    say("Cutting your animal out of the extension…");
    const [{ exportPack }, source, adapter] = await Promise.all([import(packs.at("exporter.js")), fetch(packs.at(engine)).then((r) => r.text()), fetch(packs.at("adapter.js")).then((r) => r.text())]);
    const { code, meta } = exportPack({ source, adapter, animal: animal.id, id, author: nick, name: title });
    if (code.length > MAX) throw new Error("Your background is too large to share.");
    say("Trying it on its own…");
    await packs.rehearse(code);
    say("Sending it…");
    const base64 = shot.toDataURL("image/webp", 0.82).split(",")[1];
    const hash = await sha256(code);
    await commit(`${nick}: ${title}`, nick, (list) => {
      const old = twin(list.packs, nick, title);
      if (old ? old.id !== id : list.packs.some((p) => p.id === id)) throw new Error("The gallery just changed. Try again.");
      if (old && !me.mine.includes(id) && !replace) {
        const err = new Error(`“${old.name}” by ${old.author} is already there. Is it yours?`);
        err.taken = true;
        throw err;
      }
      const version = (old?.version || 0) + 1;
      const entry = { api: 1, id, name: title, author: nick, version, updated: new Date().toISOString(), sha256: hash };
      list.packs = [entry, ...list.packs.filter((p) => p.id !== id)];
      return {
        [`packs/${id}/pack.js`]: code,
        [`packs/${id}/pack.json`]: JSON.stringify({ ...meta, version: String(version) }, null, 2) + "\n",
        [`packs/${id}/preview.webp`]: { base64 },
      };
    });
    if (!me.mine.includes(id)) me.mine.push(id);
    saveMe();
  }

  const withdraw = async (p) => {
    await commit(`${p.author}: remove ${p.name}`, me.nick || p.author, (list) => {
      list.packs = list.packs.filter((o) => o.id !== p.id);
      return Object.fromEntries(["pack.js", "pack.json", "preview.webp"].map((f) => [`packs/${p.id}/${f}`, null]));
    });
    me.mine = me.mine.filter((id) => id !== p.id);
    saveMe();
  };

  /* ---------- the panel ---------- */

  const veil = el("div", { className: "packs-veil", hidden: true });
  const panel = el("section", { className: "packs-panel" });
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  const title = el("h2");
  const action = el("button", { type: "button", className: "packs-btn" });
  const close = el("button", { type: "button", className: "packs-btn round", textContent: "✕", title: "Close" });
  close.setAttribute("aria-label", "Close");
  const people = el("nav", { className: "packs-people" });
  people.setAttribute("aria-label", "People");
  const body = el("div", { className: "packs-body" });
  panel.append(el("header", {}, title, action, close), people, body);
  veil.append(panel);
  document.body.append(veil);

  let back = null;
  let person = null; // only this person's backgrounds
  function openPanel(view) {
    if (veil.hidden) {
      back = document.activeElement;
      person = null;
    }
    veil.hidden = false;
    view();
    close.focus();
  }
  function closePanel() {
    veil.hidden = true;
    body.replaceChildren();
    back?.focus?.();
  }
  close.addEventListener("click", closePanel);
  veil.addEventListener("pointerdown", (ev) => ev.target === veil && closePanel());
  // on the document: a button that just got disabled leaves the keyboard nowhere
  document.addEventListener("keydown", (ev) => {
    if (veil.hidden) return;
    ev.stopPropagation(); // the page has shortcuts of its own
    if (ev.key === "Escape") closePanel();
    if (ev.key !== "Tab") return;
    const all = [...panel.querySelectorAll("button:not(:disabled), input")].filter((n) => n.offsetParent);
    const edge = ev.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement === edge) {
      ev.preventDefault();
      (ev.shiftKey ? all.at(-1) : all[0]).focus();
    }
  }, true);

  let toastTimer = 0;
  function toast(text) {
    document.querySelector(".packs-toast")?.remove();
    const t = el("div", { className: "packs-toast", textContent: text });
    t.setAttribute("role", "status");
    document.body.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 6000);
  }
  document.addEventListener("packs-error", (ev) => toast(`This background had to be stopped. ${ev.detail.message}`));

  /* ---------- browsing ---------- */

  async function browse() {
    title.textContent = "Shared backgrounds";
    panel.setAttribute("aria-label", title.textContent);
    action.textContent = "Share mine";
    action.onclick = shareView;
    action.hidden = false;
    await draw();
    try {
      await meReady;
      await refresh();
      if (title.textContent === "Shared backgrounds" && !veil.hidden) await draw();
    } catch {
      if (!index.packs.length) body.replaceChildren(el("p", { className: "packs-note", textContent: "The gallery cannot be reached. Are you online?" }));
    }
  }

  async function draw() {
    const have = new Map((await packs.installed().catch(() => [])).map((p) => [p.id, p]));
    const authors = [...new Set(index.packs.map((p) => p.author))].sort((a, b) => a.localeCompare(b));
    if (!authors.includes(person)) person = null;
    people.hidden = authors.length < 2;
    people.replaceChildren(
      ...[null, ...authors].map((name) => {
        const b = el("button", { type: "button", textContent: name ?? "Everyone" });
        b.setAttribute("aria-pressed", String(person === name));
        b.addEventListener("click", () => {
          person = name;
          draw();
        });
        return b;
      }),
    );
    const list = index.packs.filter((p) => !person || p.author === person);
    if (!list.length) {
      body.replaceChildren(el("p", { className: "packs-note", textContent: "Nothing here yet. Be the first to share a background." }));
      return;
    }
    const grid = el("div", { className: "packs-grid" });
    if (packs.current() && !person) {
      const mine = el("span", { className: "shot" });
      const c = document.getElementById("world");
      if (c?.width) mine.style.backgroundImage = `url(${picture().toDataURL("image/webp", 0.7)})`;
      const open = el("button", { type: "button", className: "open" }, mine, el("strong", { textContent: "My own animals" }), el("small", { textContent: "Back to this extension" }));
      open.addEventListener("click", () => {
        packs.hide();
        closePanel();
      });
      grid.append(el("div", { className: "packs-card" }, open));
    }
    for (const p of list) grid.append(card(p, have.get(p.id)));
    body.replaceChildren(grid);
  }

  function card(p, mine) {
    const shot = el("span", { className: "shot" });
    shot.style.backgroundImage = `url("${RAW}/packs/${p.id}/preview.webp?v=${p.sha256.slice(0, 8)}")`;
    const on = packs.current()?.id === p.id;
    const stale = mine && mine.sha256 !== p.sha256;
    const note = el("small", { textContent: `${p.author}${on ? " · on now" : ""}${stale ? " · new version" : ""}` });
    const open = el("button", { type: "button", className: "open", title: `${p.name}, by ${p.author}` }, shot, el("strong", { textContent: p.name }), note);
    const box = el("div", { className: `packs-card${on ? " on" : ""}` }, open);
    open.addEventListener("click", async () => {
      if (box.classList.contains("busy")) return;
      box.classList.add("busy");
      note.textContent = "Loading…";
      try {
        if (!mine || stale) await install(p);
        await packs.show(p.id);
        closePanel();
      } catch (err) {
        box.classList.remove("busy");
        note.textContent = err.message;
      }
    });
    if (me.mine.includes(p.id) && me.key) {
      const drop = el("button", { type: "button", className: "drop", textContent: "Remove" });
      drop.addEventListener("click", async () => {
        if (!drop.classList.contains("sure")) {
          drop.classList.add("sure");
          drop.textContent = "Remove for everyone?";
          setTimeout(() => {
            drop.classList.remove("sure");
            drop.textContent = "Remove";
          }, 4000);
          return;
        }
        box.classList.add("busy");
        try {
          await withdraw(p);
          await draw();
        } catch (err) {
          box.classList.remove("busy");
          note.textContent = err.message;
        }
      });
      box.append(drop);
    }
    return box;
  }

  /* ---------- the sharing form ---------- */

  async function shareView() {
    await meReady;
    title.textContent = "Share my background";
    panel.setAttribute("aria-label", title.textContent);
    people.hidden = true;
    action.textContent = "Back to the gallery";
    action.onclick = browse;
    const animal = onScreen();
    if (packs.current() || !animal) {
      body.replaceChildren(el("p", { className: "packs-note", textContent: packs.current() ? `You are looking at ${packs.current().author}'s background. Pick one of your own animals first, then share it.` : "This extension's animals could not be read." }));
      return;
    }
    const shot = picture();
    shot.className = "shot";
    const nick = el("input", { value: me.nick, maxLength: 24, required: true, autocomplete: "off", spellcheck: false, placeholder: "How your friends know you" });
    const name = el("input", { value: animal.label || animal.id, maxLength: 40, required: true, autocomplete: "off" });
    const key = el("input", { type: "password", value: me.key, required: true, autocomplete: "off", placeholder: "github_pat_…" });
    const go = el("button", { type: "submit", className: "packs-btn main", textContent: "Share" });
    const already = el("p", { className: "hint-text", hidden: true });
    const check = () => {
      const old = twin(index.packs, nick.value, name.value);
      already.hidden = !old;
      if (old) already.textContent = `“${old.name}” by ${old.author} is already in the gallery: this will replace it. Change the name to keep both.`;
      go.textContent = old ? "Replace" : "Share";
    };
    const state = el("p", { className: "packs-state" });
    state.setAttribute("role", "status");
    const form = el(
      "form",
      {},
      el("label", {}, "Nickname", nick),
      el("label", {}, "Name of the background", name),
      already,
      el("label", {}, "Group key", key),
      el("p", { className: "hint-text", textContent: "Whoever runs the gallery gives it to you. You only type it once; it stays on this computer." }),
      go,
      state,
    );
    let replace = false;
    for (const field of [nick, name])
      field.addEventListener("input", () => {
        replace = false;
        check();
      });
    check();
    refresh().then(check, () => {});
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const say = (text, bad = false) => {
        state.textContent = text;
        state.classList.toggle("bad", bad);
      };
      me.nick = nick.value.trim();
      me.key = key.value.trim();
      saveMe();
      go.disabled = action.disabled = true;
      try {
        await share({ animal, nick: me.nick, title: name.value.trim() || animal.label, shot, say, replace });
        say("Shared! Your friends will find it in their gallery.");
        already.hidden = true;
        go.textContent = "Share again";
        replace = true;
      } catch (err) {
        console.warn("[packs]", err);
        replace = !!err.taken;
        if (err.taken) go.textContent = "Yes, replace it";
        say(err.message, true);
      }
      go.disabled = action.disabled = false;
    });
    body.replaceChildren(el("div", { className: "packs-form" }, shot, form));
    (me.nick ? go : nick).focus();
  }

  /* ---------- the way in: a menu of its own ---------- */

  const icon = (path, cls = "") => `<svg class="${cls}" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
  const GRID = '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>';
  const UP = '<path d="M12 15V4M8 8l4-4 4 4M5 14v5h14v-5"/>';
  const BACK = '<path d="M9 7l-5 5 5 5M4 12h11a5 5 0 0 1 0 10h-1"/>';

  const menu = el("div", { className: "packs-menu" });
  const toggle = el("button", { type: "button", className: "packs-toggle glass", innerHTML: `${icon(GRID)}<span></span>${icon('<path d="m6 9 6 6 6-6"/>', "caret")}` });
  toggle.setAttribute("aria-expanded", "false");
  const drop = el("div", { className: "packs-drop glass", hidden: true });
  drop.setAttribute("role", "group");
  drop.setAttribute("aria-label", "Shared backgrounds");
  menu.append(toggle, drop);

  function nameIt() {
    const p = packs.current();
    toggle.querySelector("span").textContent = p ? `${p.name} · ${p.author}` : "Shared";
    toggle.title = p ? `${p.name}, shared by ${p.author}` : "Shared backgrounds";
  }

  function line(before, text, run, small = "") {
    const b = el("button", { type: "button" });
    if (typeof before === "string") b.innerHTML = before;
    else b.append(before);
    b.append(el("span", { className: "name", textContent: text }));
    if (small) b.append(el("small", { textContent: small }));
    b.addEventListener("click", () => run(b));
    return b;
  }

  async function fill() {
    const have = new Map((await packs.installed().catch(() => [])).map((p) => [p.id, p]));
    const at = [...drop.querySelectorAll("button")].indexOf(document.activeElement);
    const on = packs.current()?.id;
    const list = el("div", { className: "packs-lines" });
    for (const p of index.packs) {
      const shot = el("i");
      shot.style.backgroundImage = `url("${RAW}/packs/${p.id}/preview.webp?v=${p.sha256.slice(0, 8)}")`;
      const mine = have.get(p.id);
      const b = line(shot, p.name, async () => {
        const small = b.querySelector("small");
        small.textContent = "Loading…";
        try {
          if (mine?.sha256 !== p.sha256) await install(p);
          await packs.show(p.id);
          open(false, true);
        } catch (err) {
          small.textContent = p.author;
          toast(err.message);
        }
      }, p.author);
      b.setAttribute("aria-pressed", String(p.id === on));
      list.append(b);
    }
    if (!index.packs.length) list.append(el("p", { textContent: "Nothing shared yet." }));
    const end = el("div", { className: "packs-lines end" });
    const go = (view) => () => {
      open(false);
      toggle.focus(); // where the keyboard returns when the panel closes
      openPanel(view);
    };
    if (on)
      end.append(line(icon(BACK), "Back to my animals", () => {
        packs.hide();
        open(false, true);
      }));
    end.append(line(icon(GRID), "Open the gallery", go(browse)), line(icon(UP), "Share mine", go(shareView)));
    drop.replaceChildren(list, end);
    if (at >= 0) drop.querySelectorAll("button")[at]?.focus();
  }

  async function open(yes, refocus = false) {
    drop.hidden = !yes;
    toggle.setAttribute("aria-expanded", String(yes));
    if (refocus) toggle.focus();
    if (!yes) return;
    await fill();
    try {
      await meReady;
      const was = JSON.stringify(index);
      await refresh();
      if (!drop.hidden && JSON.stringify(index) !== was) await fill();
    } catch {
      /* the last list seen will do */
    }
  }
  toggle.addEventListener("click", () => open(drop.hidden));
  menu.addEventListener("keydown", (ev) => {
    const all = [...drop.querySelectorAll("button")];
    const n = all.indexOf(document.activeElement);
    if (ev.key === "Escape" && !drop.hidden) open(false, true);
    else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      if (drop.hidden) open(true).then(() => drop.querySelector("button")?.focus());
      else all[(n + (ev.key === "ArrowDown" ? 1 : n < 0 ? 0 : -1) + all.length) % all.length]?.focus();
    } else return;
    ev.preventDefault();
    ev.stopPropagation();
  });
  document.addEventListener("pointerdown", (ev) => {
    if (!drop.hidden && !menu.contains(ev.target)) open(false);
  });
  menu.addEventListener("focusout", (ev) => {
    if (!drop.hidden && ev.relatedTarget && !menu.contains(ev.relatedTarget)) open(false);
  });
  window.addEventListener("blur", () => open(false));
  document.addEventListener("packs-change", nameIt);
  nameIt();

  // where the fork left room for it, or in the bottom left corner
  const slot = document.querySelector("[data-packs-slot]");
  menu.classList.toggle("corner", !slot);
  (slot ?? document.body).append(menu);

  Object.assign(packs, { openGallery: () => openPanel(browse), openShare: () => openPanel(shareView) });
})();
