// remi-koi 1.0.0, by Rémi. Exported from a fork of ASCII Animals; made by export-pack.mjs, not by hand.
definePack({
  api: 1,
  id: "remi-koi",
  start(root, env) {
"use strict";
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

// ---------- small math helpers ----------
const TAU = Math.PI * 2;

const sq = (x) => x * x;

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

const lerp = (a, b, t) => a + (b - a) * t;

const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const ell = (u, v, cu, cv, ru, rv) => sq((u - cu) / ru) + sq((v - cv) / rv);

const angleDiff = (a, b) => {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

function hash2(i, j, s) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function vnoise(x, y, s) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
}

const hypot2 = (x, y) => Math.sqrt(x * x + y * y);

// ---------- sampler output (reused to avoid allocations) ----------
const out = { r: 0, g: 0, b: 0, a: 1, ch: null, shine: 0 };

function hit(c, a = 1, shine = 0, k = 1) {
  out.r = c[0] * k;
  out.g = c[1] * k;
  out.b = c[2] * k;
  out.a = a;
  out.ch = null;
  out.shine = shine;
  return true;
}

// mixed colours straight into `out`, without building an intermediate array
function hitMix(c1, c2, t, a = 1, shine = 0, k = 1) {
  out.r = lerp(c1[0], c2[0], t) * k;
  out.g = lerp(c1[1], c2[1], t) * k;
  out.b = lerp(c1[2], c2[2], t) * k;
  out.a = a;
  out.ch = null;
  out.shine = shine;
  return true;
}

const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

const mixInto = (o, c1, c2, t) => {
  o[0] = lerp(c1[0], c2[0], t);
  o[1] = lerp(c1[1], c2[1], t);
  o[2] = lerp(c1[2], c2[2], t);
  return o;
};

const WHITE = [240, 244, 255];

const KOI_EYE = [26, 26, 34];

const ANIMALS = [
  {
    id: "koi",
    label: "Koi",
    swatch: [244, 196, 44],
    scale: 1.3,
    radius: 18,
    noBokeh: true,
    count: 8,
    speed: 2.5,
    turn: 0.75,
    phaseRate: 3.2,
    mode: "wander",
    feeds: true,
    retarget: [3, 7],
    direction: 0,
    spread: 0.9,
    trail: { chars: "~-~", color: [150, 175, 210], life: 2, at: [[-12, 0]] },
    variants: [
      // kohaku, sanke, tancho, yamabuki, orenji, asagi
      { base: [246, 242, 236], shade: [150, 168, 190], patch: [228, 48, 30], thr: 0.45 },
      { base: [246, 244, 240], shade: [150, 168, 190], patch: [222, 52, 34], thr: 0.5, dark: [22, 24, 34] },
      { base: [250, 248, 246], shade: [158, 176, 198], patch: [232, 34, 32], thr: 2, crown: true },
      { base: [255, 200, 58], shade: [178, 104, 24], patch: [255, 222, 112], thr: 0.6, metal: true },
      { base: [255, 122, 34], shade: [156, 48, 20], patch: [255, 160, 70], thr: 0.6, metal: true },
      { base: [112, 146, 188], shade: [226, 96, 46], patch: [84, 116, 164], thr: 0.55, net: true },
    ],
    prep(e, sway, t) {
      const st = scenes.find((s) => s.id === "koi" && s.dap);
      const l = st ? 0.22 + 0.78 * dappleAt(st, e.x / R.cell, e.y / R.cell) : 0.7;
      e.sun = e.sun === undefined ? l : e.sun + (l - e.sun) * 0.06;
      e.time = t;
      if (!e.fin) e.fin = mix(e.pal.base, WHITE, 0.4);
      e.amp = 1.1 * (0.4 + sway);
      e.finPhase = Math.sin(t * 2.4 + e.seed);
      e.gulp = e.gulpAt !== undefined && t - e.gulpAt < 0.5 ? Math.sin(((t - e.gulpAt) / 0.5) * Math.PI) : 0;
    },
    sample(e) {
      return koiShape(e, e.pal, SCRATCH_F[0], SCRATCH_F[1]) ? shine(e, SCRATCH_F[0], SCRATCH_F[1], 0.7) : false;
    },
    tick(t) {
      // a koi that just ate swallows with a little bubble
      for (const e of liveAnimals()) {
        if (e.ateAt !== undefined && e.ateAt > (e.gulpAt ?? -1)) {
          e.gulpAt = e.ateAt;
          const p = spritePoint(e, 6.5, 0);
          spark(p.x, p.y, { vy: -rand(6, 10) * R.dpr, wob: 4 * R.dpr, life: 1.4, ch: "o°·", c: [190, 214, 240], a: 0.75 });
        }
      }
    },
  },
  ];

// half the width of a koi seen from above, nose to tail stalk
const KOI_LINE = whaleLine([[14, 0], [8.1, 0], [7.8, 0.95], [7, 1.65], [5.6, 2.25], [3.6, 2.75], [1, 2.95], [-1.6, 2.7], [-4.4, 2], [-7, 1.2], [-8.8, 0.82], [-10, 0.75], [-19, 0]]);

function koiShape(e, P, u, v) {
  if (u < -19.5 || u > 9.5 || v > 10 || v < -10) return false;
  // the whole fish bends: barely at the head, a wide sweep at the tail
  const tw = clamp((6 - u) / 19, 0, 1.35);
  const c = e.amp * Math.sin(e.phase - u * 0.27) * tw * tw * 1.9;
  const w = v - c;
  const av = w < 0 ? -w : w;
  if (u > 7 && u < 9.2 && av > 0.5 && av < 2.4 && Math.abs(av - 0.8 - (9.2 - u) * 0.0 - (u - 7) * 0.55) < Math.max(0.14, e.thin * 0.36)) return hit(e.fin, 0.75);
  const x = (14 - u) * 4;
  const i = x | 0;
  const hw = u > 8.1 || u < -10 ? 0 : (KOI_LINE[i] + (KOI_LINE[i + 1] - KOI_LINE[i]) * (x - i)) * (u > 3 ? 1 + 0.06 * e.gulp : 1);
  if (av < hw) {
    // the back fin folds from side to side along the spine
    if (u < 1.6 && u > -5.6) {
      const s = (1.6 - u) / 7.2;
      const d = w - 0.55 * Math.sin(e.phase * 0.8 - u * 0.35) * s;
      if (Math.abs(d) < 0.34 + 0.4 * Math.sin(Math.PI * Math.pow(s, 0.6))) return hitMix(e.fin, P.base, 0.25, 1, 0, Math.sin(u * 5.5 + d) > 0.1 ? 1.06 : 0.82);
    }
    if (ell(u, av, 5.6, 1.72, 0.52, 0.42) < 1) return ell(u, av, 5.8, 1.78, 0.2, 0.18) < 1 ? hit(WHITE) : hit(KOI_EYE);
    if (ell(u, av, 7.2, 0.62, 0.22, 0.2) < 1) return hit(KOI_EYE, 0.7);
    const d = av / hw;
    let col = P.base;
    const n = vnoise(u * 0.23 + 60 + (e.seed % 91), w * 0.2 + 60, e.seed & 255);
    const n2 = vnoise(u * 0.7 + 60, w * 0.7 + 60, (e.seed & 255) + 1);
    let mark = false;
    if (P.crown) mark = ell(u, w, 4.3, 0, 1.55, 1.5) < 1;
    else mark = n + 0.07 * (n2 - 0.5) > P.thr && !(d > 0.86 && P.thr < 0.6);
    if (mark) col = P.patch;
    if (P.dark && vnoise(u * 0.4 + 30 + (e.seed % 37), w * 0.5 + 30, (e.seed & 255) + 3) > 0.71 && u < 6.4) col = P.dark;
    // round back: lit along the top, cool shade down the sides
    const top = Math.exp(-sq((w + 0.7) / 1.25));
    let k = 0.96 + 0.16 * top;
    // rows of scales behind the gill covers, each with its own small shadow
    if (u < 3.2 && d < 0.9) {
      const row = Math.floor(w / 0.86 + 40);
      const sx = ((u / 1.12 + (row & 1) * 0.5 + 40) % 1) - 0.5;
      const sy = ((w / 0.86 + 40) % 1) - 0.5;
      if (P.net) k *= sx * sx + sy * sy > 0.17 && sx < 0.12 ? 0.76 : 1.08;
      else if (sx * sx + sy * sy * 0.8 > 0.22 && sx < 0.05) k *= 0.9;
    }
    if (u > 2.7 && u < 4.4 && Math.abs(u - 4 + sq(av * 0.44)) < 0.16 && av > 0.9) k *= 0.78;
    if (d > 0.72 && col !== P.dark) return hitMix(col, P.shade, (d - 0.72) * 2.3, 1, 0, k);
    if (P.metal && top > 0.72 && n2 > 0.45) return hitMix(col, WHITE, 0.42, 1, 0, k);
    return hit(col, 1, 0, k);
  }
  // fins like wet silk: rays, a bright edge, more and more sheer
  if (av < 9 && u > -8 && u < 6) {
    for (let q = 0; q < 2; q++) {
      const z = q ? 0.58 : 1;
      const an = (q ? 0.7 : 0.92) + 0.26 * e.finPhase * (q ? -1 : 1) + (w < 0 ? 0.08 : -0.08);
      const bx = (av - (q ? 1.7 : 2.3)) / z;
      const by = ((q ? -3.7 : 3) - u) / z;
      const fx = bx * Math.sin(an) + by * Math.cos(an);
      const fy = -bx * Math.cos(an) + by * Math.sin(an);
      if (fx < -0.5 || fx > 6.8) continue;
      const r = fx / 6.8;
      const wd = 0.4 + 2 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + r * 0.8)), 0.9) * (r > 0.8 ? Math.sqrt(Math.max(0, 1 - sq((r - 0.8) / 0.2))) : 1);
      if (fy > -wd * 0.72 && fy < wd) {
        if (P.dark && r < 0.4 && !q) return hit(P.dark, 0.9);
        const ray = Math.sin((fy / (fx + 1.3)) * 30) > 0.05;
        const edge = fy > wd - 0.34 || r > 0.93;
        return hitMix(P.base, e.fin, clamp(r * 2, 0, 1), edge ? 0.78 : (ray ? 0.66 : 0.36) * (1 - 0.3 * r));
      }
    }
  }
  if (u <= -9) {
    const tt = -9 - u;
    const y = w - 0.8 * Math.sin(e.phase - 9 * 0.27 + tt * 0.34 + 2.4) * (tt / 9);
    const ay = y < 0 ? -y : y;
    const fw = 0.6 + 3.9 * Math.pow(tt / 10, 0.8);
    const lobe = tt > 7 ? Math.sqrt(Math.max(0, 1 - sq((tt - 7) / 3.2))) : 1;
    if (ay < fw * lobe && !(tt > 3.6 && ay < (tt - 3.6) * 0.5)) {
      const ray = Math.sin((ay / (tt + 1.4)) * 38) > 0;
      return hitMix(P.base, e.fin, clamp(tt / 4, 0, 1), (ay > fw * lobe - 0.4 ? 0.85 : ray ? 0.74 : 0.42) * (1 - 0.045 * tt));
    }
  }
  return false;
}

