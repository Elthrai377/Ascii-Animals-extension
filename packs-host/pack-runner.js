// Runs one shared pack inside a sandboxed page: no chrome.* APIs, no network, no
// access to the new tab page. It only talks to pack-host.js through messages.
"use strict";

(() => {
  const root = document.getElementById("root");
  const tell = (type, data = {}) => parent.postMessage({ pack: 1, type, ...data }, "*");
  const size = () => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1 });
  let live = null;
  let last = 0;
  let cost = 0;
  let half = false; // drawing every other frame, for slow machines
  let slowFor = 0;

  function fail(where, err) {
    const dead = live;
    live = null;
    try {
      dead?.stop?.();
    } catch {
      /* it is already broken */
    }
    tell("error", { where, message: String(err?.message || err).slice(0, 300) });
  }

  // before sharing: draw two seconds' worth at once, a click included. Not left to
  // requestAnimationFrame, which browsers slow down for what is out of sight.
  function rehearse() {
    const t0 = performance.now();
    for (let n = 0; n < 120; n++) {
      if (n === 30) live.tap?.(innerWidth * 0.7, innerHeight * 0.6);
      if (n === 60) live.resize?.(innerWidth, innerHeight, devicePixelRatio || 1);
      live.frame(1 / 60);
    }
    tell("rehearsed", { cost: (performance.now() - t0) / 120 });
  }

  function load({ code, settings, fonts, drill }) {
    try {
      // without a real sandbox this page would share the extension's rights: refuse
      if (self.origin !== "null") throw new Error("no-sandbox");
      live?.stop?.();
      live = null;
      root.replaceChildren();
      for (const f of fonts || []) document.fonts.add(new FontFace(f.family, f.data, f.descriptors));
      let def = null;
      new Function("definePack", code)((d) => (def = d));
      if (!def || def.api !== 1 || typeof def.start !== "function") throw new Error("not a version 1 pack");
      live = def.start(root, { ...size(), settings: settings || {} });
      if (typeof live?.frame !== "function") throw new Error("start() must return { frame }");
      last = cost = slowFor = 0;
      half = false;
      if (drill) rehearse();
      else requestAnimationFrame(loop);
    } catch (err) {
      fail("start", err);
    }
  }

  let shown = null;
  function loop(now) {
    if (!live) return;
    requestAnimationFrame(loop);
    if (half && last && now - last < 31) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;

    const t0 = performance.now();
    try {
      live.frame(dt);
    } catch (err) {
      return fail("frame", err);
    }
    const ms = performance.now() - t0;
    cost = cost ? cost + (ms - cost) * 0.05 : ms;
    if (!half && cost > 11) half = true;
    else if (half && cost < 6) half = false;
    // a pack that cannot keep up for five seconds is switched off
    slowFor = cost > 40 ? slowFor + dt : 0;
    if (slowFor > 5) return fail("frame", new Error(`too slow: ${cost.toFixed(0)} ms per frame`));
    if (shown !== live) {
      shown = live;
      tell("ready", { ms: Math.round(ms) });
    }
  }

  addEventListener("resize", () => {
    if (!live?.resize) return;
    const s = size();
    try {
      live.resize(s.width, s.height, s.dpr);
    } catch (err) {
      fail("resize", err);
    }
  });

  addEventListener("message", (ev) => {
    const m = ev.data;
    if (ev.source !== parent || !m || m.pack !== 1) return;
    if (m.type === "ping") tell("pong");
    if (m.type === "load") load(m);
    if (!live) return;
    try {
      if (m.type === "tap") live.tap?.(m.x, m.y);
      if (m.type === "settings") live.settings?.(m.settings);
      if (m.type === "stats") tell("stats", { cost: +cost.toFixed(2) });
    } catch (err) {
      fail(m.type, err);
    }
  });

  tell("hello");
})();
