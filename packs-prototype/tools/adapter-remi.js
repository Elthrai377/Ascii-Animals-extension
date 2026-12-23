// The bridge between this fork's engine and the pack contract (see SPEC.md).
// Every fork writes its own: it is the only file that knows both sides.
// `//#before` goes above the engine code, `//#after` below, all in one function scope.

//#omit DEFAULTS ^(market|name$|bookmarks)

//#before
// the engine thinks it owns a page: give it a small one
const real = root.ownerDocument;
const view = { w: env.width, h: env.height, dpr: env.dpr };
const makeLayer = (css) => {
  const c = real.createElement("canvas");
  c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;" + css;
  root.append(c);
  return c;
};
const layers = { world: makeLayer(""), bokeh: makeLayer("filter:blur(10px);opacity:.6;") };
const document = { getElementById: (id) => layers[id] || null, createElement: (tag) => real.createElement(tag) };
const window = {
  get innerWidth() {
    return view.w;
  },
  get innerHeight() {
    return view.h;
  },
  get devicePixelRatio() {
    return view.dpr;
  },
  matchMedia: (q) => real.defaultView.matchMedia(q),
};

//#after
const applySettings = (s = {}) => {
  for (const key of ["density", "speed", "size"]) if (Number.isFinite(s[key])) settings[key] = clamp(s[key], 0.2, 3);
};
applySettings(env.settings);
current = PACK_ANIMAL;
updateLight();
resize();
syncPopulation(true);
let lightAge = 0;
return {
  frame(dt) {
    if ((lightAge += dt) > 30) {
      lightAge = 0;
      updateLight();
    }
    step(dt);
    render(dt);
  },
  tap(x, y) {
    tap(x * view.dpr, y * view.dpr);
  },
  resize(w, h, dpr) {
    view.w = w;
    view.h = h;
    view.dpr = dpr;
    resize();
    syncPopulation();
  },
  settings(s) {
    applySettings(s);
    syncPopulation();
  },
  stop() {
    root.replaceChildren();
  },
};