// a humpback's outline from the snout (u = 14) to the tail, every quarter unit
function whaleLine(pts) {
  const n = 132;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = 14 - i / 4;
    let q = 0;
    while (q < pts.length - 2 && u < pts[q + 1][0]) q++;
    const [u1, v1] = pts[q];
    const [u2, v2] = pts[q + 1];
    const [u0, v0] = pts[Math.max(0, q - 1)];
    const [u3, v3] = pts[Math.min(pts.length - 1, q + 2)];
    const t = clamp((u - u1) / (u2 - u1), 0, 1);
    const m1 = ((v2 - v0) / (u2 - u0 || 1)) * (u2 - u1);
    const m2 = ((v3 - v1) / (u3 - u1 || 1)) * (u2 - u1);
    out[i] = (2 * t * t * t - 3 * t * t + 1) * v1 + (t * t * t - 2 * t * t + t) * m1 + (3 * t * t - 2 * t * t * t) * v2 + (t * t * t - t * t) * m2;
  }
  return out;
}

const ANIMAL_BY_ID = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));

function defaultTune() {
  return Object.fromEntries(ANIMALS.map((a) => [a.id, { direction: a.direction, spread: a.spread }]));
}

const DEFAULTS = {
  animal: "butterflies",
  clock24: false,
  density: 1,
  speed: 1,
  size: 1,
  depth: 0.6,
  sway: 0.5,
  cell: 6,
  trails: true,
  bokeh: true,
  scenery: true,
  daylight: true,
  random: false,
  reach: 220,
  scare: 1,
  tune: defaultTune(),
  tuneVersion: 2,
  look: 2,
};

let settings = structuredClone(DEFAULTS);

const world = document.getElementById("world");

const bokehCanvas = document.getElementById("bokeh");

const ctx = world.getContext("2d", { alpha: false });

const bctx = bokehCanvas.getContext("2d");

const BG = [0, 0, 0];

 // pure black: OLED screens switch those pixels off
const BG_PACKED = (255 << 24) | (BG[2] << 16) | (BG[1] << 8) | BG[0];

const BG_CSS = `rgb(${BG.join(",")})`;

const GRID_LINE = "rgba(0, 0, 0, 0.62)";

const UNIT = 9;

 // CSS pixels per design unit: sizes are designed on a 9px grid, however fine the cells are
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const R = {
  dpr: 1,
  W: 0,
  H: 0,
  cell: 9,
  u: 1, // cells per design unit
  px: 9, // pixels per design unit
  gp: 9, // pitch of the character grid, in pixels
  gcols: 0,
  grows: 0,
  gmap: null, // which character cells are taken in this frame
  gstamp: 0,
  glow: document.createElement("canvas"),
  glowCtx: null,
  cols: 0,
  rows: 0,
  line: 1,
  lo: document.createElement("canvas"),
  loCtx: null,
  img: null,
  buf: null,
  blo: document.createElement("canvas"),
  bloCtx: null,
  klo: document.createElement("canvas"), // background (far, blurred) animals
  kloCtx: null,
  kimg: null,
  kbuf: null,
  kblur: document.createElement("canvas"),
  kblurCtx: null,
  bimg: null,
  bbuf: null,
  overlay: document.createElement("canvas"),
  occ: null,
  tLife: null,
  tChar: null,
  tCol: null,
  font: "",
};

R.loCtx = R.lo.getContext("2d");

R.bloCtx = R.blo.getContext("2d");

R.kloCtx = R.klo.getContext("2d");

R.kblurCtx = R.kblur.getContext("2d");

R.glowCtx = R.glow.getContext("2d");

function resize() {
  R.dpr = window.devicePixelRatio || 1;
  R.W = Math.round(window.innerWidth * R.dpr);
  R.H = Math.round(window.innerHeight * R.dpr);
  R.cell = Math.max(3, Math.round(settings.cell * R.dpr));
  R.px = UNIT * R.dpr;
  R.u = R.px / R.cell;
  // characters keep a readable size: they sit on their own, coarser grid
  R.gp = Math.max(R.cell, Math.round(UNIT * R.dpr));
  R.gcols = Math.ceil(R.W / R.gp) + 1;
  R.grows = Math.ceil(R.H / R.gp) + 1;
  R.gmap = new Uint32Array(R.gcols * R.grows);
  R.gstamp = 0;
  R.line = Math.max(1, Math.round(R.dpr));
  R.cols = Math.ceil(R.W / R.cell) + 1;
  R.rows = Math.ceil(R.H / R.cell) + 1;

  for (const c of [world, bokehCanvas]) {
    c.width = R.W;
    c.height = R.H;
  }

  R.lo.width = R.blo.width = R.klo.width = R.kblur.width = R.cols;
  R.lo.height = R.blo.height = R.klo.height = R.kblur.height = R.rows;
  R.glow.width = Math.ceil(R.cols / 3);
  R.glow.height = Math.ceil(R.rows / 3);
  R.kimg = R.kloCtx.createImageData(R.cols, R.rows);
  R.kbuf = new Uint32Array(R.kimg.data.buffer);
  R.img = R.loCtx.createImageData(R.cols, R.rows);
  R.buf = new Uint32Array(R.img.data.buffer);
  R.bimg = R.bloCtx.createImageData(R.cols, R.rows);
  R.bbuf = new Uint32Array(R.bimg.data.buffer);

  const n = R.cols * R.rows;
  R.occ = new Int16Array(n);
  R.tLife = new Float32Array(n);
  R.tChar = new Uint8Array(n);
  R.tCol = new Uint8Array(n * 3);

  R.font = `600 ${Math.round(R.gp * 1.06)}px "Geist Mono", ui-monospace, monospace`;
  drawOverlay();
}

function drawOverlay() {
  const o = R.overlay;
  o.width = R.W;
  o.height = R.H;
  const g = o.getContext("2d");
  g.clearRect(0, 0, R.W, R.H);
  g.fillStyle = GRID_LINE;
  for (let i = 0; i <= R.cols; i++) g.fillRect(i * R.cell, 0, R.line, R.H);
  for (let j = 0; j <= R.rows; j++) g.fillRect(0, j * R.cell, R.W, R.line);
  const rg = g.createRadialGradient(R.W / 2, R.H * 0.45, Math.min(R.W, R.H) * 0.2, R.W / 2, R.H * 0.5, Math.hypot(R.W, R.H) * 0.62);
  rg.addColorStop(0, "rgba(0,0,0,0)");
  rg.addColorStop(1, "rgba(0,0,0,0.3)");
  g.fillStyle = rg;
  g.fillRect(0, 0, R.W, R.H);
}

let entities = [];

let bokehs = [];

let seedCounter = 1;

let simTime = 0;

let current = DEFAULTS.animal;

 // the animal shown in this tab (can differ from the saved pick in random mode)
const pointer = { x: -1e9, y: -1e9, active: false };

const foods = [];

 // koi pellets: { x, y, vx, vy, age, life, tint }
const ripples = [];

 // tap feedback: { x, y, age, dur, maxR, chars, color }
function scaleFor(e) {
  const far = 1 - settings.depth * 0.62;
  const depth = far + (1.12 - far) * e.z;
  return R.u * settings.size * (e.A.scale || 1) * depth * (e.bokeh ? (e.back ? 0.62 : 1.7) : 1);
}

// the kind that is least present on screen, so that they are never all the same
function dealVariant(A) {
  const n = A.variants.map(() => Math.random() * 0.9);
  for (const o of entities) if (o.A === A && !o.leaving) n[A.variants.indexOf(o.pal)]++;
  return A.variants[n.indexOf(Math.min(...n))];
}

function makeEntity(A, opts = {}) {
  const tune = settings.tune[A.id];
  const dirRad = ((tune.direction - 90) * Math.PI) / 180;
  const e = {
    A,
    x: opts.x ?? rand(0, R.W),
    y: opts.y ?? rand(0, R.H),
    z: opts.z ?? (A.zRange ? rand(A.zRange[0], A.zRange[1]) : Math.pow(Math.random(), 0.85)),
    seed: (seedCounter++ * 2654435761) >>> 16,
    pal: dealVariant(A),
    phase: rand(0, TAU),
    rateMul: rand(0.85, 1.15),
    speedMul: rand(0.75, 1.25),
    baseOff: rand(-1, 1),
    heading: 0,
    target: 0,
    retargetAt: 0,
    fade: opts.fade ?? 0,
    leaving: false,
    bokeh: !!opts.bokeh,
    back: !!opts.back,
    speedMod: 1,
    phaseMod: 1,
    lastTrail: -1,
    trailFlip: 0,
    scared: 0,
    scareX: 0,
    scareY: 0,
  };
  e.heading = e.target = dirRad + (A.mode === "flow" ? e.baseOff * Math.PI * tune.spread * 0.35 : rand(-1, 1) * Math.PI * tune.spread);
  e.face = Math.cos(e.heading) >= 0 ? 1 : -1;
  if (A.setup) A.setup(e);
  return e;
}

function desiredCount(A) {
  const area = (window.innerWidth * window.innerHeight) / (1440 * 900);
  if (A.empty) return 0;
  return Math.max(1, Math.round(A.count * settings.density * clamp(area, 0.35, 2.2)));
}

function syncPopulation(initial = false) {
  const A = ANIMAL_BY_ID[current];
  if (!scenes.some((s) => !s.leaving && s.id === current)) addScene(current, initial ? 1 : 0);
  const live = entities.filter((e) => !e.leaving && e.A === A);
  const want = desiredCount(A);
  if (live.length < want) {
    for (let i = live.length; i < want; i++) entities.push(makeEntity(A, { fade: initial ? 1 : 0 }));
  } else if (live.length > want) {
    live.slice(want).forEach((e) => (e.leaving = true));
  }
  const bWant = settings.bokeh && !reducedMotion.matches && !A.noBokeh ? 2 : 0;
  bokehs = bokehs.filter((b) => b.A === A || b.fade > 0);
  bokehs.forEach((b) => {
    if (b.A !== A) b.leaving = true;
  });
  const liveB = bokehs.filter((b) => !b.leaving);
  for (let i = liveB.length; i < bWant; i++) bokehs.push(makeEntity(A, { bokeh: true, back: !!A.backBokeh, z: A.backBokeh ? 0.2 : 1, fade: initial ? 1 : 0 }));
  liveB.slice(bWant).forEach((b) => (b.leaving = true));
}

const STEER = { dx: 0, dy: 0, boost: 1, turn: 1, crowd: 1 };

const HELD = 2;

 // returned by A.steer when the animal positioned itself
function updateFace(e, dt) {
  const c = Math.cos(e.heading);
  const want = c > 0.12 ? 1 : c < -0.12 ? -1 : Math.sign(e.face) || 1;
  e.face += clamp(want - e.face, -dt * 3.2, dt * 3.2);
}

function spriteAngle(e) {
  if (e.ang !== undefined) return e.ang; // set by an interaction (a hooked fish...)
  const A = e.A;
  if (A.upright) return -Math.PI / 2 + (e.tilt || 0);
  if (A.side) {
    const dir = e.face >= 0 ? 0 : Math.PI;
    return clamp(angleDiff(e.heading, dir), -0.7, 0.7) * (A.tilt ?? 0.45);
  }
  return e.heading + (A.facing || 0);
}

// horizontal squash of side-view sprites: 1 facing right, -1 facing left
function faceOf(e) {
  if (!e.A.side || e.ang !== undefined) return 1;
  const f = e.face;
  return ((f) < 0 ? -(f) : (f) + 0) < 0.16 ? (f < 0 ? -0.16 : 0.16) : f;
}

// sprite units (u forward, v lateral) to screen pixels
function spritePoint(e, u, v, outPt = {}) {
  const k = scaleFor(e) * R.cell;
  const a = spriteAngle(e);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const ur = u * faceOf(e) * k;
  const vr = v * k;
  outPt.x = e.x + ur * c - vr * s;
  outPt.y = e.y + ur * s + vr * c;
  return outPt;
}

function fxCell(i, j, c, a, front = false) {
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows || a <= 0.01) return;
  const idx = j * R.cols + i;
  const p = R.buf[idx] || BG_PACKED;
  a = Math.min(1, a);
  const r = clamp(lerp(p & 255, c[0] * light.r, a), 0, 255) | 0;
  const g = clamp(lerp((p >>> 8) & 255, c[1] * light.g, a), 0, 255) | 0;
  const b = clamp(lerp((p >>> 16) & 255, c[2] * light.b, a), 0, 255) | 0;
  R.buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
  if (front && a > 0.5) R.occ[idx] = 32000;
}

// a small picture drawn cell by cell around pixel (x, y). `sample(u, v)` gets
// design units (v down) and answers like an animal's sampler does.
function fxSprite(x, y, rad, sample, a = 1, front = true, size = 1) {
  if (a <= 0.01) return;
  const k = size * R.u;
  const cx = x / R.cell;
  const cy = y / R.cell;
  const r = rad * k;
  const i0 = Math.max(0, Math.floor(cx - r));
  const i1 = Math.min(R.cols - 1, Math.ceil(cx + r));
  const j0 = Math.max(0, Math.floor(cy - r));
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + r));
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      if (!sample((i + 0.5 - cx) / k, (j + 0.5 - cy) / k)) continue;
      FX_C[0] = out.r;
      FX_C[1] = out.g;
      FX_C[2] = out.b;
      if (out.ch) {
        const ch = out.ch.length > 1 ? out.ch[(hash2(i, j, (simTime * 5) | 0) * out.ch.length) | 0] : out.ch;
        glyphCell(i, j, ch, FX_C, out.a * a, front);
      } else fxCell(i, j, FX_C, out.a * a, front);
    }
  }
}

const FX_C = [0, 0, 0];

// a rounded stroke between two pixels, tapering from r0 to r1 design units
function fxSeg(x0, y0, x1, y1, r0, c, a, front = true, r1 = r0) {
  const u = R.cell;
  const ax = x0 / u;
  const ay = y0 / u;
  const dx = x1 / u - ax;
  const dy = y1 / u - ay;
  const L = dx * dx + dy * dy || 1;
  const w0 = Math.max(0.5, r0 * R.u);
  const w1 = Math.max(0.5, r1 * R.u);
  const m = Math.max(w0, w1);
  for (let j = Math.floor(Math.min(ay, ay + dy) - m); j <= Math.max(ay, ay + dy) + m; j++) {
    for (let i = Math.floor(Math.min(ax, ax + dx) - m); i <= Math.max(ax, ax + dx) + m; i++) {
      const px = i + 0.5 - ax;
      const py = j + 0.5 - ay;
      const t = clamp((px * dx + py * dy) / L, 0, 1);
      if (sq(px - dx * t) + sq(py - dy * t) <= sq(lerp(w0, w1, t))) fxCell(i, j, c, a, front);
    }
  }
}

// a round glow, brightest in the middle
function fxGlow(x, y, rad, c, a, front = false) {
  if (a <= 0.012) return;
  const cx = x / R.cell;
  const cy = y / R.cell;
  const r = rad * R.u;
  for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(R.rows - 1, cy + r); j++) {
    for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(R.cols - 1, cx + r); i++) {
      const d = 1 - (sq(i + 0.5 - cx) + sq(j + 0.5 - cy)) / (r * r);
      if (d > 0) fxCell(i, j, c, a * d * d * d, front);
    }
  }
}

// a character at (i, j) cells
function glyphCell(i, j, ch, c, a, front = true) {
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows || a <= 0.012) return;
  GLYPH_SCRATCH[0] = c[0] * light.r;
  GLYPH_SCRATCH[1] = c[1] * light.g;
  GLYPH_SCRATCH[2] = c[2] * light.b;
  GLYPH_SCRATCH[3] = Math.min(1, a);
  pushGlyphScratch(i, j, front ? 32001 : -1, ch);
}

// small drifting particles (pollen, bubbles, embers, sparkles...)
const sparks = [];

 // { x, y, vx, vy, age, life, ch, c, a, front, wob, grav }
function spark(x, y, o = {}) {
  sparks.push({ x, y, vx: o.vx ?? 0, vy: o.vy ?? 0, age: 0, life: o.life ?? 1.5, ch: o.ch ?? "·", c: o.c ?? WHITE, a: o.a ?? 0.8, front: o.front ?? true, wob: o.wob ?? 0, grav: o.grav ?? 0, drag: o.drag ?? 0.6, ph: rand(0, TAU) });
  if (sparks.length > 260) sparks.shift();
}

function stepSparks(dt) {
  for (let q = sparks.length - 1; q >= 0; q--) {
    const p = sparks[q];
    p.age += dt;
    if (p.age > p.life) {
      sparks.splice(q, 1);
      continue;
    }
    const drag = Math.pow(p.drag, dt);
    p.vx *= drag;
    p.vy = p.vy * drag + p.grav * dt;
    p.x += (p.vx + Math.sin(p.age * 3 + p.ph) * p.wob) * dt;
    p.y += p.vy * dt;
  }
}

function drawSparks() {
  for (const p of sparks) {
    const k = p.age / p.life;
    const a = p.a * Math.min(1, p.age * 6) * (1 - k * k);
    const ch = typeof p.ch === "string" && p.ch.length > 1 ? p.ch[Math.min(p.ch.length - 1, (k * p.ch.length) | 0)] : p.ch;
    glyphCell(Math.floor(p.x / R.cell), Math.floor(p.y / R.cell), ch, p.c, a, p.front);
  }
}

// a little pixel heart that floats up and fades
const hearts = [];

function drawHearts(dt) {
  for (let q = hearts.length - 1; q >= 0; q--) {
    const h = hearts[q];
    h.age += dt;
    if (h.age > h.life) {
      hearts.splice(q, 1);
      continue;
    }
    const p = h.age / h.life;
    // pops up with a little bounce, drifts upward, fades at the end
    const pop = p < 0.15 ? 0.6 + 0.4 * Math.sin((p / 0.15) * Math.PI * 0.5) : 1;
    const a = Math.min(1, (1 - p) * 2.5) * pop;
    fxSprite(
      h.x + Math.sin(h.age * 3) * 0.5 * R.px,
      h.y - h.age * 3.2 * R.px,
      3.4,
      (u, v) => {
        const x = Math.abs(u) / 2.5;
        const y = -v / 2.5;
        // the classic heart curve
        const d = x * x + sq(y - 0.75 * Math.sqrt(x));
        if (d > 0.82) return false;
        if (ell(u, v, -1.15, -1.0, 0.55, 0.5) < 1) return hit(WHITE);
        return hitMix(h.hi, h.c, clamp(0.5 + v * 0.35, 0, 1));
      },
      a,
      true,
      pop * settings.size,
    );
  }
}

// the live, settled animals of the current kind
function liveAnimals() {
  const A = ANIMAL_BY_ID[current];
  return entities.filter((e) => e.A === A && !e.leaving && !e.bokeh && e.fade > 0.6);
}

function tapReach() {
  return settings.reach * R.dpr;
}

function addRipple(x, y, opts = {}) {
  ripples.push({ x, y, age: 0, dur: opts.dur ?? 0.9, maxR: opts.maxR ?? 6, chars: opts.chars ?? "·", color: opts.color ?? [200, 210, 230] });
  if (ripples.length > 24) ripples.shift();
}

function tap(x, y) {
  const A = ANIMAL_BY_ID[current];
  const pale = mix(A.swatch, WHITE, 0.55);

  // most animals have an interaction of their own
  if (A.onTap) {
    A.onTap(x, y, simTime);
    return;
  }

  if (A.feeds) {
    const n = 6 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 2.6 * R.px;
      const s = rand(0.3, 1.2) * R.px;
      foods.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * s, vy: Math.sin(a) * s, age: 0, life: rand(14, 18), tint: rand(0.85, 1.12) });
    }
    while (foods.length > 80) foods.shift();
    addRipple(x, y, { dur: 1.3, maxR: 7, chars: "~", color: [150, 185, 220] });
    return;
  }

  const reach = tapReach();
  for (const e of entities) {
    if (e.leaving) continue;
    const dx = e.x - x;
    const dy = e.y - y;
    const d = hypot2(dx, dy) || 1;
    const lim = reach + A.radius * scaleFor(e) * R.cell;
    if (d > lim) continue;
    const s = 0.45 + 0.55 * (1 - d / lim);
    e.scared = Math.max(e.scared, s);
    e.scareX = dx / d;
    e.scareY = dy / d;
    if (A.onScare) A.onScare(e);
  }
  addRipple(x, y, { dur: 0.75, maxR: Math.max(4, (reach / R.cell) * 0.45), chars: A.rippleChars || "·", color: pale });
}

const stepAll = [];

function step(dt) {
  const motion = reducedMotion.matches ? 0.3 : 1;
  const sp = settings.speed * motion;
  simTime += dt * motion;
  const t = simTime;
  const all = stepAll;
  all.length = 0;
  for (let i = 0; i < entities.length; i++) all.push(entities[i]);
  for (let i = 0; i < bokehs.length; i++) all.push(bokehs[i]);
  const reachPx = tapReach();
  for (let i = 0; i < all.length; i++) {
    const e = all[i];
    e._k = scaleFor(e);
  }

  // pellets drift apart a little, then sit and slowly dissolve
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.pow(0.12, dt);
    f.vy *= Math.pow(0.12, dt);
  }
  for (let i = foods.length - 1; i >= 0; i--) if (foods[i].age > foods[i].life || foods[i].eaten) foods.splice(i, 1);

  for (let i = 0; i < ripples.length; i++) ripples[i].age += dt;
  while (ripples.length && ripples[0].age > ripples[0].dur) ripples.shift();

  const cur = ANIMAL_BY_ID[current];
  if (cur.tick) cur.tick(t, dt * motion);
  stepSparks(dt * motion);

  for (let ei = 0; ei < all.length; ei++) {
    const e = all[ei];
    const A = e.A;
    const tune = settings.tune[A.id];
    const dirRad = ((tune.direction - 90) * Math.PI) / 180;

    e.fade = e.leaving ? Math.max(0, e.fade - dt / 0.6) : Math.min(1, e.fade + dt / 0.9);
    if (e.scared > 0) e.scared = Math.max(0, e.scared - dt / 1.4);
    const scare = e.scared * settings.scare;

    e.speedMod = 1;
    e.phaseMod = 1;
    A.prep(e, settings.sway, t);
    if (scare > 0) {
      e.speedMod = Math.max(e.speedMod, 0.9);
      e.phaseMod = Math.max(e.phaseMod, 1) * (1 + scare * 1.6);
    }
    e.phase += dt * A.phaseRate * e.rateMul * e.phaseMod * (0.55 + 0.45 * sp);

    // where does it want to go?
    if (A.mode === "flow") {
      e.target = dirRad + e.baseOff * Math.PI * tune.spread * 0.35 + (A.wobble ? A.wobble(e, t) * (0.4 + settings.sway * 1.2) : 0);
    } else if (A.mode === "school") {
      // the whole school drifts toward a slowly wandering shared heading
      const sc = e.school || 0;
      e.target = dirRad + Math.PI * tune.spread * (Math.sin(t * 0.11 + sc * 2.1) + 0.5 * Math.sin(t * 0.27 + sc * 5.3));
    } else if (t >= e.retargetAt) {
      e.target = dirRad + rand(-1, 1) * Math.PI * tune.spread;
      e.retargetAt = t + rand(A.retarget[0], A.retarget[1]);
    }

    let dx = Math.cos(e.target);
    let dy = Math.sin(e.target);
    const k = e._k;
    const reach = A.radius * k * R.cell;
    let boost = 1;
    let turnMul = 1;
    let crowd = 1.6;

    // an interaction in progress can take over where the animal goes
    if (A.steer && !e.bokeh && !e.leaving) {
      STEER.dx = dx;
      STEER.dy = dy;
      STEER.boost = 1;
      STEER.turn = 1;
      STEER.crowd = crowd;
      const how = A.steer(e, t, dt * motion);
      if (how === HELD) {
        // the animal moves itself (perched, hovering, tongue out...)
        if (A.side) updateFace(e, dt);
        continue;
      }
      if (how) {
        dx = STEER.dx;
        dy = STEER.dy;
        boost = STEER.boost;
        turnMul = STEER.turn;
        crowd = STEER.crowd;
      }
    }

    // koi: find the nearest pellet in range and go for it
    if (A.feeds && foods.length && !e.bokeh && !e.leaving) {
      const hx = e.x + Math.cos(e.heading) * 6.5 * k * R.cell;
      const hy = e.y + Math.sin(e.heading) * 6.5 * k * R.cell;
      // close koi rush in; koi further out notice more slowly and drift over
      const sense = reachPx * 2.6;
      let best = null;
      let bestD = sense;
      for (let fi = 0; fi < foods.length; fi++) {
        const f = foods[fi];
        if (f.eaten) continue;
        const d = hypot2(f.x - hx, f.y - hy);
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      if (best) {
        const close = clamp(1 - bestD / reachPx, 0, 1);
        const far = bestD > reachPx;
        const fx = (best.x - hx) / (bestD || 1);
        const fy = (best.y - hy) / (bestD || 1);
        const pull = far ? 2.2 : 3 + 5 * close;
        dx += fx * pull;
        dy += fy * pull;
        boost = far ? 2.2 : 2.4 + 1.4 * close;
        turnMul = far ? 2 : 2.4 + 2.6 * close;
        crowd = far ? 0.8 : 0.35;
        if (bestD < 3.5 * k * R.cell) boost *= 0.45;
        if (bestD < (1.3 * k + 0.8) * R.cell && best.age > 0.4 && t >= (e.nextBite || 0)) {
          best.eaten = true;
          e.ateAt = t;
          e.nextBite = t + rand(0.6, 1.1);
          addRipple(best.x, best.y, { dur: 0.7, maxR: 2.5, chars: "°", color: [170, 200, 230] });
          e.retargetAt = t + rand(0.4, 1.4);
        }
      }
    }

    // schooling: swim the way the neighbours swim, and stay close to them
    if (A.mode === "school" && !e.bokeh) {
      const lim = 22 * k * R.cell;
      const near = 6.5 * k * R.cell; // personal space: room to see each fish
      let ax = 0;
      let ay = 0;
      let cx = 0;
      let cy = 0;
      let px = 0;
      let py = 0;
      let n = 0;
      const wary = 26 * k * R.cell; // schools keep well clear of each other
      let fx = 0;
      let fy = 0;
      for (let oi = 0; oi < entities.length; oi++) {
        const o = entities[oi];
        if (o === e || o.leaving || o.A !== A || o.bokeh) continue;
        const ox = o.x - e.x;
        const oy = o.y - e.y;
        const d2 = ox * ox + oy * oy;
        if (o.school !== e.school) {
          if (d2 < wary * wary) {
            const d = Math.sqrt(d2) || 1;
            const push = (wary - d) / wary;
            fx -= (ox / d) * push;
            fy -= (oy / d) * push;
          }
          continue;
        }
        if (d2 > lim * lim) continue;
        ax += Math.cos(o.heading);
        ay += Math.sin(o.heading);
        cx += ox;
        cy += oy;
        n++;
        if (d2 < near * near) {
          const d = Math.sqrt(d2) || 1;
          const push = (near - d) / near;
          px -= (ox / d) * push;
          py -= (oy / d) * push;
        }
      }
      if (n) {
        dx = dx * 0.7 + (ax / n) * 1.5 + (cx / n / lim) * 0.8 + px * 1.6;
        dy = dy * 0.7 + (ay / n) * 1.5 + (cy / n / lim) * 0.8 + py * 1.6;
      }
      // fleeing another school wins over everything else
      if (fx || fy) {
        dx += fx * 6;
        dy += fy * 6;
        boost = Math.max(boost, 1 + Math.min(0.8, hypot2(fx, fy)));
      }
    }

    if (!e.bokeh) {
      for (let oi = 0; oi < entities.length; oi++) {
        const o = entities[oi];
        if (o === e || o.leaving || ((o.z - e.z) < 0 ? -(o.z - e.z) : (o.z - e.z) + 0) > 0.35) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const lim = (reach + o.A.radius * o._k * R.cell) * 0.75;
        const d2 = ox * ox + oy * oy;
        if (d2 > 0 && d2 < lim * lim) {
          const d = Math.sqrt(d2);
          const w = (1 - d / lim) * crowd;
          dx += (ox / d) * w;
          dy += (oy / d) * w;
        }
      }
    }

    if (scare > 0 && !e.bokeh) {
      dx += e.scareX * 7 * scare;
      dy += e.scareY * 7 * scare;
      boost *= 1 + 2.2 * scare;
      turnMul *= 1 + 4 * scare;
    }

    if (A.hoverShy && pointer.active && !e.bokeh) {
      const px = e.x - pointer.x;
      const py = e.y - pointer.y;
      const d = hypot2(px, py);
      const lim = reach + 70 * R.dpr;
      if (d > 0 && d < lim) {
        const w = (1 - d / lim) * 2.5;
        dx += (px / d) * w;
        dy += (py / d) * w;
        boost *= 1 + (1 - d / lim) * 0.9;
        turnMul *= 1.8;
      }
    }

    // side-view animals mostly swim and fly level, rarely straight up or down
    if (A.side) dy *= 0.45;
    const desired = Math.atan2(dy, dx);
    const turn = A.turn * turnMul * dt;
    e.heading += clamp(angleDiff(desired, e.heading), -turn, turn);
    if (A.side) updateFace(e, dt);

    const parallax = e.bokeh ? 0.55 : 0.55 + 0.45 * e.z;
    const v = A.speed * e.speedMul * e.speedMod * sp * parallax * boost * R.cell * k * 0.6;
    e.x += Math.cos(e.heading) * v * dt;
    e.y += Math.sin(e.heading) * v * dt;

    // wrap around, re-entering at a fresh spot along the far edge, just out of sight
    const m = (A.extent || A.radius) * k * R.cell + 2 * R.cell;
    // (a school wraps straight across, so it keeps its formation)
    const keep = A.mode === "school";
    if (e.x < -m) {
      e.x = R.W + m;
      if (!keep) e.y = rand(0, R.H);
    } else if (e.x > R.W + m) {
      e.x = -m;
      if (!keep) e.y = rand(0, R.H);
    }
    if (e.y < -m) {
      e.y = R.H + m;
      if (!keep) e.x = rand(0, R.W);
    } else if (e.y > R.H + m) {
      e.y = -m;
      if (!keep) e.x = rand(0, R.W);
    }
  }

  keepOneInView(dt);

  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    const on = !s.leaving && settings.scenery;
    s.fade = on ? Math.min(1, s.fade + dt / 1.2) : Math.max(0, s.fade - dt / 0.6);
  }
  for (let i = scenes.length - 1; i >= 0; i--) if (scenes[i].leaving && scenes[i].fade <= 0) scenes.splice(i, 1);
  for (let i = entities.length - 1; i >= 0; i--) if (entities[i].leaving && entities[i].fade <= 0) entities.splice(i, 1);
  for (let i = bokehs.length - 1; i >= 0; i--) if (bokehs[i].leaving && bokehs[i].fade <= 0) bokehs.splice(i, 1);
}

// With only a few big animals, they can all drift off screen together. When
// that happens, bring one back in right away, from just beyond the edge it is
// flying away from, so it glides straight in.
function keepOneInView(dt) {
  const A = ANIMAL_BY_ID[current];
  if (!A.keepInView) return;
  // the ones gliding along the top or bottom edge are eased back into the picture
  for (const e of entities) {
    if (e.leaving || e.A !== A) continue;
    const y = clamp(e.y, R.H * 0.14, R.H * 0.86);
    if (y !== e.y && e.x > 0 && e.x < R.W) e.y += (y - e.y) * Math.min(1, dt * 0.35);
  }
  let best = null;
  for (let i = 0; i < entities.length; i++) {
    const e = entities[i];
    if (e.leaving || e.A !== A) continue;
    const ext = (A.extent || A.radius) * 0.63 * scaleFor(e) * R.cell;
    if (e.x > -ext && e.x < R.W + ext && e.y > -ext && e.y < R.H + ext) return;
    best = best || e;
  }
  if (!best) return;
  // right on the threshold used above, so it counts as in view from now on
  const ext = (A.extent || A.radius) * 0.62 * scaleFor(best) * R.cell;
  // enter through the edge it is flying most squarely toward
  const c = Math.cos(best.heading);
  const sn = Math.sin(best.heading);
  if (((c) < 0 ? -(c) : (c) + 0) >= ((sn) < 0 ? -(sn) : (sn) + 0)) {
    best.x = c > 0 ? -ext : R.W + ext;
    best.y = rand(R.H * 0.15, R.H * 0.85);
  } else {
    best.x = rand(R.W * 0.15, R.W * 0.85);
    best.y = sn > 0 ? -ext : R.H + ext;
  }
}

// Flat typed store for pending glyphs: [i, j, order, r, g, b, a] in `nums`
// plus the character in `chars`. Typed storage avoids boxing every colour
// channel and keeps the frame free of garbage.
function makeFlatStore(initial) {
  return { n: 0, cap: initial, nums: new Float64Array(initial * 7), chars: new Array(initial) };
}

function growFlatStore(store) {
  const cap = store.cap * 2;
  const nums = new Float64Array(cap * 7);
  nums.set(store.nums);
  store.nums = nums;
  store.chars.length = cap;
  store.cap = cap;
}

const glyphStore = makeFlatStore(1024);

// scratch doubles: [0]=u, [1]=v, [2]=bright for the cell loop; [3..6] glyph rgba
const SCRATCH_F = new Float64Array(4);

const GLYPH_SCRATCH = new Float64Array(4);

function pushGlyphScratch(i, j, order, ch) {
  if (glyphStore.n >= glyphStore.cap) growFlatStore(glyphStore);
  const k = glyphStore.n++;
  const o = k * 7;
  const n = glyphStore.nums;
  const g = GLYPH_SCRATCH;
  n[o] = i;
  n[o + 1] = j;
  n[o + 2] = order;
  n[o + 3] = g[0];
  n[o + 4] = g[1];
  n[o + 5] = g[2];
  n[o + 6] = g[3];
  glyphStore.chars[k] = ch;
}

function rasterize(e, order, buf, transparentBg) {
  const A = e.A;
  const k = scaleFor(e);
  const cx = e.x / R.cell;
  const cy = e.y / R.cell;
  const rad = A.radius * k;
  const i0 = Math.max(0, Math.floor(cx - rad));
  const i1 = Math.min(R.cols - 1, Math.ceil(cx + rad));
  const j0 = Math.max(0, Math.floor(cy - rad));
  const j1 = Math.min(R.rows - 1, Math.ceil(cy + rad));
  if (i0 > i1 || j0 > j1) return;

  // samplers use this to keep thin parts (necks, legs) at least about one cell wide
  e.thin = 0.55 / k;
  const ang = spriteAngle(e);
  const cs = Math.cos(ang) / k;
  const sn = Math.sin(ang) / k;
  const f = faceOf(e);
  const lr = (A.extent || A.radius) * k;
  SCRATCH_F[2] = brightOf(e);
  const sF = SCRATCH_F;

  for (let j = j0; j <= j1; j++) {
    const dy = j + 0.5 - cy;
    sF[3] = 1 - (0.22 * dy) / lr;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - cx;
      sF[0] = (dx * cs + dy * sn) / f;
      sF[1] = -dx * sn + dy * cs;
      if (A.sample(e)) putCell(e, i, j, order, buf, transparentBg);
    }
  }
}

function brightOf(e) {
  return e.bokeh ? (e.back ? 0.62 : 1) : lerp(0.52, 1, e.z);
}

// writes the sample in `out` into cell (i, j)
function putCell(e, i, j, order, buf, transparentBg) {
  const bright = SCRATCH_F[2];
  const fade = e.fade;
  const a = out.a * fade;
  if (a <= 0.01) return;
  const lr = light.r;
  const lg = light.g;
  const lb = light.b;

  // while fading in or out, the cells that have not settled flicker as characters
  if (fade < 1 && !e.bokeh && hash2(i, j, e.seed ^ 0x5bd1) > fade) {
    const stick = (simTime * 14) | 0;
    if (transparentBg || hash2(i, j, e.seed + stick * 7) > 0.7) return;
    const ga = Math.min(1, out.a * fade * 2.5) * (0.45 + 0.55 * bright);
    GLYPH_SCRATCH[0] = out.r * bright * lr;
    GLYPH_SCRATCH[1] = out.g * bright * lg;
    GLYPH_SCRATCH[2] = out.b * bright * lb;
    GLYPH_SCRATCH[3] = ga;
    pushGlyphScratch(i, j, order, SCRAMBLE[(hash2(i, j, e.seed + stick) * SCRAMBLE.length) | 0]);
    return;
  }

  if (out.ch) {
    if (transparentBg) return;
    const set = out.ch;
    const ch = set.length > 1 ? set[(hash2(i, j, e.seed + ((simTime * 5) | 0)) * set.length) | 0] : set;
    GLYPH_SCRATCH[0] = out.r * bright * lr;
    GLYPH_SCRATCH[1] = out.g * bright * lg;
    GLYPH_SCRATCH[2] = out.b * bright * lb;
    GLYPH_SCRATCH[3] = a * (0.45 + 0.55 * bright);
    pushGlyphScratch(i, j, order, ch);
    return;
  }

  // a whisper of texture, and soft light from above
  const jit = (0.94 + 0.12 * hash2(i, j, e.seed)) * SCRATCH_F[3];
  let r = out.r * jit * lr;
  let g = out.g * jit * lg;
  let b = out.b * jit * lb;
  if (out.shine && hash2(i, j, e.seed ^ 77) < out.shine * 0.05) {
    r = lerp(r, 245, 0.65);
    g = lerp(g, 248, 0.65);
    b = lerp(b, 255, 0.65);
  }

  const idx = j * R.cols + i;
  if (transparentBg) {
    const al = clamp(a * 255, 0, 255) | 0;
    buf[idx] = (al << 24) | (clamp(b * bright, 0, 255) << 16) | (clamp(g * bright, 0, 255) << 8) | clamp(r * bright, 0, 255);
    return;
  }

  const p = buf[idx] || BG_PACKED;
  const t = a * bright;
  r = clamp(lerp(p & 255, r, t), 0, 255) | 0;
  g = clamp(lerp((p >>> 8) & 255, g, t), 0, 255) | 0;
  b = clamp(lerp((p >>> 16) & 255, b, t), 0, 255) | 0;
  buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
  if (a > 0.5) R.occ[idx] = order;
}

const TRAIL_PT = { x: 0, y: 0 };

function emitTrails(e, dt) {
  if (!settings.trails || e.bokeh || e.fade < 0.5 || e.A.noTrail) return;
  const A = e.A;
  const tr = A.trail;
  e.trailFlip = (e.trailFlip + 1) % tr.at.length;
  const [tu, tv] = tr.at[e.trailFlip];
  const pt = spritePoint(e, tu, tv, TRAIL_PT);
  const i = Math.floor(pt.x / R.cell);
  const j = Math.floor(pt.y / R.cell);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  const idx = j * R.cols + i;
  if (idx === e.lastTrail) return;
  e.lastTrail = idx;
  if (Math.random() > 0.75) return;
  const bright = lerp(0.35, 0.9, e.z);
  R.tLife[idx] = bright;
  R.tChar[idx] = (Math.random() * tr.chars.length) | 0;
  R.tCol[idx * 3] = tr.color[0];
  R.tCol[idx * 3 + 1] = tr.color[1];
  R.tCol[idx * 3 + 2] = tr.color[2];
}

// Canvas colours are built from integer channels and cached; alpha goes through
// globalAlpha so the common path allocates no strings. alpha3 mirrors
// Number(x.toFixed(3)) exactly, falling back to toFixed only on rounding boundaries.
const rgbCache = new Map();

function rgbCss(r, g, b) {
  const key = (r << 16) | (g << 8) | b;
  let s = rgbCache.get(key);
  if (s === undefined) {
    if (rgbCache.size >= 16384) rgbCache.clear();
    s = `rgb(${r},${g},${b})`;
    rgbCache.set(key, s);
  }
  return s;
}

const ALPHA_IO = new Float64Array(2);

function alpha3s() {
  let x = ALPHA_IO[0];
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  const y = x * 1000;
  ALPHA_IO[1] = Math.abs(y - Math.floor(y) - 0.5) < 1e-7 ? Number(x.toFixed(3)) : Math.round(y) / 1000;
}

let trailChars = ".";

const sortedEntities = [];

// claim the character cell under pixel (px, py); false if it is already taken
const GCELL = { x: 0, y: 0 };

function claimGlyph(px, py) {
  const gi = (px / R.gp) | 0;
  const gj = (py / R.gp) | 0;
  if (gi < 0 || gj < 0 || gi >= R.gcols || gj >= R.grows) return false;
  const idx = gj * R.gcols + gi;
  if (R.gmap[idx] === R.gstamp) return false;
  R.gmap[idx] = R.gstamp;
  GCELL.x = (gi + 0.5) * R.gp;
  GCELL.y = (gj + 0.5) * R.gp;
  return true;
}

// light spilling from the brightest cells into the black around them
function drawGlow() {
  const g = R.glowCtx;
  const w = R.glow.width;
  const h = R.glow.height;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, w, h);
  g.filter = "blur(2.2px)";
  g.imageSmoothingEnabled = true;
  g.drawImage(R.lo, 0, 0, w, h);
  g.filter = "none";
  ctx.imageSmoothingEnabled = true;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.34;
  ctx.drawImage(R.glow, 0, 0, w * 3 * R.cell, h * 3 * R.cell);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function render(dt) {
  const buf = R.buf;
  buf.fill(0); // transparent: the blurred far layer shows through empty cells
  R.occ.fill(-1);
  glyphStore.n = 0;
  sceneInkStore.n = 0;
  const sdt = dt * (reducedMotion.matches ? 0.3 : 1);
  drawScenes(false, sdt);
  const cur = ANIMAL_BY_ID[current];
  if (cur.under) cur.under(simTime, sdt);

  sortedEntities.length = 0;
  for (let i = 0; i < entities.length; i++) sortedEntities.push(entities[i]);
  for (let i = 1; i < sortedEntities.length; i++) {
    const e = sortedEntities[i];
    let j = i - 1;
    while (j >= 0 && sortedEntities[j].z > e.z) {
      sortedEntities[j + 1] = sortedEntities[j];
      j--;
    }
    sortedEntities[j + 1] = e;
  }
  for (let n = 0; n < sortedEntities.length; n++) {
    rasterize(sortedEntities[n], n, buf, false);
    emitTrails(sortedEntities[n], dt);
  }
  drawFood();
  if (cur.over) cur.over(simTime, sdt);
  drawHearts(sdt);
  drawSparks();
  drawScenes(true, sdt);

  R.loCtx.putImageData(R.img, 0, 0);
  ctx.fillStyle = BG_CSS;
  ctx.fillRect(0, 0, R.W, R.H);
  drawFarLayer();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(R.lo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  ctx.drawImage(R.overlay, 0, 0);
  drawGlow();

  ctx.font = R.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = R.cell / 2 + R.line / 2;
  drawSceneInk(half);

  // trails fade out underneath the animals
  const A = ANIMAL_BY_ID[current];
  trailChars = A.trail.chars;
  R.gstamp++;
  const life = R.tLife;
  const decay = dt / A.trail.life;
  const occ = R.occ;
  for (let idx = 0; idx < life.length; idx++) {
    const l = life[idx];
    if (l <= 0) continue;
    const nl = l - decay;
    life[idx] = nl;
    if (nl <= 0.02 || occ[idx] >= 0) continue;
    const i = idx % R.cols;
    const j = (idx / R.cols) | 0;
    if (!claimGlyph((i + 0.5) * R.cell, (j + 0.5) * R.cell)) continue;
    const tc = idx * 3;
    ALPHA_IO[0] = nl * 0.55;
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(R.tCol[tc] | 0, R.tCol[tc + 1] | 0, R.tCol[tc + 2] | 0);
    ctx.fillText(trailChars[R.tChar[idx] % trailChars.length], GCELL.x, GCELL.y);
  }
  ctx.globalAlpha = 1;

  const gNums = glyphStore.nums;
  const gChars = glyphStore.chars;
  const gN = glyphStore.n;
  R.gstamp++;
  // front to back: the nearest character wins its cell
  for (let g = gN - 1; g >= 0; g--) {
    const o = g * 7;
    const i = gNums[o];
    const j = gNums[o + 1];
    const order = gNums[o + 2];
    if (occ[j * R.cols + i] > order) continue;
    if (!claimGlyph((i + 0.5) * R.cell, (j + 0.5) * R.cell)) continue;
    ALPHA_IO[0] = gNums[o + 6];
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(clamp(gNums[o + 3] | 0, 0, 255), clamp(gNums[o + 4] | 0, 0, 255), clamp(gNums[o + 5] | 0, 0, 255));
    ctx.fillText(gChars[g], GCELL.x, GCELL.y);
  }
  ctx.globalAlpha = 1;

  drawRipples(half);

  // out-of-focus foreground animals
  bctx.clearRect(0, 0, R.W, R.H);
  if (bokehs.length) {
    R.bbuf.fill(0);
    for (let i = 0; i < bokehs.length; i++) if (!bokehs[i].back) rasterize(bokehs[i], 0, R.bbuf, true);
    R.bloCtx.putImageData(R.bimg, 0, 0);
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(R.blo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  }
}

// far animals: drawn small and dim at cell resolution, blurred there (cheap),
// then smoothed further by the upscale, behind everything else
function drawFarLayer() {
  let any = false;
  for (let i = 0; i < bokehs.length; i++) {
    const b = bokehs[i];
    if (!b.back) continue;
    if (!any) R.kbuf.fill(0);
    any = true;
    rasterize(b, 0, R.kbuf, true);
  }
  if (!any) return;
  R.kloCtx.putImageData(R.kimg, 0, 0);
  const g = R.kblurCtx;
  g.clearRect(0, 0, R.cols, R.rows);
  g.filter = "blur(1.3px)";
  g.drawImage(R.klo, 0, 0);
  g.filter = "none";
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(R.kblur, 0, 0, R.cols * R.cell, R.rows * R.cell);
}

// pellets float on the surface, so they sit above the koi
const FOOD = [226, 140, 66];

const FOOD_HI = [255, 214, 150];

function drawFood() {
  for (let fi = 0; fi < foods.length; fi++) {
    const f = foods[fi];
    const i = Math.floor(f.x / R.cell);
    const j = Math.floor(f.y / R.cell);
    if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
    const pop = clamp(f.age / 0.18, 0, 1);
    const a = pop * clamp((f.life - f.age) / 2.5, 0, 1);
    if (a <= 0.02) continue;
    // a warm crumb in a tiny halo, rocking on the water
    fxGlow(f.x, f.y, 1.9, FOOD, a * 0.35);
    fxSeg(f.x, f.y, f.x, f.y, 0.62, FOOD, a);
    fxCell(i, j, FOOD_HI, a, true);
  }
}

function drawRipples(half) {
  for (let ri = 0; ri < ripples.length; ri++) {
    const rp = ripples[ri];
    const p = clamp(rp.age / rp.dur, 0, 1);
    const radius = 0.6 + rp.maxR * (1 - Math.pow(1 - p, 2.2));
    const alpha = Math.pow(1 - p, 1.3) * 0.8;
    if (alpha <= 0.02) continue;
    const n = Math.max(8, Math.ceil(TAU * radius * 1.15));
    R.gstamp++;
    ALPHA_IO[0] = alpha;
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(rp.color[0] | 0, rp.color[1] | 0, rp.color[2] | 0);
    for (let q = 0; q < n; q++) {
      const a = (q / n) * TAU;
      if (!claimGlyph(rp.x + Math.cos(a) * radius * R.gp, rp.y + Math.sin(a) * radius * R.gp)) continue;
      ctx.fillText(rp.chars[q % rp.chars.length], GCELL.x, GCELL.y);
    }
  }
  ctx.globalAlpha = 1;
}

const NIGHT_TINT = [0.92, 0.95, 1.06];

const LIGHT_KEYS = [
  // [hour, colour multipliers, how much it is night]
  [0, NIGHT_TINT, 1],
  [4.5, NIGHT_TINT, 1],
  [6.5, [1.08, 0.9, 0.92], 0.3],
  [8.5, [1, 1, 1], 0],
  [16.5, [1, 1, 1], 0],
  [18.5, [1.1, 0.9, 0.76], 0.25],
  [20.5, [0.88, 0.86, 1.02], 0.75],
  [22, NIGHT_TINT, 1],
  [24, NIGHT_TINT, 1],
];

const light = { r: 1, g: 1, b: 1, night: 0 };

let hourOverride = null;

 // set from the console (e.g. 21.5) to preview another time of day
function updateLight(now = new Date()) {
  if (!settings.daylight) {
    light.r = light.g = light.b = 1;
    light.night = 0;
    return;
  }
  const h = hourOverride ?? now.getHours() + now.getMinutes() / 60;
  let k = 1;
  while (k < LIGHT_KEYS.length - 1 && LIGHT_KEYS[k][0] <= h) k++;
  const [h0, c0, n0] = LIGHT_KEYS[k - 1];
  const [h1, c1, n1] = LIGHT_KEYS[k];
  const x = clamp((h - h0) / (h1 - h0 || 1), 0, 1);
  const s = x * x * (3 - 2 * x);
  light.r = lerp(c0[0], c1[0], s);
  light.g = lerp(c0[1], c1[1], s);
  light.b = lerp(c0[2], c1[2], s);
  light.night = lerp(n0, n1, s);
}

// cells that have not settled yet during a cross-fade flicker through these
const SCRAMBLE = "#%&*+=:-.";

let scenes = [];

 // { S, id, st, fade, leaving, seed }
const SC = { fade: 1, seed: 0, top: false, tick: 0 };

const sceneInkStore = makeFlatStore(2048);

 // [i, j, r, g, b, a, top] + chars
function addScene(id, fade = 0) {
  const S = SCENES[id];
  if (!S) return;
  scenes.push({ S, id, st: null, fade, leaving: false, seed: (seedCounter++ * 2654435761) >>> 16 });
}

function unsettled(i, j) {
  return SC.fade < 1 && hash2(i, j, SC.seed) > SC.fade;
}

// a character in the scenery
function ink(i, j, ch, c, a) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  a *= Math.min(1, SC.fade * 1.6);
  if (a <= 0.012) return;
  if (unsettled(i, j)) ch = SCRAMBLE[(hash2(i, j, SC.seed + SC.tick) * SCRAMBLE.length) | 0];
  if (sceneInkStore.n >= sceneInkStore.cap) growFlatStore(sceneInkStore);
  const q = sceneInkStore.n++;
  const o = q * 7;
  const n = sceneInkStore.nums;
  n[o] = i;
  n[o + 1] = j;
  n[o + 2] = c[0] * light.r;
  n[o + 3] = c[1] * light.g;
  n[o + 4] = c[2] * light.b;
  n[o + 5] = a;
  n[o + 6] = SC.top ? 1 : 0;
  sceneInkStore.chars[q] = ch;
}

// a filled cell in the scenery
function paint(i, j, c, a) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) return;
  if (unsettled(i, j)) return ink(i, j, "#", c, a);
  a *= SC.fade;
  if (a <= 0.01) return;
  const idx = j * R.cols + i;
  const p = R.buf[idx] || BG_PACKED;
  const r = clamp(lerp(p & 255, c[0] * light.r, a), 0, 255) | 0;
  const g = clamp(lerp((p >>> 8) & 255, c[1] * light.g, a), 0, 255) | 0;
  const b = clamp(lerp((p >>> 16) & 255, c[2] * light.b, a), 0, 255) | 0;
  R.buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
  if (SC.top && a > 0.5) R.occ[idx] = 32000; // hides trails and glyphs underneath
}

let PEN = paint;

let LAYER = null;

 // premultiplied r, g, b of the backdrop being painted
let LW = 0;

let LH = 0;

function lay(i, j, c, a) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= LW || j >= LH || a <= 0) return;
  if (a > 1) a = 1;
  if (MASK !== null && a > 0.5) MASK[j * LW + i] = SOLID;
  const o = (j * LW + i) * 3;
  LAYER[o] += (c[0] - LAYER[o]) * a;
  LAYER[o + 1] += (c[1] - LAYER[o + 1]) * a;
  LAYER[o + 2] += (c[2] - LAYER[o + 2]) * a;
}

function bake(st, draw) {
  LW = st.cols;
  LH = st.rows;
  LAYER = st.base = new Float32Array(LW * LH * 3);
  PEN = lay;
  try {
    draw(LW, LH, R.u);
  } finally {
    PEN = paint;
    LAYER = null;
  }
  st.px = new Uint32Array(LW * LH);
  st.lit = -1;
}

function drawBase(st) {
  const px = st.px;
  if (!px) return;
  const key = light.r * 1e6 + light.g * 1e3 + light.b;
  if (st.lit !== key) {
    st.lit = key;
    const b = st.base;
    for (let k = 0, o = 0; k < px.length; k++, o += 3) {
      // a little dither keeps the dark gradients smooth
      const d = hash2(k, 7, 3);
      const r = Math.min(255, b[o] * light.r + d) | 0;
      const g = Math.min(255, b[o + 1] * light.g + d) | 0;
      const l = Math.min(255, b[o + 2] * light.b + d) | 0;
      px[k] = r + g + l < 5 ? 0 : ((255 << 24) | (l << 16) | (g << 8) | r) >>> 0;
    }
  }
  const buf = R.buf;
  const n = Math.min(px.length, buf.length);
  if (SC.fade >= 1) {
    for (let k = 0; k < n; k++) if (px[k]) buf[k] = px[k];
    return;
  }
  // dissolves in, cell by cell
  const f = SC.fade;
  for (let k = 0; k < n; k++) if (px[k] && hash2(k, SC.seed, 5) < f) buf[k] = px[k];
}

const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

const SEG_C = [0, 0, 0];

// a tapering stroke
function seg(x0, y0, x1, y1, w0, w1, c0, c1, a) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = dx * dx + dy * dy || 1;
  const m = Math.max(w0, w1, 0.5);
  const jb = Math.max(y0, y1) + m;
  const ib = Math.max(x0, x1) + m;
  for (let j = Math.floor(Math.min(y0, y1) - m); j <= jb; j++) {
    for (let i = Math.floor(Math.min(x0, x1) - m); i <= ib; i++) {
      const px = i + 0.5 - x0;
      const py = j + 0.5 - y0;
      const t = clamp((px * dx + py * dy) / L, 0, 1);
      const w = Math.max(0.5, w0 + (w1 - w0) * t);
      if (sq(px - dx * t) + sq(py - dy * t) <= w * w) PEN(i, j, mixInto(SEG_C, c0, c1, t), a);
    }
  }
}

function disc(x, y, rx, ry, c, a, hi) {
  for (let j = Math.floor(y - ry); j <= y + ry; j++) {
    for (let i = Math.floor(x - rx); i <= x + rx; i++) {
      const dx = (i + 0.5 - x) / rx;
      const dy = (j + 0.5 - y) / ry;
      const d = dx * dx + dy * dy;
      if (d < 1) PEN(i, j, hi ? mixInto(SEG_C, c, hi, clamp(0.35 - (dx + dy * 1.4) * 0.5, 0, 1)) : c, a);
    }
  }
}

// stones, rounded, lit from above, mossy or bare
function boulder(x, y, rx, ry, c, hi, moss, seed) {
  for (let j = Math.floor(y - ry * 1.1); j <= Math.min(LH - 1, y + ry); j++) {
    for (let i = Math.floor(x - rx * 1.1); i <= x + rx * 1.1; i++) {
      const dx = (i + 0.5 - x) / rx;
      const dy = (j + 0.5 - y) / ry;
      const e = 0.88 + 0.24 * vnoise(dx * 1.6 + 7, dy * 1.6 + 7, seed);
      const d = hypot2(dx, dy) / e;
      if (d > 1) continue;
      const lit = clamp(-dy * 0.7 - dx * 0.25 + 0.15 + 0.35 * (vnoise((i / R.u) * 0.6, (j / R.u) * 0.6, seed + 1) - 0.5), 0, 1);
      if (moss && dy < -0.12 - 0.5 * vnoise(i * 0.3, 1, seed + 3) + 0.15) lay(i, j, mixInto(SEG_C, moss[0], moss[1], lit), 1);
      else lay(i, j, mixInto(SEG_C, c, hi, lit * lit), 1);
    }
  }
}

// the net of light that waves throw: bright threads between dark cells
function caustics(x, y, t, s) {
  const a = vnoise(x + t * 0.22, y + t * 0.1, s) - vnoise(x * 1.1 - t * 0.17, y * 1.1 + 3 - t * 0.13, s + 1);
  const k = 1 - Math.abs(a) * 5.5;
  return k > 0 ? k * k : 0;
}

// rings opening on still water. rate in rings/s, size in units
function rings(st, t, dt, rate, size, c, a) {
  if (!st.rings) st.rings = [];
  if (Math.random() < dt * rate) st.rings.push({ x: rand(0, st.cols), y: rand(0, st.rows), born: t, R: rand(0.5, 1) * size * R.u });
  for (let q = st.rings.length - 1; q >= 0; q--) {
    const g = st.rings[q];
    const p = (t - g.born) / 2.8;
    if (p > 1 || p < 0) {
      st.rings.splice(q, 1);
      continue;
    }
    for (let k = 0; k < 2; k++) {
      const r = g.R * (1 - Math.pow(1 - p, 2)) * (k ? 0.55 : 1) + 0.5;
      const n = Math.ceil(TAU * r);
      for (let m = 0; m < n; m++) paint(g.x + Math.cos((m / n) * TAU) * r, g.y + Math.sin((m / n) * TAU) * r, c, a * (1 - p) * (k ? 0.5 : 1));
    }
    if (p < 0.12) paint(g.x, g.y, WHITE, 0.8);
  }
}

 // the lit scene on screen
let MASK = null;

let SOLID = 0;

// finishes a sample: dims it in the shade, warms it in a beam, and lets the net of
// light from the waves wander over whatever faces up (`top` 0..1)
function shine(e, u, v, top) {
  const s = e.sun === undefined ? 0.5 : e.sun;
  const net = top > 0.05 ? caustics(u * 0.36 + (e.seed % 40), v * 0.36, e.time * 1.5, 23) * top : 0;
  const k = 0.66 + 0.56 * s + 0.7 * net * (0.25 + s);
  const g = 12 * net * s;
  out.r = out.r * k + g;
  out.g = out.g * k + g * 1.05;
  out.b = out.b * k + g * 0.9;
  // never burnt out: past a point the light only warms the colour
  const m = Math.max(out.r, out.g, out.b);
  if (m > 236) {
    const q = (236 + (m - 236) * 0.16) / m;
    out.r *= q;
    out.g *= q;
    out.b *= q;
  }
  return true;
}

// cells of stones or scales: distance to the nearest centre, to the next, and whose it is
const WORLEY = { a: 0, b: 0, id: 0, x: 0, y: 0 };

function worley(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  WORLEY.a = WORLEY.b = 9;
  for (let n = -1; n < 2; n++) for (let m = -1; m < 2; m++) {
    const h = hash2(xi + m, yi + n, seed);
    const dx = xi + m + 0.15 + 0.7 * h - x;
    const dy = yi + n + 0.15 + 0.7 * hash2(xi + m, yi + n, seed + 1) - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < WORLEY.a) {
      WORLEY.b = WORLEY.a;
      WORLEY.a = d;
      WORLEY.id = h;
      WORLEY.x = dx;
      WORLEY.y = dy;
    } else if (d < WORLEY.b) WORLEY.b = d;
  }
  return WORLEY;
}

// a second still picture that lies over the animals (leaves they pass under, a
// branch across the view); only what was drawn on it shows
function bakeTop(st, draw) {
  st.top = { cols: st.cols, rows: st.rows };
  bake(st.top, draw);
}

function drawTop(st) {
  const T = st.top;
  drawBase(T);
  if (SC.fade < 1) return;
  const px = T.px;
  const n = Math.min(px.length, R.occ.length);
  for (let k = 0; k < n; k++) if (px[k]) R.occ[k] = 32000;
}

// light falling through leaves: soft moving patches, kept on a coarse grid
const DAP = 4;

function dappleTick(st, t, size, lo, hi, seed) {
  const w = (st.dw = Math.ceil(st.cols / DAP) + 2);
  const h = Math.ceil(st.rows / DAP) + 2;
  if (!st.dap || st.dap.length !== w * h) st.dap = new Float32Array(w * h);
  const f = DAP / R.u / size;
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) {
    const n = 0.64 * vnoise(i * f + 0.35 * Math.sin(t * 0.21) + 20, j * f + t * 0.03 + 20, seed) + 0.36 * vnoise(i * f * 2.7 + 20 + 0.3 * Math.sin(t * 0.37), j * f * 2.7 + 20 - t * 0.05, seed + 1);
    st.dap[q] = smooth(lo, hi, n);
  }
}

function dappleAt(st, i, j) {
  if (!st.dap || i < 0 || j < 0 || i >= st.cols || j >= st.rows) return 0;
  const x = i / DAP;
  const y = j / DAP;
  const a = x | 0;
  const b = y | 0;
  const fx = x - a;
  const fy = y - b;
  const q = b * st.dw + a;
  const D = st.dap;
  return (D[q] * (1 - fx) + D[q + 1] * fx) * (1 - fy) + (D[q + st.dw] * (1 - fx) + D[q + st.dw + 1] * fx) * fy;
}

const POND_RING = [110, 180, 220];

const POND_LIGHT = [196, 240, 206];

const POND_NET = [150, 226, 214];

const POND_SHADOW = [1, 6, 12];

const MAPLES = [
  [[120, 12, 24], [255, 82, 44]],
  [[140, 34, 14], [255, 146, 50]],
  [[96, 8, 34], [232, 44, 58]],
];

// a Japanese maple leaf: seven pointed fingers
const MAPLE_TIPS = [0, 0.62, -0.62, 1.24, -1.24, 1.98, -1.98];

const MAPLE_LEN = [1, 0.92, 0.92, 0.74, 0.74, 0.42, 0.42];

function mapleLeaf(x, y, r, ang, C, l, a) {
  for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
    const dx = i + 0.5 - x;
    const dy = j + 0.5 - y;
    const d = hypot2(dx, dy) / r;
    if (d > 1) continue;
    const an = angleDiff(Math.atan2(dy, dx), ang);
    let on = d < 0.24;
    let rib = false;
    for (let q = 0; q < 7 && !on; q++) {
      const o = Math.abs(angleDiff(an, MAPLE_TIPS[q]));
      const s = d / MAPLE_LEN[q];
      if (s < 1 && o * d < 0.17 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + s * 0.8)), 0.8)) {
        on = true;
        rib = o * d * r < 0.5 && s < 0.8;
      }
    }
    if (on) PEN(i, j, mixInto(SEG_C, C[0], C[1], clamp(l * (rib ? 1.25 : 0.8) + 0.3 * (hash2(i, j, 5) - 0.5) - (dx + dy) / r * 0.12, 0, 1)), a);
  }
}

// a lily pad lit from above: raised rim, radiating veins, a wet shine
function pondPad(x, y, r, notch, seed, C, l) {
  for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) {
    const dx = i + 0.5 - x;
    const dy = j + 0.5 - y;
    const an = Math.atan2(dy, dx);
    const d = hypot2(dx, dy) / (r * (1 + 0.03 * Math.sin(an * 4 + seed) + 0.018 * Math.sin(an * 9 + seed)));
    const no = Math.abs(angleDiff(an, notch));
    if (d > 1 || (d > 0.08 && no < 0.3 * (1 - d * 0.35))) continue;
    const q = (((an - notch) / TAU) * 17 + 40) % 1;
    const vein = Math.abs(q - 0.5) < 0.5 / (d * r + 0.6) * 0.62 && d > 0.12;
    const n = vnoise((i / R.u) * 0.33 + 20, (j / R.u) * 0.33 + 20, seed & 255);
    let t = 0.34 - (dx + dy * 1.2) / (r * 3.4) + 0.42 * (n - 0.5) + 0.12 * Math.sin((q - 0.25) * TAU);
    if (vein) t += 0.2;
    if (d > 1 - 1.3 / r) t += dx + dy < 0 ? 0.45 : -0.2;
    mixInto(SEG_C, C[0], C[1], clamp(t * l, 0, 1));
    if (n > 0.76 && d < 0.8) mixInto(SEG_C, SEG_C, C[2], (n - 0.76) * 2.6 * l);
    lay(i, j, SEG_C, 1);
  }
}

const PAD_TONES = [
  [[6, 34, 30], [86, 168, 82], [220, 244, 190]],
  [[8, 40, 40], [58, 146, 104], [200, 246, 214]],
  [[40, 26, 26], [150, 112, 62], [240, 214, 160]],
];

// a water lily: pointed petals in four rows, light gathering in the cup
function waterLily(x, y, r, ang, C) {
  for (let k = 0; k < 4; k++) {
    const rr = r * (1 - k * 0.2);
    const n = 9 - k;
    for (let q = 0; q < n; q++) {
      const a = ang + ((q + (k & 1) * 0.5) / n) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const s = clamp(0.6 - (ca + sa) * 0.3, 0.25, 1); // the side toward the light
      const m = mix(C[0], C[1], clamp(0.12 + k * 0.24 + s * 0.25, 0, 1));
      seg(x + ca * rr * 0.15, y + sa * rr * 0.15, x + ca * rr * 0.6, y + sa * rr * 0.6, rr * 0.1, rr * 0.2, mix(C[0], POND_SHADOW, 0.35), m, 1);
      seg(x + ca * rr * 0.6, y + sa * rr * 0.6, x + ca * rr, y + sa * rr, rr * 0.2, 0.3, m, mix(m, C[1], s), 1);
    }
  }
  disc(x, y, r * 0.2, r * 0.2, C[2], 1, WHITE);
}

const SCENES = {
  // the last hour of a summer day: wild flowers against the light, a lone tree on
  // the hill with the sun behind it, pollen in the air
  // an old garden pond in autumn, looked at from the bank: sun sifting through a
  // maple onto the pebbles, koi sliding under the lily pads with their shadows
  koi: {
    init(st) {
      const W = st.cols;
      const H = st.rows;
      const u = R.u;
      const k = (st.k = H / 100);
      const kx = Math.min(k, W / 150);
      const X = (x) => W * 0.5 + x * kx;
      bake(st, () => {
        // the bed: rounded pebbles seen through dark clear water
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
          const x = (i - W * 0.5) / kx;
          const y = j / k;
          const big = vnoise(x * 0.05 + 30, y * 0.05 + 30, 831);
          const s = big > 0.6 ? 0.15 : 0.24;
          const w = worley(x * s + 60, y * s * 1.12 + 60, 833);
          const id = w.id;
          const edge = clamp((w.b - w.a) * 3.2, 0, 1);
          const lit = clamp(0.55 + (w.x + w.y) * 0.75, 0, 1) * edge;
          const c = id < 0.42 ? [58, 84, 96] : id < 0.68 ? [40, 92, 92] : id < 0.86 ? [104, 100, 88] : [126, 82, 62];
          const depth = 0.18 + 0.55 * Math.exp(-sq((x + 6) / 56) - sq((y - 46) / 40)) - 0.1 * (vnoise(x * 0.03 + 9, y * 0.03 + 9, 835) - 0.3);
          const f = Math.max(0, depth) * (0.18 + 0.82 * lit) * (0.8 + 0.4 * hash2(Math.floor(id * 999), 3, 7));
          lay(i, j, [c[0] * f * 0.72 + 1, c[1] * f + 3 * depth, c[2] * f * 1.06 + 7 * depth], 1);
        }
        st.bed = LAYER;
      });
      const pads = (st.pads = []);
      const put = (x, y, r) => pads.push({ x: X(x), y: y * k, r: r * k, notch: rand(0, TAU), seed: (Math.random() * 1e6) | 0, c: PAD_TONES[Math.random() < 0.14 ? 2 : (Math.random() * 2) | 0] });
      const half = W / kx / 2;
      // rafts of pads: a big one on the lower right, a smaller one up on the left
      for (const [cx, cy, n, sp, r0, r1] of [[half - 16, 80, 15, 27, 5, 11], [-half + 14, 14, 9, 22, 4, 9], [-half + 24, 96, 5, 17, 4, 8]]) {
        for (let q = 0, tries = 0; q < n && tries < 300; tries++) {
          const r = rand(r0, r1);
          const a = rand(0, TAU);
          const d = sp * Math.sqrt(Math.random());
          const x = cx + Math.cos(a) * d * 1.25;
          const y = cy + Math.sin(a) * d * 0.8;
          if (pads.some((p) => Math.hypot(p.x - X(x), p.y - y * k) < (p.r + r * k) * 0.93)) continue;
          put(x, y, r);
          q++;
        }
      }
      bakeTop(st, () => {
        const lily = [[[206, 74, 126], [255, 226, 236], [255, 208, 84]], [[190, 176, 206], [255, 252, 246], [255, 206, 84]]];
        for (const p of pads) {
          const l = 0.75 + 0.45 * Math.exp(-sq((p.x - X(-4)) / (70 * k)));
          pondPad(p.x, p.y, p.r, p.notch, p.seed, p.c, l);
        }
        const big = pads.slice().sort((a, b) => b.r - a.r).slice(0, 5);
        for (const [q, p] of big.entries()) waterLily(p.x - Math.cos(p.notch) * p.r * 0.35, p.y - Math.sin(p.notch) * p.r * 0.35, rand(4.2, 5.8) * k, rand(0, TAU), lily[q % 3 === 2 ? 1 : 0]);
        // the bank: mossy stones along the lower left
        for (let q = 0; q < 13; q++) {
          const a = q / 12;
          const r = rand(4, 9) * k;
          boulder(X(-half - 3 + a * 34 + rand(-2, 2)), (74 + 30 * Math.pow(a, 0.6) + rand(-1, 3)) * k, r * 1.35, r, [8, 14, 20], [92, 108, 112], q % 3 ? null : [[10, 36, 26], [84, 122, 62]], 840 + q);
        }
        // a maple leaning in from the upper right
        const bark = [22, 12, 18];
        const twigs = [];
        const grow = (x, y, an, len, w, d) => {
          const x1 = x + Math.cos(an) * len;
          const y1 = y + Math.sin(an) * len;
          seg(x, y, x1, y1, w, w * 0.7, bark, [58, 34, 32], 1);
          twigs.push([x1, y1]);
          if (d < 1) return;
          grow(x1, y1, an + rand(0.2, 0.7), len * rand(0.62, 0.84), w * 0.66, d - 1);
          grow(x1, y1, an - rand(0.2, 0.7), len * rand(0.62, 0.84), w * 0.66, d - 1);
        };
        grow(X(half + 9), -7 * k, 2.72, 17 * k, 1.5 * k, 4);
        for (const [x, y] of twigs) for (let q = 0; q < 4; q++) {
          const lx = x + rand(-5, 5) * k;
          const ly = y + rand(-4, 4.5) * k;
          mapleLeaf(lx, ly, rand(2.6, 4.2) * k, rand(0.4, 2.6), pick(MAPLES), clamp(1.5 * vnoise((lx / k) * 0.12 + 50, (ly / k) * 0.12 + 50, 837) - 0.12 + rand(-0.18, 0.18), 0, 1), 1);
        }
      });
      st.leaves = [];
      for (let q = 0; q < 13; q++) st.leaves.push({ x: rand(0, W), y: rand(0, H), a: rand(0, TAU), r: rand(2, 3.4) * k, v: rand(0.5, 1.1), c: pick(MAPLES), w: rand(-0.12, 0.12) });
    },
    under(st, t, dt) {
      drawBase(st);
      const W = st.cols;
      const H = st.rows;
      const k = st.k;
      dappleTick(st, t, 13 * k / R.u, 0.5, 0.68, 841);
      // sunlight on the bottom: patches between the leaves, veined by the ripples
      const B = st.base;
      const inv = 1 / R.u;
      for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q++) {
        const d = dappleAt(st, i, j);
        if (d < 0.04) continue;
        const n = caustics(i * inv * 0.15, j * inv * 0.15, t * 0.9, 97);
        const b = B[q * 3 + 1];
        const a = d * (0.05 + b * 0.0052 + n * (0.16 + b * 0.0085));
        if (a > 0.015) paint(i, j, n > 0.25 ? POND_NET : POND_LIGHT, Math.min(0.75, a));
      }
      // shadows on the bottom: the fish, then what floats
      for (const e of entities) {
        if (e.A.id !== "koi") continue;
        const z = scaleFor(e) * R.cell;
        const ox = (2.6 * z) / R.cell;
        let px = 0;
        let py = 0;
        for (let q = 0; q < 7; q++) {
          const p = spritePoint(e, 7 - q * 3.4, 0);
          const x = p.x / R.cell + ox;
          const y = p.y / R.cell + ox * 1.5;
          const w = ((q < 5 ? [1.4, 2.7, 2.7, 1.9, 1.1][q] : 1.7) * z) / R.cell;
          if (q) seg(px, py, x, y, w, w, POND_SHADOW, POND_SHADOW, 0.34 * e.fade);
          px = x;
          py = y;
        }
      }
      for (const p of st.pads) disc(p.x + 2.4 * k, p.y + 3.6 * k, p.r, p.r, POND_SHADOW, 0.5);
      for (const p of st.leaves) {
        p.x += p.v * R.u * dt;
        p.y += p.v * 0.3 * R.u * dt;
        p.a += p.w * dt;
        if (p.x > W + 5 * k) p.x = -5 * k;
        if (p.y > H + 5 * k) p.y = -5 * k;
        disc(p.x + 1.8 * k, p.y + 2.8 * k, p.r * 0.7, p.r * 0.7, POND_SHADOW, 0.42);
      }
    },
    over(st, t, dt) {
      const k = st.k;
      for (const p of st.leaves) mapleLeaf(p.x + Math.sin(t * 0.5 + p.r) * 0.6 * k, p.y, p.r, p.a, p.c, 0.35 + 0.55 * dappleAt(st, p.x, p.y), 0.96);
      rings(st, t, dt || 1 / 60, 0.45, 9, POND_RING, 0.26);
      drawTop(st);
    },
  },

  // the great rising: on moonless nights the whole swarm drifts up out of a canyon
  // where everything that lives makes its own light
  // daybreak on a marsh: the sun just over the trees, mist lying on still water,
  // reeds against the light and a spider's web strung with dew
  // a jungle pool in warm rain at night: moonlight dripping through the canopy onto
  // giant lily trays, every drop opening a ring of silver
  // winter morning, after an old woodblock print: a vermilion sun, a white mountain
  // in the mist, snow on the pines and not a sound
  // the edge of a reef: a wall of coral on one side, open blue on the other, and the
  // midday sun raining through; far off, another school turning like a mirror
  // the old forest by moonlight, seen from the sky: a river of tarnished silver, fog
  // caught in the treetops, and a ring of stones where a blue fire never goes out
  // dark fantasy: a blood moon behind a fortress of needles on its cliff, a broken
  // arch to a lone tower, and an aqueduct walking off through the red mist
  // open ocean from far below: the whole sky squeezed into one bright window
  // overhead, the hull of a small boat crossing it, and nothing beneath but blue
  // a drowned temple under a hole in the roof of a cave: one great shaft of day
  // falls on its steps, a stone face watches from the moss
  // a cloud forest gorge: water falling through three terraces, sun pouring in over
  // the rim, a rainbow standing in the spray and flowers crowding every ledge
  // cosmic horror: an eye as large as the wreck it has come to look at, a hill of
  // red flesh fading into green water, and one diver with a lamp
  // under the Antarctic ice: the sun comes down through one wide hole in the pack,
  // blue facets glow around it, penguins dive in from above
  // a sun breaking through a canyon of burning clouds, and the line of light that
  // falls from it. The phoenix itself hangs in the middle, in front of the disc
  // a seagrass meadow late in the day: low golden light coming through the blades,
  // every edge on fire, and black grass close to the eye
  // midsummer night in a forest older than anyone: moonlight slanting between the
  // trunks, a stream full of reflections, and lanterns waking up all the way back
  // a lagoon seen through a great arch of rock: sun on white sand, light rippling
  // over everything, gardens of coral in the shade
  };

function drawScenes(over, dt) {
  SC.tick = (simTime * 14) | 0;
  SC.top = over;
  for (const s of scenes) {
    if (s.fade <= 0) continue;
    if (!s.st || s.st.cols !== R.cols || s.st.rows !== R.rows) {
      s.st = { cols: R.cols, rows: R.rows };
      s.S.init(s.st);
    }
    SC.fade = s.fade;
    SC.seed = s.seed;
    const fn = over ? s.S.over : s.S.under;
    if (fn) fn(s.st, simTime, dt);
  }
}

function drawSceneInk(half) {
  const occ = R.occ;
  const sNums = sceneInkStore.nums;
  const sChars = sceneInkStore.chars;
  const sN = sceneInkStore.n;
  R.gstamp++;
  for (let g = 0; g < sN; g++) {
    const o = g * 7;
    const i = sNums[o];
    const j = sNums[o + 1];
    if (!sNums[o + 6] && occ[j * R.cols + i] >= 0) continue;
    if (!claimGlyph((i + 0.5) * R.cell, (j + 0.5) * R.cell)) continue;
    ALPHA_IO[0] = sNums[o + 5];
    alpha3s();
    ctx.globalAlpha = ALPHA_IO[1];
    ctx.fillStyle = rgbCss(clamp(sNums[o + 2], 0, 255) | 0, clamp(sNums[o + 3], 0, 255) | 0, clamp(sNums[o + 4], 0, 255) | 0);
    ctx.fillText(sChars[g], GCELL.x, GCELL.y);
  }
  ctx.globalAlpha = 1;
}

const applySettings = (s = {}) => {
  for (const key of ["density", "speed", "size"]) if (Number.isFinite(s[key])) settings[key] = clamp(s[key], 0.2, 3);
};
applySettings(env.settings);
current = "koi";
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
  },
});
