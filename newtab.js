"use strict";

/* =========================================================================
   ASCII Animals New Tab
   Animals are procedural shapes sampled onto a coarse cell grid. Solid parts
   become tinted square cells, wispy parts (tentacles, antennae, trails)
   become monospace glyphs.
   ========================================================================= */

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

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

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

function glyph(chars, c, a = 1, k = 1) {
  out.r = c[0] * k;
  out.g = c[1] * k;
  out.b = c[2] * k;
  out.a = a;
  out.ch = chars;
  out.shine = 0;
  return true;
}

const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const WHITE = [240, 244, 255];

/* =========================================================================
   Animals
   Each sampler works in sprite units: +u points the way the animal faces,
   v is lateral. `prep` runs once per frame per animal.
   ========================================================================= */

const ANIMALS = [
  {
    id: "butterflies",
    label: "Butterfly",
    swatch: [50, 135, 255],
    radius: 10,
    count: 14,
    speed: 5.2,
    turn: 3.2,
    phaseRate: 9,
    mode: "flow",
    hoverShy: true,
    direction: 30,
    spread: 0.3,
    trail: { chars: ".'`·", color: [90, 150, 255], life: 1.1, at: [[-4, 0]] },
    variants: [
      { wing: [50, 135, 255], inner: [24, 64, 170], edge: [12, 22, 56] },
      { wing: [92, 176, 255], inner: [38, 92, 200], edge: [16, 30, 70] },
      { wing: [42, 96, 236], inner: [20, 46, 140], edge: [10, 15, 46] },
    ],
    prep(e) {
      const c = 0.5 + 0.5 * Math.cos(e.phase);
      e.f = 0.14 + 0.86 * Math.pow(c, 0.75);
    },
    wobble(e, t) {
      return 0.55 * Math.sin(t * 1.7 + e.seed * 5) + 0.25 * Math.sin(t * 3.3 + e.seed);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (ell(u, v, 5.0, 0, 1.15, 1.0) < 1) return hit([30, 40, 72]);
      if (av < 0.7 && u > -5.2 && u < 4.4) return hit([38, 50, 88]);
      if (u > 5.8 && u < 9.3) {
        const cv = 0.45 + (u - 5.8) * 0.5;
        if (Math.abs(av - cv) < 0.5) return glyph(u > 8.4 ? "o" : ".", [150, 180, 240], 0.9);
      }
      if (av < 0.6) return false;
      const w = (av - 0.6) / e.f;
      const d1 = sq((u - 0.8 - 0.42 * w) / 3.7) + sq((w - 4.4) / 4.7);
      const d2 = sq((u + 3.1 + 0.15 * w) / 3.1) + sq((w - 3.3) / 3.7);
      const d = Math.min(d1, d2);
      if (d >= 1) return false;
      const shade = 0.58 + 0.42 * e.f;
      if (d > 0.7) {
        if (vnoise(u * 1.1 + 3, w * 1.1, e.seed) > 0.7) return hit(WHITE, 1, 0, shade);
        return hit(P.edge, 1, 0, shade);
      }
      const c = w < 1.3 ? P.inner : mix(P.inner, P.wing, clamp((w - 1.3) / 2.4, 0, 1));
      return hit(c, 1, 0.35, shade);
    },
  },
  {
    id: "koi",
    label: "Koi",
    swatch: [244, 196, 44],
    radius: 13,
    count: 12,
    speed: 4.4,
    turn: 1.1,
    phaseRate: 5,
    mode: "wander",
    feeds: true,
    retarget: [2.5, 6],
    direction: 0,
    spread: 0.9,
    trail: { chars: "~-~=", color: [150, 175, 210], life: 1.8, at: [[-10, 0]] },
    variants: [
      { base: [236, 232, 226], patch: [214, 48, 36], thr: 0.5 },
      { base: [236, 232, 226], patch: [205, 45, 35], thr: 0.55, dark: [30, 30, 34] },
      { base: [244, 196, 44], patch: [250, 150, 30], thr: 0.72 },
      { base: [240, 118, 38], patch: [255, 172, 72], thr: 0.68 },
      { base: [214, 220, 228], patch: [176, 186, 202], thr: 0.6 },
    ],
    prep(e, sway) {
      e.amp = 1.3 * (0.35 + sway);
    },
    sample(u, v, e) {
      if (u < -12.6 || u > 8.4) return false;
      const P = e.pal;
      const tw = clamp((8 - u) / 20, 0, 1);
      const vv = v - e.amp * Math.sin(e.phase - u * 0.34) * tw * tw * 1.6;
      const av = Math.abs(vv);
      let hw = 0;
      if (u > 3.6) hw = 3.0 * Math.sqrt(Math.max(0, 1 - sq((u - 3.6) / 4.7)));
      else if (u > -8) hw = 0.75 + 2.25 * Math.pow((u + 8) / 11.6, 1.25);
      if (av < hw) {
        if (u > 5.5 && u < 6.9 && av > hw - 1.15 && av < hw - 0.2) return hit([22, 22, 26]);
        const n = vnoise(u * 0.3 + e.seed * 7, vv * 0.42, e.seed);
        let c = n > P.thr ? P.patch : P.base;
        if (P.dark && vnoise(u * 0.45, vv * 0.5 + 9, e.seed + 3) > 0.68) c = P.dark;
        const k = hw - av < 0.65 ? 0.78 : av < 0.5 ? 1.05 : 1;
        return hit(c, 1, 0.2, k);
      }
      const fin = mix(P.base, WHITE, 0.25);
      if (u > 0.2 && u < 3.4 && ell(u + (av - hw) * 0.45, av, 1.6, hw + 1.1, 1.3, 1.3) < 1) return hit(fin, 0.55);
      if (u <= -7.4) {
        const t = -7.4 - u;
        const fw = 0.55 + t * 0.72;
        if (av < fw && !(t > 3.7 && av < (t - 3.7) * 1.1)) return hit(fin, 0.62);
      }
      return false;
    },
  },
  {
    id: "jellyfish",
    label: "Jellyfish",
    swatch: [232, 56, 182],
    scale: 1.35,
    radius: 17,
    count: 9,
    speed: 3.2,
    turn: 0.6,
    phaseRate: 2.6,
    mode: "flow",
    rippleChars: "°",
    onScare(e) {
      // start a fresh contraction right away
      e.phase = Math.floor(e.phase / TAU) * TAU + TAU + 0.1;
    },
    direction: 0,
    spread: 0.12,
    trail: { chars: "°.o", color: [220, 120, 210], life: 1.4, at: [[-15, -2], [-15, 2]] },
    variants: [
      { bell: [232, 56, 182], core: [255, 172, 230], arm: [240, 112, 202] },
      { bell: [168, 78, 240], core: [226, 182, 255], arm: [190, 122, 250] },
      { bell: [255, 96, 142], core: [255, 192, 208], arm: [255, 132, 172] },
    ],
    prep(e) {
      const c = Math.pow(Math.max(0, Math.sin(e.phase)), 2);
      e.c = c;
      e.Rw = 5.4 * (1 - 0.2 * c);
      e.H = 4.6 * (1 + 0.18 * c);
      e.speedMod = 0.35 + 1.4 * c;
    },
    wobble(e, t) {
      return 0.18 * Math.sin(t * 0.4 + e.seed * 3);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (u >= -0.5) {
        const d = sq(Math.max(u, 0) / e.H) + sq(v / e.Rw);
        if (d < 1) {
          if (u < 0 && ((Math.floor((v + 40) * 0.8) & 1) === 1)) return false;
          const glow = 1 + 0.35 * e.c;
          if (d < 0.32) return hit(P.core, 0.95, 0.2, glow);
          if (d > 0.78) return hit(P.bell, 0.95, 0, 0.72 * glow);
          return hit(P.bell, 0.95, 0.15, glow);
        }
        return false;
      }
      const depth = -u;
      if (depth > 16) return false;
      const armW = 1.5 + 0.5 * Math.sin(e.phase * 0.8 + depth * 0.6);
      if (depth < 8.5 && av < armW * (1 - depth / 12)) return glyph("$§%&", P.arm, 0.95 - depth * 0.05);
      const pull = 1 - 0.12 * e.c;
      for (let k = -4.3; k <= 4.4; k += 2.15) {
        if (Math.abs(k) < 1) continue;
        const cx = k * pull + 0.9 * Math.sin(e.phase * 0.7 + depth * 0.42 + k) * (depth / 12);
        if (Math.abs(v - cx) < 0.6) return glyph("()|:", P.arm, 0.85 * (1 - depth / 16), 0.8);
      }
      return false;
    },
  },
  {
    id: "dragonflies",
    label: "Dragonfly",
    swatch: [50, 220, 120],
    radius: 13,
    count: 11,
    speed: 8,
    turn: 4,
    phaseRate: 38,
    mode: "wander",
    hoverShy: true,
    retarget: [0.8, 2.6],
    direction: 60,
    spread: 0.55,
    trail: { chars: ".·", color: [120, 230, 170], life: 0.9, at: [[-12, 0]] },
    variants: [
      { body: [50, 220, 120], band: [24, 118, 90], eye: [30, 150, 110] },
      { body: [56, 200, 150], band: [20, 96, 80], eye: [24, 130, 100] },
      { body: [62, 170, 255], band: [24, 70, 150], eye: [40, 110, 200] },
    ],
    prep(e, sway, t) {
      e.beat = 0.8 + 0.2 * Math.cos(e.phase);
      const dart = 0.5 + 0.5 * Math.sin(t * 1.3 + e.seed * 9);
      e.speedMod = 0.12 + 1.7 * dart * dart;
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (ell(u, v, 2.6, 0, 1.0, 1.5) < 1) return av > 0.5 ? hit(P.eye) : hit(P.body, 1, 0, 0.8);
      if (ell(u, v, 0.4, 0, 1.9, 1.15) < 1) return hit(P.body, 1, 0.2, 0.9);
      if (u < -1 && u > -12.5 && av < (u > -3 ? 0.62 : 0.5)) {
        return hit(((-u * 0.75) | 0) & 1 ? P.band : P.body, 1, 0.15);
      }
      if (av > 0.6) {
        const w = (av - 0.6) / e.beat;
        for (let k = 0; k < 2; k++) {
          const base = k ? -0.3 : 1.1;
          const tilt = k ? -0.12 : 0.22;
          const len = k ? 5.8 : 6.4;
          const perp = u - base - tilt * w;
          const d = sq((w - len * 0.5 - 0.2) / (len * 0.55)) + sq(perp / 1.15);
          if (d < 1) {
            if (w > len * 0.86 && Math.abs(perp) < 0.6) return hit([70, 84, 98], 0.9);
            return hit([196, 232, 255], d > 0.6 ? 0.55 : 0.38);
          }
        }
      }
      return false;
    },
  },
  {
    id: "frogs",
    label: "Frog",
    swatch: [104, 184, 76],
    radius: 11,
    count: 10,
    speed: 3.4,
    turn: 2,
    phaseRate: 3.2,
    mode: "wander",
    rippleChars: "o°",
    onScare(e) {
      // kick off a leap immediately
      e.phase = Math.floor(e.phase / TAU) * TAU + TAU + 0.05;
    },
    retarget: [2, 5],
    direction: 0,
    spread: 1,
    trail: { chars: "o°.", color: [120, 190, 150], life: 1.5, at: [[-6, 0]] },
    variants: [
      { skin: [104, 184, 76], spot: [52, 110, 40], eye: [196, 224, 112] },
      { skin: [150, 170, 70], spot: [82, 96, 36], eye: [214, 214, 120] },
      { skin: [72, 170, 130], spot: [30, 100, 80], eye: [170, 226, 160] },
    ],
    prep(e) {
      const s = Math.max(0, Math.sin(e.phase));
      e.ext = 0.5 + 0.5 * Math.sin(e.phase - 0.5);
      e.speedMod = 0.08 + 2.6 * s * s * s;
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (ell(u, av, 3.1, 1.85, 1.0, 1.0) < 1) {
        if (ell(u, av, 3.25, 2.0, 0.48, 0.48) < 1) return hit([16, 22, 16]);
        return hit(P.eye);
      }
      const rv = 3.0 * (1 - 0.28 * Math.max(0, (u - 0.4) / 4.6));
      if (ell(u, v, 0.4, 0, 4.6, rv) < 1) {
        if (vnoise(u * 0.55 + 4, v * 0.55, e.seed) > 0.68) return hit(P.spot);
        return hit(P.skin, 1, 0.15, av < 0.6 ? 1.08 : 1);
      }
      const x = e.ext;
      const kx = lerp(-1.2, -5.2, x);
      const ky = lerp(4.8, 3.4, x);
      const fx = lerp(-4.4, -9.8, x);
      const fy = lerp(4.6, 2.9, x);
      if (segDist(u, av, -2.6, 2.0, kx, ky) < 0.95 || segDist(u, av, kx, ky, fx, fy) < 0.7) return hit(P.skin, 1, 0, 0.84);
      if (ell(u, av, fx - 0.6, fy, 1.3, 1.1) < 1) return hit(P.skin, 0.9, 0, 0.72);
      const hx = lerp(3.8, 3.2, x);
      const hy = lerp(4.2, 4.4, x);
      if (segDist(u, av, 2.0, 2.3, hx, hy) < 0.55) return hit(P.skin, 1, 0, 0.84);
      return false;
    },
  },
  {
    id: "cranes",
    label: "Crane",
    swatch: [214, 220, 238],
    scale: 1.15,
    radius: 15,
    count: 8,
    speed: 5.5,
    turn: 0.5,
    phaseRate: 3.4,
    mode: "flow",
    direction: 315,
    spread: 0.12,
    trail: { chars: "'`.", color: [190, 200, 225], life: 1.0, at: [[-9, 0]] },
    variants: [
      { white: [226, 230, 240], black: [44, 46, 54], feather: [78, 82, 96], crown: [222, 42, 42] },
      { white: [214, 220, 238], black: [50, 54, 62], feather: [88, 92, 106], crown: [210, 52, 52] },
      { white: [172, 180, 196], black: [64, 68, 78], feather: [98, 104, 120], crown: [200, 56, 56] },
    ],
    prep(e) {
      e.f = 0.55 + 0.45 * Math.cos(e.phase);
      e.span = 3.5 + 9.5 * e.f;
    },
    wobble(e, t) {
      return 0.08 * Math.sin(t * 0.5 + e.seed * 2);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      if (u > 9.0 && u < 10.8 && av < 0.34) return hit([196, 186, 136]);
      if (ell(u, v, 8.3, 0, 0.95, 0.78) < 1) return u > 8.3 && av < 0.42 ? hit(P.crown) : hit(P.black);
      if (u > 2.3 && u <= 8.3 && av < 0.5) return hit(u > 4.6 ? P.black : P.white);
      if (ell(u, v, -1, 0, 3.8, 1.45) < 1) return hit(P.white, 1, 0.1);
      if (u < -4.4 && u > -6.0 && av < 0.9) return hit(P.black);
      if (u <= -5.6 && u > -10.5 && Math.abs(av - 0.45) < 0.32) return glyph(":|", [130, 130, 136], 0.8);
      if (av >= 1.1 && av < 1.1 + e.span) {
        const w = av - 1.1;
        const s = w / e.span;
        const uf = 1.5 - 1.7 * s - (s > 0.82 ? sq((s - 0.82) * 9) * 0.5 : 0);
        const ub = -2.5 - 1.0 * s + (s > 0.74 ? sq((s - 0.74) * 6.5) : 0);
        if (u < uf && u > ub) {
          if (u - ub < 0.55 && ((w * 1.4) | 0) & 1) return false;
          const shade = 0.72 + 0.28 * e.f;
          if (s > 0.84 || (s < 0.74 && u - ub < (uf - ub) * 0.4)) return hit(P.feather, 1, 0, shade);
          return hit(P.white, 1, 0.1, shade);
        }
      }
      return false;
    },
  },
  {
    id: "dragons",
    label: "Dragon",
    swatch: [222, 92, 40],
    scale: 1.8,
    radius: 35,
    extent: 24, // visible size, without the fire: used to wrap around the screen edges
    keepInView: true, // so few of them that the sky could otherwise sit empty
    backBokeh: true, // blurred dragons far behind, instead of in front
    zRange: [0.72, 1], // always close to the viewer
    count: 3,
    speed: 5,
    turn: 0.45,
    phaseRate: 2.2,
    mode: "flow",
    rippleChars: "*",
    onScare(e) {
      // a startled dragon answers with fire
      if (!(simTime < e.fireEnd)) startFire(e, simTime);
    },
    direction: 300,
    spread: 0.25,
    trail: { chars: "*·.'", color: [255, 150, 70], life: 1.2, at: [[-6, -1.5], [-6, 1.5]] },
    variants: [
      // red
      { body: [[112, 44, 26], [214, 58, 34], [255, 136, 48]], wing: [[128, 36, 24], [255, 150, 62]], belly: [246, 190, 112], bone: [70, 26, 16], spine: [62, 22, 14], eye: [255, 230, 90], horn: [240, 222, 182] },
      // bronze
      { body: [[104, 60, 30], [186, 104, 44], [250, 172, 72]], wing: [[118, 62, 30], [246, 168, 76]], belly: [250, 214, 146], bone: [66, 38, 18], spine: [58, 32, 16], eye: [255, 240, 130], horn: [242, 228, 192] },
      // ember
      { body: [[130, 30, 24], [234, 56, 32], [255, 160, 56]], wing: [[146, 30, 26], [255, 132, 48]], belly: [255, 204, 124], bone: [80, 18, 14], spine: [70, 16, 12], eye: [255, 246, 150], horn: [246, 224, 180] },
      // gold
      { body: [[120, 72, 24], [218, 152, 40], [255, 214, 92]], wing: [[132, 70, 22], [255, 196, 78]], belly: [255, 236, 172], bone: [76, 44, 14], spine: [66, 38, 12], eye: [255, 120, 40], horn: [246, 232, 196] },
      // rust
      { body: [[92, 54, 34], [164, 82, 44], [234, 126, 58]], wing: [[100, 52, 32], [226, 116, 56]], belly: [236, 186, 124], bone: [56, 32, 20], spine: [48, 28, 18], eye: [255, 220, 100], horn: [236, 216, 180] },
    ],
    prep(e, sway, t) {
      // the wings stay spread: they beat, but never fold far
      e.f = 0.62 + 0.38 * Math.cos(e.phase);
      e.span = 19 * (0.72 + 0.28 * e.f);
      e.wW = 0.42 * e.span;
      e.wU = dragonLeading(0.42);
      e.tw = t * 1.3 + e.seed;
      // bank toward the viewer: flying sideways shows the flank, flying up or down shows the back
      e.bank = clamp(Math.cos(e.heading) * 3, -1, 1);
      e.hs = dragonSpine(DRAGON_SNOUT, e);
      e.ft = t;
      if (e.fireAt === undefined) e.fireAt = t + rand(2, 8);
      if (t >= e.fireAt) startFire(e, t);
      e.fire = t < e.fireEnd ? clamp(Math.min((t - e.fireStart) / 0.25, (e.fireEnd - t) / 0.45), 0, 1) : 0;
      if (e.fire > 0) e.speedMod = 0.65;
    },
    wobble(e, t) {
      return 0.12 * Math.sin(t * 0.35 + e.seed * 2);
    },
    sample: sampleDragon,
  },
  {
    id: "owls",
    label: "Owl",
    swatch: [226, 176, 90],
    scale: 1.55,
    radius: 15,
    count: 5,
    speed: 0, // they stay on their branch
    turn: 1,
    phaseRate: 1,
    mode: "wander",
    retarget: [5, 9],
    upright: true,
    noBokeh: true,
    noTrail: true,
    rippleChars: "o",
    direction: 0,
    spread: 0,
    trail: { chars: ".", color: [200, 180, 140], life: 1, at: [[0, 0]] },
    variants: [
      // great horned
      { body: [176, 118, 62], dark: [100, 62, 30], light: [240, 196, 132], face: [214, 152, 86], eye: [255, 200, 20] },
      // snowy
      { body: [236, 240, 255], dark: [120, 136, 180], light: [255, 255, 255], face: [246, 248, 255], eye: [255, 220, 40] },
      // barn
      { body: [236, 164, 64], dark: [160, 100, 40], light: [255, 244, 226], face: [255, 250, 242], eye: [40, 24, 18] },
      // tawny
      { body: [214, 120, 46], dark: [120, 60, 22], light: [250, 200, 130], face: [236, 160, 92], eye: [255, 120, 20] },
    ],
    place(e) {
      // somewhere around the edges, clear of the search bar and of each other
      const half = 11 * scaleFor(e) * R.cell; // half its height, ear tufts to talons
      const gap = 24 * scaleFor(e) * R.cell;
      for (let tries = 0; tries < 60; tries++) {
        const x = rand(R.W * 0.06, R.W * 0.94);
        const y = rand(half + 56 * R.dpr, Math.max(half + 57 * R.dpr, R.H - half));
        // keep clear of the clock, greeting and search bar in the middle
        if (Math.abs(x - R.W / 2) < R.W * 0.3 && y + half > R.H * 0.28 && y - half < R.H * 0.62) continue;
        if (entities.some((o) => o.A === e.A && !o.leaving && Math.hypot(o.x - x, o.y - y) < gap)) continue;
        e.x = x;
        e.y = y;
        return;
      }
    },
    prep(e, sway, t) {
      // eyes follow the cursor; without one, the owl looks around on its own
      const hx = e.x;
      const hy = e.y - 5 * scaleFor(e) * R.cell;
      let gx = Math.sin(t * 0.3 + e.seed);
      let gy = 0.3 * Math.sin(t * 0.23 + e.seed * 2);
      if (pointer.active) {
        gx = clamp((pointer.x - hx) / (260 * R.dpr), -1, 1);
        gy = clamp((pointer.y - hy) / (260 * R.dpr), -1, 1);
      }
      e.lookV = lerp(e.lookV ?? 0, gx * 0.5, 0.08);
      e.lookU = lerp(e.lookU ?? 0, -gy * 0.45, 0.08);
      if (e.blinkAt === undefined) e.blinkAt = t + rand(1, 5);
      if (t >= e.blinkAt) {
        e.blinkEnd = t + 0.16;
        e.blinkAt = t + rand(2.5, 7);
      }
      e.blink = t < e.blinkEnd;
      e.open = clamp(e.scared * 2.2, 0, 1); // startled: wings spread
      e.bob = Math.sin(t * 0.9 + e.seed) * 0.18; // breathing
    },
    sample: sampleOwl,
  },
  {
    id: "bats",
    label: "Bat",
    swatch: [150, 120, 200],
    scale: 1.6,
    radius: 11,
    count: 12,
    speed: 6,
    turn: 2.2,
    phaseRate: 12,
    mode: "wander",
    hoverShy: true,
    retarget: [1.2, 3],
    rippleChars: "^",
    direction: 0,
    spread: 1,
    trail: { chars: "`'.", color: [150, 130, 190], life: 0.7, at: [[-2, 0]] },
    variants: [
      // violet
      { body: [126, 96, 186], wing: [134, 98, 204], tip: [196, 168, 236], bone: [84, 60, 128] },
      // blue
      { body: [86, 112, 190], wing: [94, 124, 206], tip: [160, 190, 240], bone: [56, 72, 128] },
      // plum
      { body: [164, 88, 140], wing: [178, 92, 152], tip: [226, 164, 206], bone: [108, 56, 92] },
      // slate teal
      { body: [70, 146, 154], wing: [76, 160, 166], tip: [156, 214, 214], bone: [44, 96, 102] },
    ],
    prep(e) {
      e.f = 0.5 + 0.5 * Math.cos(e.phase);
      e.span = 6 + 3.6 * e.f;
      e.wW = 0.38 * e.span;
      e.wU = batLeading(0.38);
    },
    sample: sampleBat,
  },
  {
    id: "shoal",
    label: "Fish",
    swatch: [90, 170, 230],
    scale: 1.5,
    radius: 4, // must cover the tail tip (3.4 units back)
    extent: 5,
    count: 56,
    speed: 7,
    turn: 3,
    phaseRate: 14,
    mode: "school",
    hoverShy: true,
    rippleChars: "°",
    direction: 0,
    spread: 0.6,
    trail: { chars: "°.", color: [140, 190, 230], life: 0.8, at: [[-3, 0]] },
    variants: [
      // sardines
      { back: [70, 112, 176], belly: [206, 220, 240], fin: [150, 172, 206] },
      // neon tetras
      { back: [40, 72, 124], belly: [176, 198, 226], fin: [120, 150, 192], stripe: [70, 210, 255], rear: [240, 54, 66] },
      // gold
      { back: [204, 150, 40], belly: [255, 224, 126], fin: [242, 192, 92] },
      // green
      { back: [56, 150, 128], belly: [190, 240, 220], fin: [130, 202, 180] },
    ],
    setup(e) {
      if (e.bokeh) return;
      // fish are dealt out to four schools; each school shares a colour and a depth
      const mates = entities.filter((o) => o.A === e.A && !o.leaving && !o.bokeh);
      e.school = mates.length % e.A.variants.length;
      e.pal = e.A.variants[e.school];
      e.z = 0.3 + 0.2 * e.school + rand(-0.03, 0.03);
      e.speedMul = rand(0.94, 1.06);
      const lead = mates.find((o) => o.school === e.school);
      if (lead) {
        const k = scaleFor(e) * R.cell;
        e.x = lead.x + rand(-16, 16) * k;
        e.y = lead.y + rand(-12, 12) * k;
        e.heading = lead.heading;
      }
    },
    prep(e) {
      e.flick = 0.55 * Math.sin(e.phase);
    },
    sample: sampleMinnow,
  },
  {
    id: "wolves",
    label: "Wolf",
    swatch: [176, 186, 206],
    scale: 1.3,
    radius: 13,
    extent: 14,
    count: 4,
    speed: 4.2,
    turn: 0,
    phaseRate: 5.5,
    mode: "walk",
    upright: true,
    noTrail: true,
    backBokeh: true,
    rippleChars: "*",
    direction: 90,
    spread: 0,
    trail: { chars: ".", color: [200, 210, 230], life: 1, at: [[0, 0]] },
    variants: [
      // grey
      { back: [96, 100, 112], coat: [158, 160, 168], belly: [222, 220, 214], dark: [46, 46, 54], eye: [246, 196, 70] },
      // arctic
      { back: [178, 188, 204], coat: [218, 224, 234], belly: [248, 248, 252], dark: [96, 104, 120], eye: [236, 186, 80] },
      // black, with a cold sheen so it still reads on the dark
      { back: [52, 54, 70], coat: [84, 88, 110], belly: [128, 130, 148], dark: [24, 24, 30], eye: [255, 204, 60] },
      // timber
      { back: [116, 80, 52], coat: [180, 128, 80], belly: [234, 210, 176], dark: [62, 40, 26], eye: [250, 214, 90] },
    ],
    setup(e) {
      if (e.bokeh) {
        e.lane = 0;
      } else {
        const n = entities.filter((o) => o.A === e.A && !o.leaving && !o.bokeh).length;
        e.lane = 1 + (n % 3);
        e.z = [0, 0.4, 0.7, 1][e.lane];
      }
      e.dir = Math.random() < 0.5 ? 1 : -1;
      e.y = wolfFeetY(e);
    },
    onScare(e) {
      // bolt away from the tap
      e.dir = e.scareX >= 0 ? 1 : -1;
      e.st = "walk";
      e.until = simTime + rand(4, 8);
    },
    prep: prepWolf,
    sample: sampleWolf,
  },
  {
    id: "bears",
    label: "Bear",
    swatch: [176, 116, 70],
    scale: 2.1,
    radius: 12,
    count: 3,
    speed: 0, // fast asleep
    turn: 1,
    phaseRate: 1,
    mode: "wander",
    retarget: [5, 9],
    upright: true,
    noBokeh: true,
    noTrail: true,
    rippleChars: "z",
    direction: 0,
    spread: 0,
    trail: { chars: ".", color: [200, 180, 140], life: 1, at: [[0, 0]] },
    variants: [
      // brown
      { fur: [136, 88, 52], dark: [78, 48, 28], light: [168, 114, 70], muzzle: [204, 158, 110] },
      // black bear, a little blue in the shine so it holds up on the dark
      { fur: [86, 80, 100], dark: [40, 38, 48], light: [124, 118, 142], muzzle: [186, 146, 108] },
      // polar
      { fur: [222, 222, 214], dark: [160, 164, 170], light: [246, 246, 240], muzzle: [236, 232, 222] },
      // cinnamon
      { fur: [178, 108, 58], dark: [104, 60, 30], light: [214, 146, 88], muzzle: [230, 180, 128] },
    ],
    setup(e) {
      // two planes of forest floor; bears lie on them at the foot of a tree
      const n = entities.filter((o) => o.A === e.A && !o.leaving).length;
      e.lane = n % 2 ? 0 : 1;
      e.z = e.lane ? 1 : 0.5;
      e.dir = Math.random() < 0.5 ? 1 : -1;
      const k = scaleFor(e) * R.cell;
      let x = rand(12 * k, R.W - 12 * k);
      for (let tries = 0; tries < 60; tries++) {
        x = rand(12 * k, R.W - 12 * k);
        if (!entities.some((o) => o.A === e.A && !o.leaving && o.lane === e.lane && Math.abs(o.x - x) < 30 * k)) break;
      }
      e.x = x;
      e.y = (bearGroundRow(e.lane, x / R.cell, R.rows) - 4 * scaleFor(e)) * R.cell;
    },
    onScare(e) {
      e.wakeUntil = simTime + rand(2.5, 3.5);
    },
    prep: prepBear,
    sample: sampleBear,
  },
];

/* ---------- dragon ---------- */

const DRAGON_SNOUT = 16.2;
const FIRE_HOT = [255, 228, 130];
const FIRE_MID = [255, 124, 30];
const FIRE_COOL = [220, 36, 20];
const DG = [0, 0, 0]; // reused gradient colour, read straight away by hit()/glyph()

function grad2(a, b, t) {
  DG[0] = lerp(a[0], b[0], t);
  DG[1] = lerp(a[1], b[1], t);
  DG[2] = lerp(a[2], b[2], t);
  return DG;
}

function grad3(a, b, c, t) {
  return t < 0.5 ? grad2(a, b, t * 2) : grad2(b, c, t * 2 - 1);
}

function startFire(e, t) {
  e.fireStart = t;
  e.fireEnd = t + rand(1.3, 2.4);
  e.fireAt = e.fireEnd + rand(5, 12);
}

// lateral offset of the backbone: the tail and neck ripple, the body stays put
function dragonSpine(u, e) {
  if (u < -4) return 2.2 * ((-4 - u) / 20) * Math.sin(e.tw - u * 0.28);
  if (u > 4) return 0.9 * ((u - 4) / 10) * Math.sin(e.tw * 0.7 + 1.2 - u * 0.2);
  return 0;
}

// leading edge of the wing, s = 0 at the shoulder, 1 at the tip
function dragonLeading(s) {
  return 3.6 + 3.0 * Math.sin(s * Math.PI * 0.9) - 5.2 * s * s;
}

function sampleDragon(u, v, e) {
  const P = e.pal;
  if (u < -26 || u > 35 || Math.abs(v) > 3 + e.span) return false;

  // fire, streaming from the snout
  if (u > DRAGON_SNOUT) {
    if (e.fire <= 0) return false;
    const x = u - DRAGON_SNOUT;
    const L = 5 + 13 * e.fire;
    if (x > L) return false;
    const h = x / L;
    const cv = e.hs + 0.6 * Math.sin(x * 0.5 - e.ft * 9) * h;
    const hw = 0.6 + x * 0.38;
    const n = vnoise(x * 0.7 - e.ft * 14, v * 0.9, e.seed);
    const d = Math.abs(v - cv) / (hw * (0.55 + 0.75 * n));
    if (d > 1) return false;
    const heat = clamp(h * 0.8 + d * 0.45, 0, 1);
    const fc = grad3(FIRE_HOT, FIRE_MID, FIRE_COOL, heat);
    if (heat < 0.42) return hit(fc, e.fire, 0.5, 1.15); // a solid, glowing core
    return glyph(heat < 0.65 ? "*%&" : "^~'.", fc, e.fire * (1 - h * 0.55));
  }

  // Seen three-quarters on: the side turned away (`far`) is drawn narrower
  // and darker, the near side shows the belly, legs and the one visible eye.
  const b = e.bank;
  const ab = Math.abs(b);
  const vv = v - dragonSpine(u, e);
  const far = vv * b < 0;
  const av = Math.abs(vv) / (far ? 1 - 0.38 * ab : 1);
  const along = clamp((u + 24) / 40, 0, 1); // tail -> head
  const showFar = !far || ab < 0.4;

  // half-width of the body at this point along it
  let hw = 0;
  if (u > -6 && u < 5) hw = 2.6 * Math.sqrt(Math.max(0, 1 - sq((u + 0.5) / 5.5)));
  if (u > 2 && u <= 11) hw = Math.max(hw, lerp(1.6, 1, (u - 2) / 9));
  if (u > 11) hw = u < 11.8 ? lerp(1, 2.1, (u - 11) / 0.8) : u < 13.2 ? 2.1 : 2.1 * Math.sqrt(Math.max(0, 1 - sq((u - 13.2) / 3)));
  if (u < -3 && u > -22) hw = Math.max(hw, lerp(1.6, 0.25, (-3 - u) / 19));

  if (av < hw) {
    const edge = av / hw;
    if (u > 11.8) {
      if (showFar && Math.abs(u - 14) < 0.65 && Math.abs(av - 1.15) < 0.5) {
        if (Math.abs(u - 14) < 0.22) return hit([24, 8, 4]); // slit pupil
        return hit(P.eye, 1, 0.7, 1.3);
      }
      if (u > 12 && u < 13.4 && Math.abs(av - 1.3) < 0.3) return hit(P.spine, 1, 0.1); // brow ridge
      if (u > 15.3 && Math.abs(av - 0.5) < 0.25) return hit([30, 10, 6]); // nostrils
      if (!far && ab > 0.2 && u > 13.6 && edge > 0.8 && ((u * 2.2) | 0) & 1) return hit(P.horn, 1, 0.3); // teeth
    }
    // the dorsal ridge sits toward the far side
    if (Math.abs(vv + b * hw * 0.4) < 0.36 && u > -21 && u < 12.5) return hit(((u * 1.3 + 100) | 0) % 2 ? P.spine : grad2(P.spine, P.belly, 0.35), 1, 0.4);
    // belly plates on the near side
    if (!far && ab > 0.2 && edge > 0.48 && u > -17 && u < 11.5) return hit(P.belly, 1, 0.15, ((u * 1.4 + 100) | 0) & 1 ? 0.98 : 0.8);
    let k = 1.1 - 0.4 * edge * edge;
    if (far) k *= 0.8;
    // scales: a fine, staggered pattern of slightly darker rims
    const su = u * 1.6;
    const sv = vv * 1.6 + (((su | 0) & 1) ? 0.5 : 0);
    if (su - Math.floor(su) < 0.3 || sv - Math.floor(sv) < 0.25) k *= 0.86;
    return hit(grad3(P.body[0], P.body[1], P.body[2], along), 1, 0.25, k);
  }

  // spikes along the back, against the sky on the far side
  if (far && u > -20 && u < 11 && av < hw + 1.2) {
    const ph = (u * 0.9 + 100) % 1;
    if (av - hw < 1.2 * (1 - Math.abs(ph - 0.5) * 2)) return hit(P.spine, 1, 0.3, 0.9);
  }

  // spade at the tip of the tail
  if (Math.abs(u + 23.2) / 1.9 + av / 1.6 < 1) return hit(grad2(P.body[0], P.spine, 0.4), 1, 0.3);

  // horns (the far one foreshortened) and cheek frills
  if (u > 9 && u < 13 && segDist(u, av, 12.4, 1.4, far ? 10.4 : 9.4, far ? 2.6 : 3.4) < 0.5) return hit(grad2(P.spine, P.horn, clamp((12.4 - u) / 3, 0, 1)), 1, 0.3);
  if (u > 11 && u < 13.2 && segDist(u, av, 12.8, 2, 11.6, 2.9) < 0.32) return hit(P.spine, 1, 0.1);

  // legs with pale claws, tucked under the body
  if (showFar) {
    if (ell(u, av, -6.1, 3.8, 0.7, 0.55) < 1 || ell(u, av, 4.9, 3.3, 0.6, 0.5) < 1) return hit(P.horn, 1, 0.2, 0.9);
    if (segDist(u, av, -3.2, 2.1, -5.7, 3.5) < 0.62 || segDist(u, av, 2.6, 1.9, 4.5, 3.1) < 0.52) return hit(grad3(P.body[0], P.body[1], P.body[2], along), 1, 0.1, far ? 0.6 : 0.82);
  }

  // wings: the far one is foreshortened and in shadow
  const wr = Math.abs(v) - 1.9;
  const w = far ? wr / (1 - 0.45 * ab) : wr;
  const S = e.span;
  if (w > 0 && w < S && u > -7 && u < 8) {
    const s = w / S;
    const uf = dragonLeading(s);
    const frac = s * 4 - Math.floor(s * 4);
    const ub = -5.6 + 4.6 * s + 1.8 * Math.sin(Math.PI * frac) * (0.5 + 0.5 * s);
    if (u < uf + 0.6 && u > ub) {
      const shadow = far ? 1 - 0.3 * ab : 1;
      if (ell(u, w, e.wU + 0.5, e.wW, 0.7, 0.7) < 1) return hit(P.horn, 1, 0.3, shadow); // thumb claw
      if (u >= uf) return false;
      if (uf - u < 0.6) return hit(P.bone, 1, 0.3, shadow * 1.1);
      for (let f = 0.25; f < 0.8; f += 0.25) {
        if (segDist(u, w, e.wU, e.wW, -5.6 + 4.6 * f, f * S) < 0.36) return hit(P.bone, 1, 0.2, shadow);
      }
      let k = (0.66 + 0.34 * e.f) * shadow;
      if (u - ub < 0.7) k *= 0.72; // darker trailing edge
      else if (vnoise(u * 0.8, w * 0.8, e.seed + 9) > 0.7) k *= 1.12; // thinner, glowing patches
      return hit(grad2(P.wing[0], P.wing[1], s), 0.94, 0.12, k);
    }
  }
  return false;
}

/* ---------- owl, bat ---------- */

const BEAK = [222, 186, 96];
const TALON = [96, 84, 70];

const BEAK_DARK = [150, 116, 52];
const CLAW = [40, 34, 30];

// drawn upright: u points up, v to the right
function sampleOwl(u, v, e) {
  const P = e.pal;
  u -= e.bob;
  const av = Math.abs(v);
  if (u > 10.8 || u < -10.4 || av > 5 + 9.5 * e.open) return false;
  const side = v < 0 ? -1 : 1;

  // ear tufts: dark edges, lighter core
  if (u > 7.2 && u < 10.6) {
    const d = segDist(u, av, 7.2, 2.3, 10.3, 3.9);
    const wd = 1.05 * (1 - (u - 7.2) / 3.5);
    if (d < wd) return hit(d < wd * 0.45 ? P.body : P.dark, 1, 0.05);
  }

  // eyes: iris darkening toward the rim, a pupil that follows the cursor, a glint
  const de = Math.hypot(u - 5.2, av - 1.85);
  if (de < 1.3) {
    if (e.blink) return hit(Math.abs(u - 5.2) < 0.3 ? P.dark : P.body, 1, 0, 0.9);
    if (Math.hypot(u - 5.2 - e.lookU, v - side * 1.85 - e.lookV) < 0.6) return hit([14, 10, 8]);
    if (Math.hypot(u - 5.65, v - side * 1.85 + 0.42) < 0.3) return hit(WHITE, 1, 0.6);
    return hit(de > 0.9 ? grad2(P.eye, P.dark, 0.45) : P.eye, 1, 0.5, 1.15);
  }
  if (de < 1.65) return hit([20, 14, 10]); // black eye ring

  // brows: a dark V above the eyes
  if (u > 6.9 && u < 8 && av < 3.1 && Math.abs(u - (7.05 + av * 0.24)) < 0.32) return hit(P.dark, 1, 0, 0.9);

  // hooked beak
  if (u > 2.5 && u < 4.7 && av < 0.12 + 0.55 * ((u - 2.5) / 2.2)) return hit(u < 3.1 ? BEAK_DARK : BEAK, 1, 0.4);

  // facial disc: fine radial feathers inside a dark rim
  const fd = ell(u, av, 5, 1.85, 2.75, 2.5);
  if (fd < 1) {
    if (fd > 0.8) return hit(P.dark, 1, 0, 0.9);
    const ang = Math.atan2(u - 5, av - 1.85);
    return hit(P.face, 1, 0.1, ((ang * 4 + 20) | 0) & 1 ? 1.02 : 0.9);
  }

  // speckled crown
  if (ell(u, v, 5.5, 0, 3.9, 4.5) < 1) {
    const sp = hash2(Math.floor(u * 1.6), Math.floor(v * 1.6), e.seed);
    return hit(sp < 0.16 ? P.light : sp > 0.82 ? P.dark : P.body, 1, 0.1, 0.96);
  }

  // feathered legs with dark claws, gripping the branch
  if (u > -9.2 && u < -6.6 && Math.abs(av - 1.45) < 0.85) {
    if (u < -8.4) return ((Math.abs(av - 1.45) * 3) | 0) & 1 ? false : hit(CLAW, 1, 0.3);
    return hit(P.light, 1, 0, 0.88);
  }

  // tail feathers showing below the body
  if (u > -10.2 && u < -6.6 && av < 1.5 + (u + 6.6) * 0.08) return hit(((u * 1.6 + 50) | 0) & 1 ? P.dark : P.body, 1, 0, 0.85);

  // wings spread when startled: barred feathers with separated tips
  if (e.open > 0.03) {
    const w = av - 3.3;
    const S = 9.5 * e.open;
    if (w > 0 && w < S) {
      const s = w / S;
      const top = 2.7 - 2.2 * s * s;
      const frac = s * 6 - Math.floor(s * 6);
      const bot = -5.6 + 4 * s + 1.1 * Math.sin(Math.PI * frac);
      if (u < top && u > bot) {
        if (top - u < 0.5) return hit(P.dark, 1, 0.1);
        const bar = ((u * 1.1 + 50) | 0) & 1;
        return hit(u - bot < 0.9 ? P.dark : bar ? P.body : grad2(P.body, P.light, 0.4), 1, 0.1, 0.9 + 0.1 * s);
      }
    }
  }

  // body
  if (ell(u, v, -1.4, 0, 6.5, 4.7) < 1) {
    // folded wings along the sides: barred, with a dark leading edge
    if (av > 2.9 && e.open < 0.3) {
      if (av > 4.15) return hit(P.dark, 1, 0, 0.85);
      const bar = ((u * 1.1 + 50) | 0) & 1;
      return hit(bar ? P.body : grad2(P.body, P.light, 0.35), 1, 0.05, 0.86);
    }
    // breast: rows of small scalloped feathers, lighter down the middle
    const ru = u * 0.95;
    const row = Math.floor(ru);
    const fu = ru - row;
    const cv = av * 0.95 + (row & 1) * 0.5;
    const fv = cv - Math.floor(cv);
    if (fu < 0.3 && Math.abs(fv - 0.5) < 0.36) return hit(P.dark, 1, 0, 0.95);
    if (hash2(row, Math.floor(cv), e.seed) < 0.1) return hit(P.dark, 1, 0, 0.85);
    return hit(P.light, 1, 0.1, 1.05 - 0.22 * (av / 4.7));
  }
  return false;
}

const BAT_EYE = [255, 96, 96];

function batLeading(s) {
  return 1.3 + 1.9 * Math.sin(s * Math.PI * 0.85) - 2.6 * s * s;
}

function sampleBat(u, v, e) {
  const P = e.pal;
  const av = Math.abs(v);
  if (u > 3.8 || u < -3.4 || av > 10.6) return false;
  if (u > 2.1 && u < 3.4 && Math.abs(av - 0.55) < 0.38 * (3.4 - u)) return hit(P.body, 1, 0, 0.9); // ears
  if (ell(u, v, 1.5, 0, 0.95, 0.85) < 1) {
    if (u > 1.6 && u < 2.2 && Math.abs(av - 0.4) < 0.24) return hit(BAT_EYE, 1, 0.5);
    return hit(P.body, 1, 0.1, 1.05);
  }
  if (ell(u, v, -0.5, 0, 1.7, 0.95) < 1) return hit(P.body, 1, 0.15, av < 0.4 ? 1.1 : 0.9);
  const w = av - 0.8;
  const S = e.span;
  if (w > 0 && w < S) {
    const s = w / S;
    const uf = batLeading(s);
    // membrane between the fingers bows in deeply, leaving sharp points
    const frac = s * 3 - Math.floor(s * 3);
    const ub = -2.6 + 2.6 * s + 2 * Math.pow(Math.sin(Math.PI * frac), 0.7) * (1 - 0.3 * s);
    if (u < uf && u > ub) {
      if (uf - u < 0.4) return hit(P.bone, 1, 0.2);
      for (let f = 1 / 3; f < 0.9; f += 1 / 3) if (segDist(u, w, e.wU, e.wW, -2.6 + 2.6 * f, f * S) < 0.3) return hit(P.bone, 1, 0.2);
      return hit(grad2(P.wing, P.tip, s), 0.95, 0.1, 0.75 + 0.25 * e.f);
    }
  }
  return false;
}

// a tiny fish, a few cells long, that glints as it turns
function sampleMinnow(u, v, e) {
  const P = e.pal;
  if (u > 2.4 || u < -3.6 || Math.abs(v) > 1.8) return false;
  const tv = u < -1 ? v - e.flick * (-1 - u) * 0.5 : v;
  const atv = Math.abs(tv);
  if (u < -1.6) {
    const t = -1.6 - u;
    if (t < 1.9 && atv < 0.3 + t * 0.7 && !(t > 1.05 && atv < (t - 1.05) * 1.1)) return hit(P.fin, 0.9, 0.2);
    return false;
  }
  // a plump, deep body tapering to a narrow tail stem
  const hw = u > 0.3 ? 1.1 * Math.sqrt(Math.max(0, 1 - sq((u - 0.3) / 2.05))) : 1.1 - (0.3 - u) * 0.42;
  if (atv >= hw) return false;
  if (Math.hypot(u - 1.3, atv - 0.4) < 0.3) return hit([10, 12, 18]); // eye
  if (Math.abs(u - 0.65) < 0.14 && atv < hw * 0.75) return hit(P.fin, 1, 0.2); // gill
  if (u > -0.6 && u < 0.4 && atv > hw * 0.85 && atv < hw + 0.01) return hit(P.fin, 0.9, 0.2); // fins
  if (P.stripe && Math.abs(tv) < 0.32 && u > -1.2 && u < 1) return hit(P.stripe, 1, 0.6, 1.2);
  if (P.rear && u < -0.6) return hit(P.rear, 1, 0.3);
  // seen from above: dark back down the middle, pale flanks to the sides
  return hit(atv > hw * 0.5 ? P.belly : P.back, 1, 0.55);
}

// Wolves walk along snowy ground lines: lane 0 is the far (blurred) ridge.
const WOLF_LANES = [0.63, 0.73, 0.85, 0.98];
const WOLF_FEET = 5.8; // sprite units from the body centre down to the paws
const WOLF_HEAD = 1.3; // head scale against the body
const howlNotes = [];

function wolfGroundRow(lane, xCells, rows) {
  return rows * WOLF_LANES[lane] - (lane ? 4 : 5) * vnoise(xCells * 0.03, lane * 7 + 1, 60 + lane) - 1.5 * vnoise(xCells * 0.09, lane * 7 + 2, 70 + lane);
}

function wolfFeetY(e) {
  return (wolfGroundRow(e.lane, e.x / R.cell, R.rows) - WOLF_FEET * scaleFor(e)) * R.cell;
}

// walk for a while, stop, lift the head and howl; nearby wolves often join in
function prepWolf(e, sway, t) {
  if (e.st === undefined) {
    e.st = "walk";
    e.until = t + rand(2, 10);
    e.walkAmt = 1;
    e.howl = 0;
    e.lt = t;
  }
  const dt = clamp(t - e.lt, 0, 0.1);
  e.lt = t;
  if (t >= e.until) {
    if (e.st === "walk") {
      e.st = "stop";
      e.until = t + rand(0.6, 1.2);
    } else if (e.st === "stop") {
      e.st = "howl";
      e.until = t + rand(2.8, 4.2);
      e.noteAt = t + 0.6;
      if (!e.bokeh) {
        for (const o of entities) {
          if (o !== e && o.A === e.A && !o.leaving && o.st === "walk" && Math.random() < 0.45) o.until = Math.min(o.until, t + rand(0.3, 1.8));
        }
      }
    } else if (e.st === "howl") {
      e.st = "after";
      e.until = t + rand(0.6, 1.4);
    } else {
      e.st = "walk";
      e.until = t + rand(7, 15);
      if (Math.random() < 0.3) e.dir = -e.dir;
    }
  }
  e.walkAmt += ((e.st === "walk" ? 1 : 0) - e.walkAmt) * Math.min(1, dt * 3);
  e.howl += ((e.st === "howl" ? 1 : 0) - e.howl) * Math.min(1, dt * 2.5);
  e.phaseMod = 0.1 + 0.9 * e.walkAmt;
  e.headA = lerp(-0.12, 1.05, e.howl);
  e.mouth = clamp((e.howl - 0.55) * 2.2, 0, 1);
  e.breath = 0.07 * Math.sin(t * 2.2 + e.seed);

  // the howl rises from the muzzle as drifting notes
  if (e.st === "howl" && !e.bokeh && e.fade > 0.5 && t >= e.noteAt && e.howl > 0.8) {
    e.noteAt = t + rand(0.15, 0.28);
    const k = scaleFor(e);
    const a = e.headA;
    const f = 5 + WOLF_HEAD * (5 * Math.cos(a) + 0.25 * Math.sin(a));
    const u = 2.4 + WOLF_HEAD * (5 * Math.sin(a) - 0.25 * Math.cos(a));
    howlNotes.push({ x: e.x / R.cell + e.dir * f * k, y: e.y / R.cell - u * k, vx: e.dir * rand(0.6, 1.6), vy: -rand(1.6, 2.6), age: 0, life: rand(1.8, 2.6), ch: pick(["o", "o", "O", "~"]) });
    if (howlNotes.length > 120) howlNotes.shift();
  }
}

// side view, drawn upright: u points up, v to the right; f is forward
function sampleWolf(u, v, e) {
  const f = v * e.dir;
  if (f > 13 || f < -9.5 || u > 11 || u < -6.4) return false;
  const P = e.pal;

  // head, in its own frame: x along the muzzle, y up
  const a = e.headA;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const df = f - 5;
  const du = u - 2.4;
  const x = (df * ca + du * sa) / WOLF_HEAD;
  const y = (-df * sa + du * ca) / WOLF_HEAD;
  if (x > -1.2 && x < 5.6 && y > -2.2 && y < 3.2) {
    // ears: a far one behind, a near one with a dark inside
    for (const [ox, sh] of [[0, 1], [-0.55, 0.7]]) {
      if (y > 0.8 && y < 3) {
        const tq = (y - 0.8) / 2.2;
        const l = 0.3 + ox + 0.6 * tq;
        const r = 2 + ox - 1 * tq;
        if (x > l && x < r) {
          if (sh < 1) return hit(P.dark, 1, 0, 0.8);
          return hit(x - l > 0.3 && r - x > 0.3 && tq < 0.7 ? P.dark : P.back, 1, 0.1);
        }
      }
    }
    // muzzle, opening into a howl
    if (x > 2.4 && x < 5.4) {
      const s = (x - 2.4) / 3;
      const cy = -0.3 - 0.12 * s;
      const half = lerp(0.85, 0.42, s);
      const open = e.mouth * 0.55 * s;
      if (Math.hypot(x - 5.05, y - (cy + 0.3 + open * 0.5)) < 0.36) return hit(P.dark, 1, 0.5); // nose
      if (y < cy + half + open * 0.5 && y > cy - half - open * 0.5) {
        if (open > 0.04 && Math.abs(y - cy) < open * 0.5) return x > 3 ? hit([40, 18, 22]) : hit(P.dark);
        return hit(y < cy - 0.1 ? P.belly : P.coat, 1, 0.15, 1.02);
      }
    }
    // eye, narrowed while howling
    if (ell(x, y, 2.3, 0.5, 0.42, 0.24 * (1 - 0.6 * e.howl) + 0.04) < 1) return hit(e.howl > 0.6 ? P.dark : P.eye, 1, 0.7, 1.15);
    // skull, pale cheek ruff below
    if (ell(x, y, 1.3, 0.2, 1.9, 1.5) < 1) {
      if (y < -0.45) return hit(P.belly, 1, 0.1);
      return hit(y > 0.9 ? P.back : P.coat, 1, 0.15);
    }
  }

  // near legs, then the body over the far legs
  const ph = e.phase;
  const w = e.walkAmt;
  const near = wolfLeg(f, u, 3.3, ph, w, true) || wolfLeg(f, u, -3.9, ph + Math.PI, w, false);
  if (near) return hit(near === 2 ? P.dark : P.coat, 1, 0.1, 0.95);

  // neck and mane
  if (segDist(f, u, 2.6, 0.6, 5, 2.4) < 2.2) {
    if (u < 0.3 && f > 3) return hit(P.belly, 1, 0.1);
    return hit(u > 1.8 ? P.back : P.coat, 1, 0.12, hash2(Math.floor(f * 2), Math.floor(u * 2), e.seed) < 0.15 ? 0.85 : 1);
  }

  // body: dark saddle, pale underside, a few darker flecks of fur
  const ry = 2.55 + e.breath;
  if (ell(f, u, -0.2, 0.2, 5.6, ry) < 1 || ell(f, u, 2.7, 0, 2.6, 2.95) < 1) {
    if (u < -1.2) return hit(P.belly, 1, 0.1, 1.02);
    const fl = hash2(Math.floor(f * 2), Math.floor(u * 2), e.seed) < 0.12;
    if (u > 1.1 + 0.25 * Math.sin(f * 0.9)) return hit(fl ? P.dark : P.back, 1, 0.12);
    return hit(fl ? P.back : P.coat, 1, 0.12);
  }

  // bushy tail with a dark tip, hanging low while howling
  const droop = 0.4 + 0.5 * e.howl;
  const sw = 0.35 * Math.sin(ph * 0.5) * w;
  let px = -5.2;
  let py = 1.1;
  for (let q = 1; q <= 6; q++) {
    const tq = q / 6;
    const nx = -5.2 - 3.4 * tq;
    const ny = 1.1 + 0.6 * tq - (2.4 + 1.4 * droop) * tq * tq + sw * tq;
    const th = 0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, tq * 1.1));
    if (segDist(f, u, px, py, nx, ny) < th) return hit(tq > 0.83 ? P.dark : tq < 0.3 ? P.back : P.coat, 1, 0.1, 0.95);
    px = nx;
    py = ny;
  }

  // far legs, in shadow
  const far = wolfLeg(f, u, 2.6, ph + Math.PI, w, true) || wolfLeg(f, u, -4.5, ph, w, false);
  if (far) return hit(grad2(P.coat, P.dark, 0.55), 1, 0, 0.85);
  return false;
}

// a leg in a walking stride: 1 for the leg, 2 for the paw, 0 for a miss
function wolfLeg(f, u, hf, ph, w, front) {
  if (f < hf - 3 || f > hf + 3 || u > 0.8) return 0;
  const reach = Math.sin(ph) * 1.4 * w;
  const lift = Math.max(0, Math.cos(ph)) * 0.8 * w;
  const pf = hf + reach;
  const pu = -WOLF_FEET + 0.3 + lift;
  if (ell(f, u, pf + 0.25, pu - 0.05, 0.6, 0.32) < 1) return 2;
  if (front) {
    const kf = hf + reach * 0.45;
    if (segDist(f, u, hf, -0.4, kf, -3) < 0.78) return 1;
    return segDist(f, u, kf, -3, pf, pu) < 0.46 ? 1 : 0;
  }
  // hind leg: thick thigh back to the hock, then down to the paw
  const kf = hf - 1 + reach * 0.4;
  const ku = -3.4 + lift * 0.5;
  if (segDist(f, u, hf, 0, kf, ku) < 1.05 - 0.15 * ((0 - u) / 3.4)) return 1;
  return segDist(f, u, kf, ku, pf - 0.2, pu) < 0.44 ? 1 : 0;
}

const sleepNotes = [];
const BEAR_LANES = [0.76, 0.97];

function bearGroundRow(lane, xCells, rows) {
  return rows * BEAR_LANES[lane] - 2 * vnoise(xCells * 0.03, lane * 5 + 3, 80 + lane);
}

// slow breathing and a stream of z's; a tap wakes it for a moment
function prepBear(e, sway, t) {
  if (e.dir === undefined) e.dir = 1;
  if (e.lt === undefined) {
    e.lt = t;
    e.wake = 0;
    e.zAt = t + rand(0.5, 3);
  }
  const dt = clamp(t - e.lt, 0, 0.1);
  e.lt = t;
  const awake = t < (e.wakeUntil || 0);
  e.wake += ((awake ? 1 : 0) - e.wake) * Math.min(1, dt * (awake ? 5 : 1.2));
  e.breath = Math.sin(t * 1.1 + e.seed);
  if (!awake && e.wake < 0.2 && t >= e.zAt && e.fade > 0.5) {
    e.zAt = t + rand(1.1, 1.8);
    const k = scaleFor(e);
    sleepNotes.push({ x: e.x / R.cell + e.dir * 8.6 * k, y: e.y / R.cell + 0.6 * k, vx: e.dir * rand(0.4, 0.9), vy: -rand(1.2, 1.8), age: 0, life: rand(2.6, 3.4), big: Math.random() < 0.5 });
    if (sleepNotes.length > 60) sleepNotes.shift();
  }
}

// a bear lying on its front, side view: u up, f forward, ground at u = -4
function sampleBear(u, v, e) {
  const f = v * e.dir;
  if (f > 11 || f < -9 || u > 6.5 || u < -4.4) return false;
  const P = e.pal;
  const lift = 1.9 * e.wake; // the head comes up when woken
  const b = 1 + 0.035 * e.breath;
  // fur strokes: short streaks running along the body rather than speckle
  const fleck = hash2(Math.floor(f * 0.8), Math.floor(u * 2.2), e.seed) * 0.6 + 0.4 * hash2(Math.floor(f * 2), Math.floor(u * 2), e.seed + 1);

  // head, resting on the front paws
  const hu = -1.2 + lift;
  if (f > 3.4) {
    // round ears, the far one darker
    const de = Math.hypot(f - 5.3, u - (hu + 2.45));
    if (de < 0.95) return hit(de < 0.45 ? P.muzzle : de > 0.75 ? P.dark : P.fur, 1, 0.03);
    if (Math.hypot(f - 4.3, u - (hu + 2.2)) < 0.85) return hit(P.dark, 1, 0, 0.9);
    // nose and the muzzle
    if (ell(f, u, 9.75, hu - 0.3, 0.55, 0.48) < 1) return hit([26, 20, 20], 1, 0.6);
    if (ell(f, u, 8.5, hu - 0.55, 1.6, 1.05) < 1) return hit(Math.abs(u - (hu - 1.1)) < 0.16 && f > 7.9 ? P.dark : P.muzzle, 1, 0.03);
    // eye: a closed curve while asleep, open when woken
    if (e.wake > 0.5 ? Math.hypot(f - 7.1, u - (hu + 0.45)) < 0.36 : Math.abs(u - (hu + 0.3 - 0.15 * Math.abs(f - 7.1))) < 0.18 && Math.abs(f - 7.1) < 0.6) return hit(e.wake > 0.5 ? [16, 12, 10] : [20, 14, 12], 1, 0.5);
    const hd = ell(f, u, 6.3, hu, 2.9, 2.3);
    if (hd < 1) return hit(hd > 0.8 && u > hu - 1.2 ? P.dark : u > hu + 1.1 ? P.light : P.fur, 1, 0.03);
  }

  // front leg reaching forward to the paw
  if (segDist(f, u, 3.6, -1.2, 6.6, -3.2) < 1.05) return hit(grad2(P.fur, P.dark, 0.25), 1, 0.03);
  // front paw stretched out on the ground, with pale claws
  if (ell(f, u, 7.2, -3.35, 2.3, 0.72) < 1) {
    if (f > 9 && ((f * 3) | 0) & 1) return hit(P.muzzle, 1, 0.3);
    return hit(fleck < 0.15 ? P.dark : P.fur, 1, 0.1, 0.92);
  }

  // hind leg folded under, outlined
  const hl = ell(f, u, -4.6, -2.4, 2.3, 1.5);
  if (hl < 1) return hit(hl > 0.75 ? P.dark : P.fur, 1, 0.1, 0.95);

  // the big body with a hump over the shoulders, breathing
  const body = ell(f, u, -1, -0.3, 6.6 * b, 3.5 * b);
  const hump = ell(f, u, 1.6, 0.9, 3.3 * b, 3 * b);
  if ((body < 1 || hump < 1) && u > -4) {
    const edge = Math.min(body, hump);
    if (edge > 0.88) return hit(P.dark, 1, 0.05, 0.95); // a dark rim so the shape reads
    if (u > 1.4 + 0.2 * Math.sin(f)) return hit(fleck < 0.2 ? P.fur : P.light, 1, 0.03);
    if (u < -2.5) return hit(grad2(P.fur, P.dark, 0.5), 1, 0.05);
    return hit(fleck < 0.14 ? grad2(P.fur, P.dark, 0.5) : P.fur, 1, 0.03);
  }
  // stubby tail
  if (ell(f, u, -7.6, -0.6, 0.75, 0.6) < 1) return hit(P.fur, 1, 0.03);
  return false;
}

const ANIMAL_BY_ID = Object.fromEntries(ANIMALS.map((a) => [a.id, a]));

/* =========================================================================
   Settings
   ========================================================================= */

const STORAGE_KEY = "asciiNewtab.v1";

function defaultTune() {
  return Object.fromEntries(ANIMALS.map((a) => [a.id, { direction: a.direction, spread: a.spread }]));
}

const DEFAULTS = {
  animal: "butterflies",
  name: "",
  clock24: false,
  bookmarks: true,
  density: 1,
  speed: 1,
  size: 1,
  depth: 0.6,
  sway: 0.5,
  cell: 9,
  trails: true,
  bokeh: true,
  scenery: true,
  daylight: true,
  market: true,
  marketSymbol: "FR001400U5Q4-XPAR",
  marketLabel: "DCAM · Amundi PEA Monde",
  marketRange: "1Y",
  random: false,
  reach: 220,
  scare: 1,
  tune: defaultTune(),
};

let settings = structuredClone(DEFAULTS);

const hasChromeStorage = typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync;

async function loadSettings() {
  let saved = null;
  try {
    if (hasChromeStorage) {
      const res = await chrome.storage.sync.get(STORAGE_KEY);
      saved = res[STORAGE_KEY] || null;
    } else {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    }
  } catch {
    saved = null;
  }
  settings = sanitizeSettings(saved);
}

// Stored settings can come from older versions, another device or a corrupted
// sync entry, so every field is type-checked and clamped before use.
function sanitizeSettings(raw) {
  const s = structuredClone(DEFAULTS);
  if (!raw || typeof raw !== "object") return s;
  const ranges = Object.fromEntries(CONTROLS.filter((c) => c.type === "range").map((c) => [c.key, c]));
  const num = (v, c, fallback) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, c.min, c.max) : fallback);

  for (const key of Object.keys(DEFAULTS)) {
    if (key === "tune" || !(key in raw)) continue;
    const v = raw[key];
    const def = DEFAULTS[key];
    if (typeof def === "boolean") s[key] = typeof v === "boolean" ? v : def;
    else if (typeof def === "number") s[key] = ranges[key] ? num(v, ranges[key], def) : typeof v === "number" && Number.isFinite(v) ? v : def;
    else if (typeof def === "string") s[key] = typeof v === "string" ? v : def;
  }
  s.name = s.name.slice(0, 40);
  // codes saved by older versions (Yahoo tickers like "CW8.PA") fall back to the default
  s.marketSymbol = s.marketSymbol.trim().toUpperCase();
  if (!MARKET_CODE.test(s.marketSymbol)) s.marketSymbol = DEFAULTS.marketSymbol;
  // the previous default (CW8) moves to the new one unless it was changed
  if (s.marketSymbol === "LU1681043599-XPAR" && (!("marketLabel" in raw) || s.marketLabel === "CW8 · Amundi MSCI World")) {
    s.marketSymbol = DEFAULTS.marketSymbol;
    s.marketLabel = DEFAULTS.marketLabel;
  }
  s.marketLabel = s.marketLabel.slice(0, 40);
  if (!MARKET_RANGES[s.marketRange]) s.marketRange = DEFAULTS.marketRange;
  if (!ANIMAL_BY_ID[s.animal]) s.animal = DEFAULTS.animal;

  const tune = raw.tune && typeof raw.tune === "object" ? raw.tune : {};
  for (const A of ANIMALS) {
    const t = tune[A.id] && typeof tune[A.id] === "object" ? tune[A.id] : {};
    s.tune[A.id] = {
      direction: num(t.direction, ranges.direction, A.direction),
      spread: num(t.spread, ranges.spread, A.spread),
    };
  }
  return s;
}

let saveTimer = 0;
function saveSettings() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      if (hasChromeStorage) chrome.storage.sync.set({ [STORAGE_KEY]: settings });
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* storage is best effort */
    }
  }, 250);
}

/* =========================================================================
   Renderer
   ========================================================================= */

const world = document.getElementById("world");
const bokehCanvas = document.getElementById("bokeh");
const ctx = world.getContext("2d", { alpha: false });
const bctx = bokehCanvas.getContext("2d");

const BG = [13, 16, 22];
const BG_PACKED = (255 << 24) | (BG[2] << 16) | (BG[1] << 8) | BG[0];
const BG_CSS = `rgb(${BG.join(",")})`;
const GRID_LINE = "rgba(5, 6, 9, 0.94)";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const R = {
  dpr: 1,
  W: 0,
  H: 0,
  cell: 9,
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

function resize() {
  R.dpr = window.devicePixelRatio || 1;
  R.W = Math.round(window.innerWidth * R.dpr);
  R.H = Math.round(window.innerHeight * R.dpr);
  R.cell = Math.max(4, Math.round(settings.cell * R.dpr));
  R.line = Math.max(1, Math.round(R.dpr));
  R.cols = Math.ceil(R.W / R.cell) + 1;
  R.rows = Math.ceil(R.H / R.cell) + 1;

  for (const c of [world, bokehCanvas]) {
    c.width = R.W;
    c.height = R.H;
  }

  R.lo.width = R.blo.width = R.klo.width = R.kblur.width = R.cols;
  R.lo.height = R.blo.height = R.klo.height = R.kblur.height = R.rows;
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

  R.font = `600 ${Math.round(R.cell * 1.02)}px "Geist Mono", ui-monospace, monospace`;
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
  rg.addColorStop(1, "rgba(0,0,0,0.55)");
  g.fillStyle = rg;
  g.fillRect(0, 0, R.W, R.H);
}

/* ---------- entities ---------- */

let entities = [];
let bokehs = [];
let seedCounter = 1;
let simTime = 0;
let current = DEFAULTS.animal; // the animal shown in this tab (can differ from the saved pick in random mode)
const pointer = { x: -1e9, y: -1e9, active: false };
const foods = []; // koi pellets: { x, y, vx, vy, age, life, tint }
const ripples = []; // tap feedback: { x, y, age, dur, maxR, chars, color }

function scaleFor(e) {
  const far = 1 - settings.depth * 0.62;
  return settings.size * (e.A.scale || 1) * lerp(far, 1.12, e.z) * (e.bokeh ? (e.back ? 0.62 : 1.7) : 1);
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
    pal: pick(A.variants),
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
  if (A.place && !e.bokeh && opts.x === undefined) A.place(e);
  if (A.setup) A.setup(e);
  return e;
}

function desiredCount(A) {
  const area = (window.innerWidth * window.innerHeight) / (1440 * 900);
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

function showAnimal(id) {
  if (!ANIMAL_BY_ID[id] || id === current) return false;
  current = id;
  entities.forEach((e) => (e.leaving = true));
  bokehs.forEach((b) => (b.leaving = true));
  scenes.forEach((s) => (s.leaving = true));
  foods.length = 0;
  syncPopulation();
  return true;
}

function switchAnimal(id) {
  if (!showAnimal(id)) return;
  settings.animal = id;
  rememberShown(id);
  saveSettings();
}

/* ---------- taps: feeding and startling ---------- */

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

  if (A.feeds) {
    const n = 6 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      const r = Math.sqrt(Math.random()) * 2.6 * R.cell;
      const s = rand(0.3, 1.2) * R.cell;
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
    const d = Math.hypot(dx, dy) || 1;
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

/* ---------- simulation ---------- */

function step(dt) {
  const motion = reducedMotion.matches ? 0.3 : 1;
  const sp = settings.speed * motion;
  simTime += dt * motion;
  const t = simTime;
  const all = entities.concat(bokehs);
  const reachPx = tapReach();

  // pellets drift apart a little, then sit and slowly dissolve
  for (const f of foods) {
    f.age += dt;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.vx *= Math.pow(0.12, dt);
    f.vy *= Math.pow(0.12, dt);
  }
  for (let i = foods.length - 1; i >= 0; i--) if (foods[i].age > foods[i].life || foods[i].eaten) foods.splice(i, 1);

  for (const r of ripples) r.age += dt;
  while (ripples.length && ripples[0].age > ripples[0].dur) ripples.shift();

  for (const e of all) {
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

    // walkers stay on their ground line and only go left or right
    if (A.mode === "walk") {
      const k = scaleFor(e);
      const v = A.speed * e.speedMul * (e.walkAmt ?? 1) * (1 + 2.4 * scare) * sp * R.cell * k * 0.6 * (e.bokeh ? 0.55 : 1);
      e.x += e.dir * v * dt;
      e.heading = e.dir > 0 ? 0 : Math.PI;
      const m = (A.extent || A.radius) * k * R.cell + 2 * R.cell;
      if (e.x < -m) e.x = R.W + m;
      else if (e.x > R.W + m) e.x = -m;
      e.y = wolfFeetY(e);
      continue;
    }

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
    const k = scaleFor(e);
    const reach = A.radius * k * R.cell;
    let boost = 1;
    let turnMul = 1;
    let crowd = 1.6;

    // koi: find the nearest pellet in range and go for it
    if (A.feeds && foods.length && !e.bokeh && !e.leaving) {
      const hx = e.x + Math.cos(e.heading) * 6.5 * k * R.cell;
      const hy = e.y + Math.sin(e.heading) * 6.5 * k * R.cell;
      // close koi rush in; koi further out notice more slowly and drift over
      const sense = reachPx * 2.6;
      let best = null;
      let bestD = sense;
      for (const f of foods) {
        if (f.eaten) continue;
        const d = Math.hypot(f.x - hx, f.y - hy);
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
        boost = far ? 3.2 : 3.6 + 3.0 * close;
        turnMul = far ? 2.2 : 2.6 + 3.5 * close;
        crowd = far ? 0.8 : 0.35;
        if (bestD < 3.5 * k * R.cell) boost *= 0.45;
        if (bestD < (1.3 * k + 0.8) * R.cell && best.age > 0.4 && t >= (e.nextBite || 0)) {
          best.eaten = true;
          e.nextBite = t + rand(0.5, 0.9);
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
      for (const o of entities) {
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
        boost = Math.max(boost, 1 + Math.min(0.8, Math.hypot(fx, fy)));
      }
    }

    if (!e.bokeh) {
      for (const o of entities) {
        if (o === e || o.leaving || Math.abs(o.z - e.z) > 0.35) continue;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const d = Math.hypot(ox, oy);
        const lim = (reach + o.A.radius * scaleFor(o) * R.cell) * 0.75;
        if (d > 0 && d < lim) {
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
      const d = Math.hypot(px, py);
      const lim = reach + 70 * R.dpr;
      if (d > 0 && d < lim) {
        const w = (1 - d / lim) * 2.5;
        dx += (px / d) * w;
        dy += (py / d) * w;
        boost *= 1 + (1 - d / lim) * 0.9;
        turnMul *= 1.8;
      }
    }

    const desired = Math.atan2(dy, dx);
    const turn = A.turn * turnMul * dt;
    e.heading += clamp(angleDiff(desired, e.heading), -turn, turn);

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

  keepOneInView();

  for (const s of scenes) {
    const on = !s.leaving && settings.scenery;
    s.fade = on ? Math.min(1, s.fade + dt / 1.2) : Math.max(0, s.fade - dt / 0.6);
  }
  scenes = scenes.filter((s) => !s.leaving || s.fade > 0);

  entities = entities.filter((e) => !(e.leaving && e.fade <= 0));
  bokehs = bokehs.filter((e) => !(e.leaving && e.fade <= 0));
}

// With only a few big animals, they can all drift off screen together. When
// that happens, bring one back in right away, from just beyond the edge it is
// flying away from, so it glides straight in.
function keepOneInView() {
  const A = ANIMAL_BY_ID[current];
  if (!A.keepInView) return;
  let best = null;
  for (const e of entities) {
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
  if (Math.abs(c) >= Math.abs(sn)) {
    best.x = c > 0 ? -ext : R.W + ext;
    best.y = rand(R.H * 0.15, R.H * 0.85);
  } else {
    best.x = rand(R.W * 0.15, R.W * 0.85);
    best.y = sn > 0 ? -ext : R.H + ext;
  }
}

/* ---------- drawing ---------- */

const glyphs = [];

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

  const ang = A.upright ? -Math.PI / 2 : e.heading + (A.facing || 0);
  const cs = Math.cos(ang) / k;
  const sn = Math.sin(ang) / k;
  const bright = brightOf(e);

  for (let j = j0; j <= j1; j++) {
    const dy = j + 0.5 - cy;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - cx;
      if (A.sample(dx * cs + dy * sn, -dx * sn + dy * cs, e)) putCell(e, i, j, order, buf, transparentBg, bright);
    }
  }
}

function brightOf(e) {
  return e.bokeh ? (e.back ? 0.62 : 1) : lerp(0.52, 1, e.z);
}

// writes the sample in `out` into cell (i, j)
function putCell(e, i, j, order, buf, transparentBg, bright) {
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
    glyphs.push(i, j, order, out.r * bright * lr, out.g * bright * lg, out.b * bright * lb, ga, SCRAMBLE[(hash2(i, j, e.seed + stick) * SCRAMBLE.length) | 0]);
    return;
  }

  if (out.ch) {
    if (transparentBg) return;
    const set = out.ch;
    const ch = set.length > 1 ? set[(hash2(i, j, e.seed + ((simTime * 5) | 0)) * set.length) | 0] : set;
    glyphs.push(i, j, order, out.r * bright * lr, out.g * bright * lg, out.b * bright * lb, a * (0.45 + 0.55 * bright), ch);
    return;
  }

  const jit = 0.86 + 0.28 * hash2(i, j, e.seed);
  let r = out.r * jit * lr;
  let g = out.g * jit * lg;
  let b = out.b * jit * lb;
  if (out.shine && hash2(i, j, e.seed ^ 77) < out.shine * 0.18) {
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

function emitTrails(e, dt) {
  if (!settings.trails || e.bokeh || e.fade < 0.5 || e.A.noTrail) return;
  const A = e.A;
  const tr = A.trail;
  const k = scaleFor(e);
  const ang = e.heading + (A.facing || 0);
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  e.trailFlip = (e.trailFlip + 1) % tr.at.length;
  const [tu, tv] = tr.at[e.trailFlip];
  const wx = e.x / R.cell + (tu * c - tv * s) * k;
  const wy = e.y / R.cell + (tu * s + tv * c) * k;
  const i = Math.floor(wx);
  const j = Math.floor(wy);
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

let trailChars = ".";

function render(dt) {
  const buf = R.buf;
  buf.fill(0); // transparent: the blurred far layer shows through empty cells
  R.occ.fill(-1);
  glyphs.length = 0;
  sceneInk.length = 0;
  const sdt = dt * (reducedMotion.matches ? 0.3 : 1);
  drawScenes(false, sdt);

  const sorted = entities.slice().sort((a, b) => a.z - b.z);
  for (let n = 0; n < sorted.length; n++) {
    rasterize(sorted[n], n, buf, false);
    emitTrails(sorted[n], dt);
  }
  drawFood(buf);
  drawScenes(true, sdt);

  R.loCtx.putImageData(R.img, 0, 0);
  ctx.fillStyle = BG_CSS;
  ctx.fillRect(0, 0, R.W, R.H);
  drawFarLayer();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(R.lo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  ctx.drawImage(R.overlay, 0, 0);

  ctx.font = R.font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const half = R.cell / 2 + R.line / 2;
  drawSceneInk(half);

  // trails fade out underneath the animals
  const A = ANIMAL_BY_ID[current];
  trailChars = A.trail.chars;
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
    ctx.fillStyle = `rgba(${R.tCol[idx * 3]},${R.tCol[idx * 3 + 1]},${R.tCol[idx * 3 + 2]},${(nl * 0.55).toFixed(3)})`;
    ctx.fillText(trailChars[R.tChar[idx] % trailChars.length], i * R.cell + half, j * R.cell + half);
  }

  for (let g = 0; g < glyphs.length; g += 8) {
    const i = glyphs[g];
    const j = glyphs[g + 1];
    const order = glyphs[g + 2];
    if (occ[j * R.cols + i] > order) continue;
    ctx.fillStyle = `rgba(${glyphs[g + 3] | 0},${glyphs[g + 4] | 0},${glyphs[g + 5] | 0},${glyphs[g + 6].toFixed(3)})`;
    ctx.fillText(glyphs[g + 7], i * R.cell + half, j * R.cell + half);
  }

  drawRipples(half);

  // out-of-focus foreground animals
  bctx.clearRect(0, 0, R.W, R.H);
  if (bokehs.length) {
    R.bbuf.fill(0);
    for (const b of bokehs) if (!b.back) rasterize(b, 0, R.bbuf, true);
    R.bloCtx.putImageData(R.bimg, 0, 0);
    bctx.imageSmoothingEnabled = false;
    bctx.drawImage(R.blo, 0, 0, R.cols * R.cell, R.rows * R.cell);
  }
}

// far animals: drawn small and dim at cell resolution, blurred there (cheap),
// then smoothed further by the upscale, behind everything else
function drawFarLayer() {
  let any = false;
  for (const b of bokehs) {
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
const FOOD = [204, 126, 58];
function drawFood(buf) {
  const occ = R.occ;
  for (const f of foods) {
    const i = Math.floor(f.x / R.cell);
    const j = Math.floor(f.y / R.cell);
    if (i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
    const pop = clamp(f.age / 0.18, 0, 1);
    const a = pop * clamp((f.life - f.age) / 2.5, 0, 1);
    if (a <= 0.02) continue;
    const idx = j * R.cols + i;
    const p = buf[idx] || BG_PACKED;
    const r = clamp(lerp(p & 255, FOOD[0] * f.tint, a), 0, 255) | 0;
    const g = clamp(lerp((p >>> 8) & 255, FOOD[1] * f.tint, a), 0, 255) | 0;
    const b = clamp(lerp((p >>> 16) & 255, FOOD[2] * f.tint, a), 0, 255) | 0;
    buf[idx] = (255 << 24) | (b << 16) | (g << 8) | r;
    occ[idx] = 32000;
  }
}

function drawRipples(half) {
  for (const rp of ripples) {
    const p = clamp(rp.age / rp.dur, 0, 1);
    const radius = 0.6 + rp.maxR * (1 - Math.pow(1 - p, 2.2));
    const alpha = Math.pow(1 - p, 1.3) * 0.8;
    if (alpha <= 0.02) continue;
    const ci = rp.x / R.cell;
    const cj = rp.y / R.cell;
    const n = Math.max(8, Math.ceil(TAU * radius * 1.15));
    const seen = new Set();
    ctx.fillStyle = `rgba(${rp.color[0] | 0},${rp.color[1] | 0},${rp.color[2] | 0},${alpha.toFixed(3)})`;
    for (let q = 0; q < n; q++) {
      const a = (q / n) * TAU;
      const i = Math.floor(ci + Math.cos(a) * radius);
      const j = Math.floor(cj + Math.sin(a) * radius);
      const key = i * 65536 + j;
      if (seen.has(key) || i < 0 || j < 0 || i >= R.cols || j >= R.rows) continue;
      seen.add(key);
      ctx.fillText(rp.chars[q % rp.chars.length], i * R.cell + half, j * R.cell + half);
    }
  }
}

/* =========================================================================
   Light: animals and scenery take on the colour of the hour.
   Only the things drawn change colour: the background always stays black.
   ========================================================================= */

const NIGHT_TINT = [0.8, 0.87, 1.04];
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
let hourOverride = null; // set from the console (e.g. 21.5) to preview another time of day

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

/* =========================================================================
   Scenery: a quiet, sparse setting behind (and sometimes over) each animal.
   Kept dim and mostly empty so the black background stays dominant.
   ========================================================================= */

// cells that have not settled yet during a cross-fade flicker through these
const SCRAMBLE = "#%&*+=:-.";

let scenes = []; // { S, id, st, fade, leaving, seed }
const SC = { fade: 1, seed: 0, top: false, tick: 0 };
const sceneInk = []; // flat: i, j, r, g, b, a, ch, top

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
  sceneInk.push(i, j, c[0] * light.r, c[1] * light.g, c[2] * light.b, a, ch, SC.top ? 1 : 0);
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

// a stem or blade growing up from `base`, bending by `lean` cells at the tip
function stalk(x0, base, h, lean, c, a) {
  let prev = Math.round(x0);
  for (let k = 0; k < h; k++) {
    const x = Math.round(x0 + lean * Math.pow((k + 1) / h, 1.6));
    ink(x, base - k, x > prev ? "/" : x < prev ? "\\" : "|", c, a);
    prev = x;
  }
  return prev;
}

const STAR = [215, 225, 255];
const GRASS = [70, 124, 70];
const STEM = [82, 118, 66];
const WATER = [80, 120, 165];
const PAD = [30, 68, 40];
const PAD_LIGHT = [42, 88, 50];
const PAD_RIM = [50, 104, 58];
const LOTUS = [244, 160, 200];
const PETALS = [
  [236, 128, 172],
  [248, 210, 96],
  [190, 160, 255],
  [236, 238, 248],
  [130, 190, 255],
];
const POLLEN = [240, 220, 140];
const REED = [96, 118, 66];
const CATTAIL = [118, 76, 46];
const FIREFLY = [206, 244, 112];
const CLOUD = [176, 186, 210];
const DEEP = [
  [80, 120, 210],
  [150, 96, 205],
  [90, 172, 205],
];
const MOUNT = [96, 100, 128];
const MOUNT_FAR = [72, 76, 104];
const EMBER = [255, 140, 60];
const RAY = [96, 156, 214];
const BARK = [104, 74, 50];
const BARK_DARK = [70, 50, 36];
const LEAF = [84, 140, 70];
const LEAF_FALL = [150, 104, 54];
const ROCK = [110, 100, 96];
const MOSS = [70, 110, 64];
const SNOW = [206, 218, 240];
const PINE = [56, 84, 80];
const HOWL = [200, 214, 255];
const TRUNK = [84, 62, 46];
const TRUNK_DARK = [52, 40, 32];
const CANOPY = [44, 78, 56];
const CANOPY_LIT = [62, 104, 70];
const FERN = [56, 96, 60];
const DREAM = [200, 210, 255];

function initStars(st, sky) {
  st.stars = [];
  const n = Math.round((st.cols * st.rows * sky) / 140);
  for (let q = 0; q < n; q++) {
    const r = Math.random();
    st.stars.push({ i: rand(0, st.cols) | 0, j: rand(0, st.rows * sky) | 0, ph: rand(0, TAU), sp: rand(0.5, 2), ch: r < 0.07 ? "+" : r < 0.5 ? "." : "·" });
  }
}

function drawStars(st, t) {
  if (light.night < 0.03) return;
  for (const s of st.stars) {
    const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
    ink(s.i, s.j, s.ch, STAR, light.night * (0.1 + 0.42 * tw * tw));
  }
}

function makePads(st, n, r0, r1, flowerChance) {
  const pads = [];
  for (let q = 0; q < n * 6 && pads.length < n; q++) {
    const p = { ci: rand(0, st.cols), cj: rand(0, st.rows), r: rand(r0, r1), notch: rand(0, TAU), flower: Math.random() < flowerChance, seed: (Math.random() * 1e6) | 0 };
    if (pads.some((o) => Math.hypot(o.ci - p.ci, o.cj - p.cj) < o.r + p.r + 3)) continue;
    pads.push(p);
  }
  return pads;
}

function drawPads(st, alpha) {
  for (const p of st.pads) {
    const r = p.r;
    for (let j = Math.floor(p.cj - r); j <= Math.ceil(p.cj + r); j++) {
      for (let i = Math.floor(p.ci - r); i <= Math.ceil(p.ci + r); i++) {
        const dx = i + 0.5 - p.ci;
        const dy = j + 0.5 - p.cj;
        const d = Math.hypot(dx, dy) / r;
        if (d > 1) continue;
        if (d > 0.3 && Math.abs(angleDiff(Math.atan2(dy, dx), p.notch)) < 0.2) continue; // the notch
        const c = d > 0.8 ? PAD_RIM : hash2(i, j, p.seed) > 0.85 ? PAD_LIGHT : PAD;
        paint(i, j, c, alpha);
      }
    }
    if (p.flower) {
      const fi = Math.round(p.ci - r * 0.3);
      const fj = Math.round(p.cj - r * 0.3);
      ink(fi, fj, "*", LOTUS, 0.85);
      ink(fi - 1, fj, "(", LOTUS, 0.55);
      ink(fi + 1, fj, ")", LOTUS, 0.55);
    }
  }
}

function makeGrass(st, chance, maxH) {
  const g = [];
  for (let i = 0; i < st.cols; i++) if (Math.random() < chance) g.push({ i, h: 1 + ((Math.random() * maxH) | 0), ph: rand(0, TAU) });
  return g;
}

function drawGrass(st, t, alpha) {
  const base = st.rows - 1;
  for (const b of st.grass) stalk(b.i, base, b.h, Math.sin(t * 0.8 + b.ph) * 0.35 * b.h, GRASS, alpha);
}

function makeFlies(st, n) {
  const f = [];
  for (let q = 0; q < n; q++) f.push({ x: rand(0, st.cols), y: rand(st.rows * 0.35, st.rows), ph: rand(0, TAU), sp: rand(0.15, 0.45), blink: rand(0.6, 1.4) });
  return f;
}

function drawFlies(st, t) {
  if (light.night < 0.05) return;
  for (const f of st.flies) {
    const x = f.x + Math.sin(t * f.sp + f.ph) * 7;
    const y = f.y + Math.sin(t * f.sp * 1.3 + f.ph * 2) * 4;
    const glow = Math.pow(Math.max(0, Math.sin(t * f.blink + f.ph)), 3);
    if (glow < 0.05) continue;
    ink(x, y, glow > 0.6 ? "*" : "·", FIREFLY, light.night * glow * 0.85);
  }
}

const SCENES = {
  // a meadow: flowers along the bottom, pollen in the air
  butterflies: {
    init(st) {
      initStars(st, 0.6);
      st.grass = makeGrass(st, 0.5, 2);
      st.flowers = [];
      const n = Math.round(st.cols / 6);
      for (let q = 0; q < n; q++) st.flowers.push({ i: rand(0, st.cols), h: 2 + ((Math.random() * 6) | 0), ph: rand(0, TAU), ch: pick("*o@+x"), c: pick(PETALS) });
      st.pollen = [];
      for (let q = 0; q < Math.round(st.cols / 12); q++) st.pollen.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.3, 0.9), ph: rand(0, TAU) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      drawGrass(st, t, 0.34);
      const base = st.rows - 1;
      for (const f of st.flowers) {
        const tip = stalk(f.i, base, f.h, Math.sin(t * 0.9 + f.ph) * 0.3 * f.h, STEM, 0.34);
        ink(tip, base - f.h, f.ch, f.c, 0.62);
      }
      for (const p of st.pollen) {
        p.y -= p.sp * dt;
        p.x += p.sp * 0.6 * dt;
        if (p.y < 0) p.y = st.rows;
        if (p.x > st.cols) p.x = 0;
        ink(p.x + Math.sin(t * 0.7 + p.ph) * 1.5, p.y, "·", POLLEN, 0.14 + 0.12 * Math.sin(t * 1.3 + p.ph));
      }
    },
  },

  // a pond: slow ripples on the water, lily pads the koi swim under
  koi: {
    init(st) {
      initStars(st, 1);
      st.pads = makePads(st, Math.max(3, Math.round((st.cols * st.rows) / 5600)), 4.5, 8, 0.5);
    },
    under(st, t) {
      drawStars(st, t);
      for (let j = 1; j < st.rows; j += 3) {
        for (let i = 0; i < st.cols; i++) {
          const n = vnoise(i * 0.08 + t * 0.22 + j * 3.1, j * 0.3 + t * 0.04, 11);
          if (n < 0.7) continue;
          ink(i, j, n > 0.8 ? "~" : "-", WATER, (n - 0.7) * 1.5);
        }
      }
    },
    over(st) {
      drawPads(st, 0.8);
    },
  },

  // deep water: specks drifting up out of the dark
  jellyfish: {
    init(st) {
      st.specks = [];
      const n = Math.round((st.cols * st.rows) / 200);
      for (let q = 0; q < n; q++) st.specks.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.25, 1.3), ph: rand(0, TAU), ch: pick("··.°o"), c: pick(DEEP), a: rand(0.12, 0.4) });
    },
    under(st, t, dt) {
      for (const p of st.specks) {
        p.y -= p.sp * dt;
        if (p.y < -1) {
          p.y = st.rows + 1;
          p.x = rand(0, st.cols);
        }
        ink(p.x + Math.sin(t * 0.4 + p.ph) * 1.2, p.y, p.ch, p.c, p.a);
      }
    },
  },

  // a marsh: cattails and reeds along the bottom over still water
  dragonflies: {
    init(st) {
      initStars(st, 0.6);
      st.flies = makeFlies(st, 10);
      st.reeds = [];
      const n = Math.round(st.cols / 4);
      for (let q = 0; q < n; q++) st.reeds.push({ i: rand(0, st.cols), h: 4 + ((Math.random() * 9) | 0), ph: rand(0, TAU), cat: Math.random() < 0.4 });
    },
    under(st, t) {
      drawStars(st, t);
      const base = st.rows - 1;
      for (let j = st.rows - 5; j < st.rows; j++) {
        for (let i = 0; i < st.cols; i++) {
          const n = vnoise(i * 0.1 + t * 0.15, j * 0.8, 5);
          if (n > 0.72) ink(i, j, "~", WATER, (n - 0.72) * 1.2);
        }
      }
      for (const r of st.reeds) {
        const tip = stalk(r.i, base, r.h, Math.sin(t * 0.6 + r.ph) * 0.18 * r.h, REED, 0.46);
        if (!r.cat) continue;
        paint(tip, base - r.h, CATTAIL, 0.85);
        paint(tip, base - r.h - 1, CATTAIL, 0.85);
        ink(tip, base - r.h - 2, "'", REED, 0.4);
      }
      drawFlies(st, t);
    },
  },

  // a pond bank: lily pads to sit on, grass, fireflies at night
  frogs: {
    init(st) {
      initStars(st, 0.6);
      st.pads = makePads(st, Math.max(4, Math.round((st.cols * st.rows) / 4200)), 5, 9, 0.3);
      st.grass = makeGrass(st, 0.7, 4);
      st.flies = makeFlies(st, 18);
    },
    under(st, t) {
      drawStars(st, t);
      drawPads(st, 0.7);
      drawGrass(st, t, 0.4);
      drawFlies(st, t);
    },
  },

  // open sky: slow clouds, stars at night
  cranes: {
    init(st) {
      initStars(st, 0.9);
      st.clouds = [];
      const n = Math.max(3, Math.round((st.cols * st.rows) / 5500));
      for (let q = 0; q < n; q++) st.clouds.push({ x: rand(-10, st.cols), y: rand(2, st.rows * 0.85), rx: rand(9, 22), ry: rand(2.2, 4.2), sp: rand(0.25, 0.7), seed: (Math.random() * 1e6) | 0 });
    },
    under(st, t, dt) {
      drawStars(st, t);
      for (const c of st.clouds) {
        c.x += c.sp * dt;
        if (c.x - c.rx > st.cols) {
          c.x = -c.rx;
          c.y = rand(2, st.rows * 0.85);
        }
        for (let j = Math.floor(c.y - c.ry); j <= Math.ceil(c.y + c.ry); j++) {
          for (let i = Math.floor(c.x - c.rx); i <= Math.ceil(c.x + c.rx); i++) {
            const e = sq((i + 0.5 - c.x) / c.rx) + sq((j + 0.5 - c.y) / c.ry);
            if (e >= 1) continue;
            const dens = (1 - e) * 0.75 + vnoise((i - c.x) * 0.22, j * 0.45, c.seed) * 0.55 - 0.35;
            if (dens < 0.12) continue;
            ink(i, j, dens > 0.55 ? "=" : dens > 0.35 ? "-" : ".", CLOUD, 0.1 + 0.3 * Math.min(1, dens));
          }
        }
      }
    },
  },

  // open water: shafts of light from the surface, drifting specks
  shoal: {
    init(st) {
      st.rays = [];
      for (let q = 0; q < 4; q++) st.rays.push({ x: rand(0.1, 0.9) * st.cols, w: rand(5, 11), slope: rand(0.2, 0.45), ph: rand(0, TAU), a: rand(0.05, 0.09) });
      st.specks = [];
      for (let q = 0; q < Math.round((st.cols * st.rows) / 260); q++) st.specks.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.1, 0.5), ph: rand(0, TAU), a: rand(0.08, 0.22) });
    },
    under(st, t, dt) {
      for (const r of st.rays) {
        const x0 = r.x + Math.sin(t * 0.08 + r.ph) * 5;
        const fade = Math.max(st.rows * 0.75, 1);
        for (let j = 0; j < fade; j++) {
          const fall = 1 - j / fade;
          const c = x0 + j * r.slope;
          for (let i = Math.floor(c - r.w); i <= Math.ceil(c + r.w); i++) {
            const off = Math.abs(i + 0.5 - c) / r.w;
            if (off < 1) paint(i, j, RAY, r.a * fall * (1 - off * off));
          }
        }
      }
      for (const p of st.specks) {
        p.y -= p.sp * dt;
        if (p.y < 0) p.y = st.rows;
        ink(p.x + Math.sin(t * 0.3 + p.ph) * 1.5, p.y, "·", WATER, p.a);
      }
    },
  },

  // mountains on the horizon, embers drifting up
  dragons: {
    init(st) {
      initStars(st, 0.7);
      st.far = new Float32Array(st.cols);
      st.near = new Float32Array(st.cols);
      for (let i = 0; i < st.cols; i++) {
        st.far[i] = st.rows * 0.8 - 10 * vnoise(i * 0.045, 3, 31) - 4 * vnoise(i * 0.12, 5, 32);
        st.near[i] = st.rows - 2 - 7 * vnoise(i * 0.06, 7, 33) - 3 * vnoise(i * 0.17, 9, 34);
      }
      st.embers = [];
      for (let q = 0; q < Math.round(st.cols / 5); q++) st.embers.push({ x: rand(0, st.cols), y: rand(st.rows * 0.3, st.rows), sp: rand(0.8, 2.4), ph: rand(0, TAU), a: rand(0.2, 0.55) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      drawRidge(st.far, MOUNT_FAR, 0.2);
      drawRidge(st.near, MOUNT, 0.36);
      const top = st.rows * 0.3;
      for (const p of st.embers) {
        p.y -= p.sp * dt;
        p.x += Math.sin(t * 0.8 + p.ph) * 0.6 * dt;
        if (p.y < top) {
          p.y = st.rows;
          p.x = rand(0, st.cols);
        }
        const flick = 0.5 + 0.5 * Math.sin(t * 6 + p.ph);
        ink(p.x, p.y, flick > 0.85 ? "*" : "·", EMBER, p.a * flick * clamp((p.y - top) / top, 0, 1));
      }
    },
  },
  // snowy hills under the stars, pines on the far ridge, snow falling
  wolves: {
    init(st) {
      initStars(st, 0.6);
      howlNotes.length = 0;
      st.g = WOLF_LANES.map((_, l) => {
        const g = new Float32Array(st.cols);
        for (let i = 0; i < st.cols; i++) g[i] = wolfGroundRow(l, i + 0.5, st.rows);
        return g;
      });
      st.pines = [];
      for (let i = 2; i < st.cols - 2; i++) if (hash2(i, 3, 61) < 0.07) st.pines.push({ i, h: 3 + ((hash2(i, 4, 62) * 4) | 0), l: hash2(i, 5, 63) < 0.6 ? 0 : 1 });
      st.snow = [];
      for (let q = 0; q < Math.round((st.cols * st.rows) / 180); q++) st.snow.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.8, 2.2), ph: rand(0, TAU), a: rand(0.12, 0.35) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      // painted pines standing on the far ridges
      for (const p of st.pines) {
        const base = Math.round(st.g[p.l][p.i]);
        const a = p.l ? 0.5 : 0.36;
        for (let q = 0; q <= p.h; q++) {
          const half = q === 0 ? 0 : Math.round(((p.h - q) / p.h) * (p.h * 0.45 + 0.5));
          for (let i = -half; i <= half; i++) paint(p.i + i, base - q, PINE, a * (q === 0 ? 0.8 : 1));
        }
        paint(p.i, base - p.h - 1, PINE, a * 0.7);
      }
      // soft snow banks: a lit crest fading down into the dark
      st.g.forEach((g, l) => {
        const a = [0.06, 0.075, 0.09, 0.1][l];
        const depth = 4;
        for (let i = 0; i < st.cols; i++) {
          const top = Math.round(g[i]);
          for (let q = 0; q < depth; q++) paint(i, top + q, SNOW, a * (q === 0 ? 1.6 : Math.pow(1 - q / depth, 1.6)));
        }
      });
      for (const p of st.snow) {
        p.y += p.sp * dt;
        p.x += Math.sin(t * 0.7 + p.ph) * 0.5 * dt;
        if (p.y > st.rows) {
          p.y = -1;
          p.x = rand(0, st.cols);
        }
        ink(p.x, p.y, p.a > 0.3 ? "*" : "·", SNOW, p.a);
      }
      for (let q = howlNotes.length - 1; q >= 0; q--) {
        const n = howlNotes[q];
        n.age += dt;
        if (n.age > n.life) {
          howlNotes.splice(q, 1);
          continue;
        }
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        const p = n.age / n.life;
        ink(n.x + Math.sin(n.age * 3) * 0.6, n.y, n.ch, HOWL, Math.min(1, n.age * 4) * (1 - p * p));
      }
    },
  },

  // a forest at night: trunks rooted in two planes of forest floor, each bear asleep at the foot of one
  bears: {
    init(st) {
      initStars(st, 0.45);
      sleepNotes.length = 0;
      st.g = BEAR_LANES.map((_, l) => {
        const g = new Float32Array(st.cols);
        for (let i = 0; i < st.cols; i++) g[i] = bearGroundRow(l, i + 0.5, st.rows);
        return g;
      });
      st.trees = [];
      const addTree = (x, lane, w) => {
        if (st.trees.some((o) => o.lane === lane && Math.abs(o.x - x) < o.w + w + 4)) return;
        st.trees.push({ x, lane, w, lean: rand(-0.025, 0.025), seed: (Math.random() * 1e6) | 0 });
      };
      // a tree behind each bear's back
      for (const e of entities) {
        if (e.A.id !== "bears" || e.leaving) continue;
        const k = scaleFor(e);
        addTree(e.x / R.cell - e.dir * 6.5 * k, e.lane, e.lane ? rand(3.2, 4.2) : rand(2, 2.6));
      }
      // and a few more, mostly on the far plane
      for (let q = 0; q < Math.round(st.cols / 18); q++) {
        const lane = Math.random() < 0.7 ? 0 : 1;
        addTree(rand(0, st.cols), lane, lane ? rand(2.8, 4) : rand(1.6, 2.6));
      }
      st.trees.sort((a, b) => a.lane - b.lane);
      st.ferns = [];
      for (let q = 0; q < Math.round(st.cols / 8); q++) {
        const lane = q % 2;
        const x = rand(0, st.cols);
        st.ferns.push({ x, lane, h: lane ? rand(2, 3.5) : rand(1.2, 2.2), ph: rand(0, TAU) });
      }
    },
    under(st, t, dt) {
      drawStars(st, t);
      for (const tr of st.trees) {
        const a = tr.lane ? 0.3 : 0.16;
        const base = st.g[tr.lane][Math.max(0, Math.min(st.cols - 1, Math.round(tr.x)))];
        for (let j = 0; j <= base + 1; j++) {
          const c = tr.x + (j - base) * tr.lean;
          // the trunk flares into roots over its last few rows
          const flare = Math.max(0, 1 - (base - j) / 4);
          const w = tr.w * (1 + 0.12 * (j / base) + 0.9 * flare * flare);
          for (let i = Math.floor(c - w); i <= Math.ceil(c + w); i++) {
            const off = (i + 0.5 - c) / w;
            if (Math.abs(off) > 1) continue;
            const groove = hash2(i, (j / 3) | 0, tr.seed) < 0.22;
            paint(i, j, groove || off > 0.45 ? TRUNK_DARK : TRUNK, a * (off < -0.4 ? 1.15 : 1));
          }
        }
        for (let q = 0; q < 3; q++) {
          const cx = tr.x + (hash2(q, 1, tr.seed) - 0.5) * tr.w * 6;
          const cy = hash2(q, 2, tr.seed) * 5;
          const r = tr.w * (1.6 + hash2(q, 3, tr.seed));
          for (let j = Math.floor(cy - r); j <= cy + r * 0.8; j++)
            for (let i = Math.floor(cx - r * 1.4); i <= cx + r * 1.4; i++) {
              const d = Math.hypot((i - cx) / 1.4, j - cy) / r;
              if (d < 1 && hash2(i, j, tr.seed + q) > d * 0.7) paint(i, j, d < 0.5 && j < cy ? CANOPY_LIT : CANOPY, a * 0.9 * (1 - d * 0.5));
            }
        }
      }
      // forest floor: a mossy crest fading down into the dark
      st.g.forEach((g, l) => {
        const a = l ? 0.13 : 0.09;
        for (let i = 0; i < st.cols; i++) {
          const top = Math.round(g[i]);
          for (let q = 0; q < 4; q++) paint(i, top + q, MOSS, a * (q === 0 ? 1.5 : Math.pow(1 - q / 4, 1.6)));
        }
      });
      for (const fe of st.ferns) {
        const y = st.g[fe.lane][Math.max(0, Math.min(st.cols - 1, Math.round(fe.x)))];
        const sw = Math.sin(t * 0.6 + fe.ph) * 0.3;
        const a = fe.lane ? 0.36 : 0.24;
        for (let q = 0; q < fe.h; q++) {
          ink(fe.x - 1 - q * 0.4 + sw, y - q, "\\", FERN, a);
          ink(fe.x + 1 + q * 0.4 + sw, y - q, "/", FERN, a);
        }
      }
      for (let q = sleepNotes.length - 1; q >= 0; q--) {
        const n = sleepNotes[q];
        n.age += dt;
        if (n.age > n.life) {
          sleepNotes.splice(q, 1);
          continue;
        }
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        const p = n.age / n.life;
        ink(n.x + Math.sin(n.age * 2) * 0.7, n.y, p > 0.4 || n.big ? "Z" : "z", DREAM, 0.85 * Math.min(1, n.age * 3) * (1 - p * p));
      }
    },
  },

  // a night wood: each owl on its own branch, leaves drifting down
  owls: {
    init(st) {
      initStars(st, 0.8);
      st.flies = makeFlies(st, 10);
      st.leaves = [];
      for (let q = 0; q < Math.round(st.cols / 14); q++) st.leaves.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.6, 1.6), ph: rand(0, TAU), ch: pick([",", "'", "`"]) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      drawFlies(st, t);
      drawBranches();
      for (const p of st.leaves) {
        p.y += p.sp * dt;
        if (p.y > st.rows) {
          p.y = -1;
          p.x = rand(0, st.cols);
        }
        ink(p.x + Math.sin(t * 0.9 + p.ph) * 2, p.y, p.ch, LEAF_FALL, 0.3);
      }
    },
  },

  // a cave: stalactites above, stalagmites below, water dripping
  bats: {
    init(st) {
      st.tites = [];
      st.mites = [];
      for (let i = 0; i < st.cols; i++) {
        if (Math.random() < 0.3) st.tites.push({ i, L: 1 + ((Math.pow(Math.random(), 2) * 10) | 0) });
        if (Math.random() < 0.18) st.mites.push({ i, L: 1 + ((Math.pow(Math.random(), 2) * 6) | 0) });
      }
      st.drops = st.tites.filter((c) => c.L > 3).slice(0, 10).map((c) => ({ i: c.i, from: c.L, y: rand(c.L, st.rows), sp: rand(7, 13) }));
    },
    under(st, t, dt) {
      for (const c of st.tites) {
        for (let k = 0; k < c.L; k++) {
          const a = 0.5 - 0.25 * (k / c.L);
          ink(c.i, k, k === c.L - 1 ? "V" : "|", ROCK, a);
          if (c.L > 5 && k < c.L / 3) {
            ink(c.i - 1, k, "|", ROCK, a * 0.7);
            ink(c.i + 1, k, "|", ROCK, a * 0.7);
          }
        }
      }
      for (const c of st.mites) for (let k = 0; k < c.L; k++) ink(c.i, st.rows - 1 - k, k === c.L - 1 ? "^" : "|", ROCK, 0.3 - 0.12 * (k / c.L));
      for (const d of st.drops) {
        d.y += d.sp * dt;
        if (d.y > st.rows + 4) d.y = d.from;
        if (d.y < st.rows) ink(d.i, d.y, "'", WATER, 0.45);
      }
    },
  },
};

// a branch under each owl, reaching in from the nearer side of the screen
function drawBranches() {
  for (const e of entities) {
    if (e.leaving || e.A.id !== "owls") continue;
    const k = scaleFor(e);
    const j = Math.floor((e.y + 8.6 * k * R.cell) / R.cell);
    const ci = e.x / R.cell;
    const left = e.x < R.W / 2;
    const i0 = left ? 0 : Math.floor(ci - 8 * k);
    const i1 = left ? Math.ceil(ci + 8 * k) : R.cols - 1;
    const tip = left ? i1 : i0;
    const len = i1 - i0 || 1;
    for (let i = i0; i <= i1; i++) {
      const fromTip = Math.abs(i - tip) / len; // 0 at the tip, 1 at the trunk
      const jj = j + Math.round(fromTip * len * 0.05);
      const thick = 1 + Math.round(fromTip * 1.6);
      for (let r = 0; r < thick; r++) paint(i, jj + r, hash2(i, jj + r, 3) > 0.8 ? BARK_DARK : r ? BARK_DARK : BARK, 0.92);
      if (hash2(i, j, 5) < 0.07 && fromTip > 0.15) {
        ink(i, jj - 1, left ? "/" : "\\", BARK, 0.6);
        ink(i + (left ? 1 : -1), jj - 2, pick2(i, j), LEAF, 0.6);
      }
    }
  }
}

function pick2(i, j) {
  return hash2(i, j, 9) > 0.5 ? "&" : "*";
}

function drawRidge(r, c, a) {
  const n = r.length;
  for (let i = 0; i < n; i++) {
    const y = Math.round(r[i]);
    const yp = Math.round(r[Math.max(0, i - 1)]);
    const yn = Math.round(r[Math.min(n - 1, i + 1)]);
    let ch = yn < y ? "/" : yn > y ? "\\" : "_";
    if (yp > y && yn > y) ch = "^";
    ink(i, y, ch, c, a);
    for (let j = y + 1; j < yn; j++) ink(i, j, "\\", c, a); // steep descent
    for (let j = yn + 1; j < y; j++) ink(i + 1, j, "/", c, a); // steep climb
    if (hash2(i, y, 77) < 0.25) ink(i, y + 2 + ((hash2(i, 5, 78) * 3) | 0), ".", c, a * 0.4);
  }
}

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
  for (let g = 0; g < sceneInk.length; g += 8) {
    const i = sceneInk[g];
    const j = sceneInk[g + 1];
    if (!sceneInk[g + 7] && occ[j * R.cols + i] >= 0) continue;
    ctx.fillStyle = `rgba(${clamp(sceneInk[g + 2], 0, 255) | 0},${clamp(sceneInk[g + 3], 0, 255) | 0},${clamp(sceneInk[g + 4], 0, 255) | 0},${sceneInk[g + 5].toFixed(3)})`;
    ctx.fillText(sceneInk[g + 6], i * R.cell + half, j * R.cell + half);
  }
}

// Large or high-DPI screens can make a full frame expensive. When the average
// frame cost gets close to the 60 fps budget, drop to ~30 fps; go back up
// once it is comfortably cheap again.
let last = 0;
let frameCost = 0;
let throttled = false;
function frame(now) {
  requestAnimationFrame(frame);
  // a zero-sized window (still loading, minimised) has nothing to draw into
  if (!R.W || !R.H) return;
  if (throttled && last && now - last < 31) return;
  const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
  last = now;
  const t0 = performance.now();
  step(dt);
  render(dt);
  frameCost = lerp(frameCost, performance.now() - t0, 0.05);
  if (!throttled && frameCost > 11) throttled = true;
  else if (throttled && frameCost < 6) throttled = false;
}

/* =========================================================================
   UI: greeting, clock, search
   ========================================================================= */

const $ = (id) => document.getElementById(id);

function updateClock() {
  const now = new Date();
  updateLight(now);
  const h = now.getHours();
  const name = settings.name.trim();
  let greet;
  if (h < 5 || h >= 22) greet = name ? `Still up, ${name}?` : "Still up?";
  else {
    const part = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    greet = name ? `${part}, ${name}` : part;
  }
  $("greeting").textContent = greet;

  const date = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: !settings.clock24 });
  $("clock").textContent = `${date} · ${time}`.toUpperCase();
}

function looksLikeUrl(text) {
  if (/\s/.test(text)) return false;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return true;
  if (/^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/.*)?$/i.test(text)) return true;
  const m = /^[^\s/:]+\.([a-z]{2,})(:\d+)?(\/.*)?$/i.exec(text);
  if (!m) return false;
  // "node.js" or "config.json" alone is more likely a search than a site;
  // with a port, a path or "www." it is treated as an address again.
  if (m[2] || m[3] || /^www\./i.test(text)) return true;
  return !FILE_LIKE_TLDS.has(m[1].toLowerCase());
}

const FILE_LIKE_TLDS = new Set([
  "js", "mjs", "cjs", "ts", "tsx", "jsx", "json", "md", "txt", "py", "rb", "php", "java", "kt", "swift",
  "c", "h", "cpp", "hpp", "cs", "rs", "html", "htm", "css", "scss", "xml", "yml", "yaml", "toml", "ini",
  "cfg", "lock", "log", "csv", "sql", "sh", "bat", "exe", "dmg", "pdf", "doc", "docx", "xls", "xlsx",
  "ppt", "pptx", "png", "jpg", "jpeg", "gif", "svg", "webp", "mp3", "mp4", "mov", "wav", "zip", "tar", "gz",
]);

function setupComposer() {
  const form = $("composer");
  const input = $("query");
  const send = $("send");
  input.addEventListener("input", () => {
    send.disabled = input.value.trim() === "";
  });
  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    if (looksLikeUrl(text)) {
      const local = /^(localhost|127\.|\d{1,3}(\.\d{1,3}){3})/i.test(text);
      window.location.href = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `${local ? "http" : "https"}://${text}`;
    } else if (typeof chrome !== "undefined" && chrome.search && chrome.search.query) {
      chrome.search.query({ text, disposition: "CURRENT_TAB" });
    } else {
      window.location.href = `https://www.google.com/search?q=${encodeURIComponent(text)}`;
    }
  });
}

function faviconUrl(pageUrl) {
  if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.getURL) {
    const u = new URL(chrome.runtime.getURL("/_favicon/"));
    u.searchParams.set("pageUrl", pageUrl);
    u.searchParams.set("size", "32");
    return u.toString();
  }
  return "";
}

/* =========================================================================
   UI: bookmarks bar
   Chrome hides its own bookmarks bar on overridden new tab pages unless it is
   pinned open, so the page draws a slim one of its own from chrome.bookmarks.
   ========================================================================= */

const hasBookmarks = typeof chrome !== "undefined" && chrome.bookmarks && chrome.bookmarks.getTree;
const FOLDER_SVG =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>';
const CHEVRON_SVG =
  '<svg class="bm-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

const bm = { barNodes: [], overflow: [], menus: [], renderTimer: 0 };

function bookmarkLabel(node) {
  const title = (node.title || "").trim();
  if (title) return title;
  if (!node.url) return "Untitled folder";
  try {
    return new URL(node.url).hostname.replace(/^www\./, "") || node.url;
  } catch {
    return node.url;
  }
}

// Pages an extension page can't open with a plain link (chrome://, file://, ...)
function needsTabsApi(url) {
  return !/^(https?|ftp):/i.test(url);
}

function openBookmark(url, background) {
  if (/^javascript:/i.test(url)) return; // bookmarklets can't run on this page
  if (typeof chrome !== "undefined" && chrome.tabs) {
    if (background) chrome.tabs.create({ url, active: false });
    else chrome.tabs.update({ url });
  } else if (background) {
    window.open(url, "_blank", "noopener");
  } else {
    window.location.href = url;
  }
}

function bookmarkEl(node, inMenu) {
  let el;
  if (node.url) {
    el = document.createElement("a");
    el.href = node.url;
    el.title = `${node.title || ""}\n${node.url}`.trim();
    if (/^javascript:/i.test(node.url)) el.title = "Bookmarklets can't run on the new tab page";
    const icon = faviconUrl(node.url);
    if (icon) {
      const img = document.createElement("img");
      img.src = icon;
      img.alt = "";
      img.loading = "lazy";
      el.append(img);
    }
    const handle = (ev) => {
      const background = ev.button === 1 || ev.ctrlKey || ev.metaKey;
      if (!needsTabsApi(node.url) && !inMenu) return; // let the browser handle normal links
      ev.preventDefault();
      if (ev.type === "click" && ev.button !== 0) return;
      openBookmark(node.url, background || ev.shiftKey);
      if (!background) closeMenus();
    };
    el.addEventListener("click", handle);
    el.addEventListener("auxclick", (ev) => ev.button === 1 && handle(ev));
  } else {
    el = document.createElement("button");
    el.type = "button";
    el.className = "bm-folder";
    el.setAttribute("aria-haspopup", "menu");
    el.title = node.title || "";
    el.insertAdjacentHTML("afterbegin", FOLDER_SVG);
  }
  el.classList.add("bm-item");
  const span = document.createElement("span");
  span.textContent = bookmarkLabel(node);
  el.append(span);
  if (!node.url && inMenu) el.insertAdjacentHTML("beforeend", CHEVRON_SVG);
  return el;
}

/* ---------- menus ---------- */

function closeMenus(fromLevel = 0) {
  while (bm.menus.length > fromLevel) {
    const m = bm.menus.pop();
    m.anchor.classList.remove("open");
    m.anchor.setAttribute("aria-expanded", "false");
    m.el.remove();
  }
}

function openMenu(children, anchor, level) {
  closeMenus(level);
  const menu = document.createElement("div");
  menu.className = "bm-menu";
  menu.setAttribute("role", "menu");

  if (!children.length) {
    const empty = document.createElement("div");
    empty.className = "bm-empty";
    empty.textContent = "(empty)";
    menu.append(empty);
  }
  for (const child of children) {
    const row = bookmarkEl(child, true);
    row.setAttribute("role", "menuitem");
    if (child.url) {
      row.addEventListener("pointerenter", () => closeMenus(level + 1));
    } else {
      const open = () => {
        if (bm.menus[level + 1] && bm.menus[level + 1].anchor === row) return;
        openMenu(child.children || [], row, level + 1);
      };
      row.addEventListener("pointerenter", open);
      row.addEventListener("click", open);
    }
    menu.append(row);
  }

  document.body.append(menu);
  anchor.classList.add("open");
  anchor.setAttribute("aria-expanded", "true");
  bm.menus.push({ el: menu, anchor });

  // place it: below the bar for the first level, beside the row for submenus
  const a = anchor.getBoundingClientRect();
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  let x, y;
  if (level === 0) {
    x = Math.min(a.left, vw - w - 8);
    y = a.bottom + 4;
  } else {
    x = a.right + 2;
    if (x + w > vw - 8) x = a.left - w - 2;
    y = a.top - 4;
  }
  y = Math.min(y, vh - h - 8);
  menu.style.left = `${Math.max(8, x)}px`;
  menu.style.top = `${Math.max(8, y)}px`;
}

function toggleBarMenu(children, anchor) {
  if (bm.menus[0] && bm.menus[0].anchor === anchor) closeMenus();
  else openMenu(children, anchor, 0);
}

function wireBarFolder(el, getChildren) {
  el.addEventListener("click", () => toggleBarMenu(getChildren(), el));
  // like Chrome: once a menu is open, hovering another folder switches to it
  el.addEventListener("pointerenter", () => {
    if (bm.menus.length && bm.menus[0].anchor !== el) openMenu(getChildren(), el, 0);
  });
}

/* ---------- bar ---------- */

function layoutBookmarks() {
  const items = $("bmItems");
  const more = $("bmMore");
  const kids = [...items.children];
  kids.forEach((k) => (k.hidden = false));
  more.hidden = true;
  const fits = () => {
    const limit = items.clientWidth;
    let cut = kids.length;
    for (let i = 0; i < kids.length; i++) {
      if (kids[i].offsetLeft + kids[i].offsetWidth > limit + 1) {
        cut = i;
        break;
      }
    }
    return cut;
  };
  let cut = fits();
  if (cut < kids.length) {
    more.hidden = false;
    cut = fits();
  }
  kids.forEach((k, i) => (k.hidden = i >= cut));
  bm.overflow = bm.barNodes.slice(cut);
  if (bm.menus[0] && bm.menus[0].anchor.hidden) closeMenus();
}

function renderBookmarks() {
  const bar = $("bmBar");
  const on = hasBookmarks && settings.bookmarks;
  bar.hidden = !on;
  document.body.classList.toggle("bm-on", on);
  if (!on) {
    closeMenus();
    return;
  }
  chrome.bookmarks.getTree((tree) => {
    const roots = (tree && tree[0] && tree[0].children) || [];
    const barFolder = roots.find((n) => n.id === "1") || roots[0];
    const otherFolder = roots.find((n) => n.id === "2") || roots[1];
    closeMenus();

    const items = $("bmItems");
    items.replaceChildren();
    bm.barNodes = (barFolder && barFolder.children) || [];
    for (const node of bm.barNodes) {
      const el = bookmarkEl(node, false);
      if (!node.url) wireBarFolder(el, () => node.children || []);
      items.append(el);
    }
    if (!bm.barNodes.length) {
      const empty = document.createElement("span");
      empty.className = "bm-empty";
      empty.textContent = "Bookmarks you add to the bookmarks bar show up here";
      items.append(empty);
      bm.barNodes = [null];
    }

    const other = $("bmOther");
    other.replaceChildren();
    if (otherFolder && otherFolder.children && otherFolder.children.length) {
      const el = bookmarkEl({ title: otherFolder.title || "Other bookmarks" }, false);
      wireBarFolder(el, () => otherFolder.children);
      other.append(el);
    }
    other.hidden = !other.children.length;

    layoutBookmarks();
  });
}

function scheduleBookmarksRender() {
  clearTimeout(bm.renderTimer);
  bm.renderTimer = setTimeout(renderBookmarks, 120);
}

function setupBookmarks() {
  if (!hasBookmarks) {
    $("bmBar").hidden = true;
    return;
  }
  wireBarFolder($("bmMore"), () => bm.overflow.filter(Boolean));
  for (const evt of ["onCreated", "onRemoved", "onChanged", "onMoved", "onChildrenReordered", "onImportEnded"]) {
    if (chrome.bookmarks[evt]) chrome.bookmarks[evt].addListener(scheduleBookmarksRender);
  }
  window.addEventListener("resize", () => {
    closeMenus();
    if (settings.bookmarks) layoutBookmarks();
  });
  document.addEventListener("pointerdown", (ev) => {
    if (bm.menus.length && !ev.target.closest(".bm-menu, .bm-folder, .bm-more")) closeMenus();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && bm.menus.length) closeMenus();
  });
  window.addEventListener("blur", () => closeMenus());
  renderBookmarks();
}

/* =========================================================================
   UI: animal picker
   ========================================================================= */

// small line icons for the animal picker (24-unit grid, stroked with currentColor)
const ANIMAL_ICONS = {
  butterflies:
    '<path d="M12 8v10M12 8l-2-3M12 8l2-3M12 11c-2-4-7-6-8-3s2 6 8 4M12 11c2-4 7-6 8-3s-2 6-8 4M12 13c-2 1-5 3-4 5s3 0 4-3M12 13c2 1 5 3 4 5s-3 0-4-3" />',
  koi: '<path d="M3 12c3-4 9-5 13 0-4 5-10 4-13 0zM16 12l5-3.5v7z" /><circle cx="7" cy="11.5" r=".6" fill="currentColor" />',
  jellyfish: '<path d="M5 12a7 7 0 0 1 14 0zM8 12v3c0 2-1 3 0 5M12 12v7M16 12v3c0 2 1 3 0 5" />',
  dragonflies:
    '<circle cx="12" cy="5" r="1.4" /><path d="M12 6.5V21M12 9c-3-2-8-2-8 0s5 2 8 0M12 9c3-2 8-2 8 0s-5 2-8 0M12 12c-3-1-7-1-7 .8s4 1.2 7-.8M12 12c3-1 7-1 7 .8s-4 1.2-7-.8" />',
  frogs:
    '<path d="M4 15c0-4 3.5-6 8-6s8 2 8 6-3.5 4-8 4-8 0-8-4zM9 15.5c2 1 4 1 6 0" /><circle cx="8" cy="8" r="2" /><circle cx="16" cy="8" r="2" />',
  cranes: '<path d="M4 11.5c3-2.5 8-2.5 11 0-3 2.5-8 2.5-11 0zM15 11.5c1.5-2.5 0-5 1-7M16 4.5l4 1.5M9.5 13.5V21M12 13.5l1.5 7.5" />',
  dragons:
    '<path d="M12 4v13c0 2 1.5 3.5 3.5 3M12 7C10 5 6 4.5 3 6.5c1.6.8 2 2.4 2.6 3.5 1-.8 2.2-.8 3 0 .9-.8 2.4-.8 3.4 0M12 7c2-2 6-2.5 9-.5-1.6.8-2 2.4-2.6 3.5-1-.8-2.2-.8-3 0-.9-.8-2.4-.8-3.4 0M10.4 3.6 12 2l1.6 1.6" />',
  shoal: '<path d="M3 9c1.5-1.6 3.6-1.6 5.2 0-1.6 1.6-3.7 1.6-5.2 0zM8.2 9l1.6-1.2v2.4zM10 15.5c1.5-1.6 3.6-1.6 5.2 0-1.6 1.6-3.7 1.6-5.2 0zM15.2 15.5l1.6-1.2v2.4zM13.5 6c1.5-1.6 3.6-1.6 5.2 0-1.6 1.6-3.7 1.6-5.2 0zM18.7 6l1.6-1.2v2.4z" />',
  wolves: '<path d="M5 21v-6l2-4 2-3 .5-4 2.5 3 3-2.5 1 4 3.5 1.5-.5 1.5-3 .5-2 3 1 5.5" /><path d="M12 10.5h.01" />',
  bears: '<path d="M4 18c0-4 3-7 8-7 3 0 4.5 1 5.5 2.5L20 14c1 .5 1 2 0 2.5L18 17v1zM7 12.5 6.5 11M14 11l.5-1.5M15 21h6M3 21h9" /><path d="M18.5 14.5h.01" />',
  owls: '<path d="M7 4.5 8.5 7M17 4.5 15.5 7M6 10c0-2.5 2.7-4 6-4s6 1.5 6 4v5c0 3-2.7 5-6 5s-6-2-6-5zM11.3 13 12 14l.7-1M10 20v1.5M14 20v1.5" /><circle cx="9.5" cy="10.5" r="1.7" /><circle cx="14.5" cy="10.5" r="1.7" />',
  bats: '<path d="M12 9.5c-.9 0-1.4.8-1.4 1.8v1.5c0 1 .6 1.7 1.4 1.7s1.4-.7 1.4-1.7v-1.5c0-1-.5-1.8-1.4-1.8zM10.8 8.2l.4 1.6M13.2 8.2l-.4 1.6M10.6 11.5C8.5 8.5 5.5 7.5 2.5 8.5c1 1 1.4 2.4 1.4 3.8 1-.6 2-.6 2.9.2.8-.8 2-.9 3-.2M13.4 11.5c2.1-3 5.1-4 8.1-3-1 1-1.4 2.4-1.4 3.8-1-.6-2-.6-2.9.2-.8-.8-2-.9-3-.2" />',
};

function animalIcon(id) {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ANIMAL_ICONS[id] || ""}</svg>`;
}

function setupPicker() {
  const root = $("picker");
  const toggle = $("animalToggle");
  const menu = $("animalMenu");
  const dot = $("animalDot");
  const label = $("animalLabel");

  const options = ANIMALS.map((A, n) => {
    const o = document.createElement("div");
    o.className = "animal-option";
    o.id = `animal-${A.id}`;
    o.setAttribute("role", "option");
    o.dataset.value = A.id;
    const d = document.createElement("span");
    d.className = "animal-icon";
    d.style.setProperty("--swatch", `rgb(${A.swatch.join(",")})`);
    d.innerHTML = animalIcon(A.id);
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = A.label;
    o.append(d, name);
    o.addEventListener("click", () => {
      choose(A.id);
      setOpen(false, true);
    });
    o.addEventListener("pointermove", () => setActive(n));
    menu.append(o);
    return o;
  });

  let active = 0;
  function setActive(i) {
    active = (i + options.length) % options.length;
    options.forEach((o, k) => o.classList.toggle("active", k === active));
    menu.setAttribute("aria-activedescendant", options[active].id);
    options[active].scrollIntoView({ block: "nearest" });
  }

  function choose(id) {
    switchAnimal(id);
    sync();
  }

  function setOpen(open, refocus = false) {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      setActive(Math.max(0, ANIMALS.findIndex((a) => a.id === current)));
      menu.focus();
    } else if (refocus) {
      toggle.focus();
    }
  }

  function sync() {
    const A = ANIMAL_BY_ID[current];
    if (!A) return;
    dot.style.setProperty("--swatch", `rgb(${A.swatch.join(",")})`);
    dot.innerHTML = animalIcon(A.id);
    label.textContent = A.label;
    toggle.title = `Animal: ${A.label}`;
    options.forEach((o) => o.setAttribute("aria-selected", String(o.dataset.value === current)));
    syncTweaks();
  }

  toggle.addEventListener("click", () => setOpen(menu.hidden));
  toggle.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      setOpen(true);
    }
  });
  menu.addEventListener("keydown", (ev) => {
    if (ev.key === "ArrowDown") setActive(active + 1);
    else if (ev.key === "ArrowUp") setActive(active - 1);
    else if (ev.key === "Home") setActive(0);
    else if (ev.key === "End") setActive(options.length - 1);
    else if (ev.key === "Enter" || ev.key === " ") {
      choose(ANIMALS[active].id);
      setOpen(false, true);
    } else if (ev.key === "Escape" || ev.key === "Tab") {
      setOpen(false, ev.key === "Escape");
      if (ev.key === "Tab") return;
    } else return;
    ev.preventDefault();
    ev.stopPropagation();
  });
  document.addEventListener("pointerdown", (ev) => {
    if (!menu.hidden && !root.contains(ev.target)) setOpen(false);
  });
  window.addEventListener("blur", () => setOpen(false));

  return sync;
}

/* =========================================================================
   UI: market widget
   ========================================================================= */

// Prices come straight from Euronext's own historical-price download (no key,
// no account): one request returns about two years of daily prices, which
// covers every period. The latest row is today's price, delayed ~15 minutes.
const MARKET_RANGES = {
  "1D": { months: 0, label: "1 day" },
  "1M": { months: 1, label: "1 month" },
  "6M": { months: 6, label: "6 months" },
  "1Y": { months: 12, label: "1 year" },
  "2Y": { months: 24, label: "2 years" },
};
const MARKET_TTL = 10 * 60 * 1000;
const MARKET_CODE = /^[A-Z]{2}[A-Z0-9]{9}[0-9]-[A-Z]{4}$/;
let marketShown = null;
let marketReq = 0;
let marketTyping = 0;

function marketSymbol() {
  const s = (settings.marketSymbol || "").trim().toUpperCase();
  return MARKET_CODE.test(s) ? s : "";
}

async function marketCacheGet(key) {
  try {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) return (await chrome.storage.local.get(key))[key] || null;
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function marketCacheSet(key, data) {
  try {
    if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) chrome.storage.local.set({ [key]: data });
    else localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* best effort */
  }
}

// "Date;Open;High;Low;Last;Close;…" with dates as dd/mm/yyyy, newest first
function parseEuronext(csv, code) {
  const points = [];
  for (const line of csv.split(/\r?\n/)) {
    const f = line.split(";");
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(f[0]);
    if (!m) continue;
    const v = parseFloat(f[4]);
    if (!Number.isFinite(v) || v <= 0) continue;
    points.push([Date.UTC(+m[3], +m[2] - 1, +m[1], 12), v, parseFloat(f[1]), parseFloat(f[2]), parseFloat(f[3])]);
  }
  if (points.length < 2) return null;
  points.sort((p, q) => p[0] - q[0]);
  const lastP = points[points.length - 1];
  const price = lastP[1];
  const prev = points[points.length - 2][1];
  const day = (price / prev - 1) * 100;
  const ok = (x) => Number.isFinite(x) && x > 0;
  const session = { date: lastP[0], prev, open: ok(lastP[2]) ? lastP[2] : prev, high: ok(lastP[3]) ? lastP[3] : Math.max(price, prev), low: ok(lastP[4]) ? lastP[4] : Math.min(price, prev) };
  return { code, currency: code.endsWith("-XOSL") ? "NOK" : "EUR", price, day, session, points: points.map((p) => [p[0], p[1]]) };
}

async function loadMarket() {
  const box = $("market");
  if (!settings.market) {
    box.hidden = true;
    return;
  }
  box.hidden = false;
  const code = marketSymbol();
  if (!code) return renderMarketError("Check the Euronext code in Tweaks");
  const key = `market:${code}`;
  const req = ++marketReq;
  const cached = await marketCacheGet(key);
  if (req !== marketReq) return;
  if (cached) renderMarket(cached);
  if (cached && Date.now() - cached.at < MARKET_TTL) return;
  try {
    const day = (d) => d.toISOString().slice(0, 10);
    const end = new Date();
    const start = new Date(end.getTime() - 745 * 864e5);
    const url = `https://live.euronext.com/en/ajax/AwlHistoricalPrice/getFullDownloadAjax/${encodeURIComponent(code)}?format=csv&decimal_separator=.&date_form=d%2Fm%2FY&op=&adjusted=&base100=&startdate=${day(start)}&enddate=${day(end)}`;
    const res = await fetch(url, { credentials: "omit" });
    if (!res.ok) throw new Error(String(res.status));
    const data = parseEuronext(await res.text(), code);
    if (!data) throw new Error("empty");
    data.at = Date.now();
    if (req !== marketReq) return;
    marketCacheSet(key, data);
    renderMarket(data);
  } catch {
    if (req !== marketReq) return;
    if (cached) $("market").classList.add("stale");
    else renderMarketError("Couldn't load the price");
  }
}

function marketLabelParts() {
  const label = (settings.marketLabel || "").trim() || marketSymbol();
  const i = label.indexOf("·");
  return i < 0 ? [label, ""] : [label.slice(0, i).trim(), label.slice(i + 1).trim()];
}

function fmtMoney(v, cur) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: cur || "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  } catch {
    return v.toFixed(2);
  }
}

function fmtPct(v) {
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
}

function renderMarketError(msg) {
  const box = $("market");
  marketShown = null;
  box.classList.remove("up", "down", "stale");
  $("mkSym").textContent = marketLabelParts()[0] || "—";
  $("mkName").textContent = msg;
  $("mkPrice").textContent = "—";
  $("mkChange").textContent = "";
  $("mkChange").className = "mk-change";
  $("mkArea").removeAttribute("d");
  $("mkLine").removeAttribute("d");
  $("mkPeriod").textContent = "";
}

function renderMarket(d) {
  marketShown = d;
  const box = $("market");
  const oneDay = settings.marketRange === "1D" && d.session;
  $("mkDay").setAttribute("visibility", oneDay ? "visible" : "hidden");
  $("mkLine").setAttribute("visibility", oneDay ? "hidden" : "visible");
  $("mkArea").setAttribute("visibility", oneDay ? "hidden" : "visible");
  if (oneDay) return renderDay(d);
  $("mkChart").querySelector("title").textContent = "";
  // only the chosen period, from the two years we hold
  const from = new Date();
  from.setMonth(from.getMonth() - MARKET_RANGES[settings.marketRange].months);
  let pts = d.points.filter((p) => p[0] >= from.getTime());
  if (pts.length < 2) pts = d.points.slice(-2);
  d.view = pts;
  const first = pts[0][1];
  const lastV = pts[pts.length - 1][1];
  const period = (lastV / first - 1) * 100;
  box.classList.toggle("up", period >= 0);
  box.classList.toggle("down", period < 0);
  box.classList.toggle("stale", Date.now() - d.at > MARKET_TTL * 6);
  box.title = `Updated ${new Date(d.at).toLocaleString(undefined, { dateStyle: "short", timeStyle: "short" })} · Euronext, delayed ~15 min`;
  const [sym, name] = marketLabelParts();
  $("mkSym").textContent = sym;
  $("mkName").textContent = name;
  showQuote(d.price, d.day);
  const per = $("mkPeriod");
  per.textContent = fmtPct(period);
  per.className = "mk-period " + (period >= 0 ? "up" : "down");

  // the line, scaled to fill the box with a little headroom
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) {
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  const pad = (hi - lo) * 0.12 || 1;
  lo -= pad;
  hi += pad;
  const t0 = pts[0][0];
  const span = pts[pts.length - 1][0] - t0 || 1;
  d.xy = pts.map((p) => [((p[0] - t0) / span) * 200, 56 - ((p[1] - lo) / (hi - lo)) * 56]);
  const line = d.xy.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("");
  $("mkLine").setAttribute("d", line);
  $("mkArea").setAttribute("d", `${line}L200 56L0 56Z`);
  $("mkChart").setAttribute("aria-label", `${sym}: ${fmtPct(period)} over ${MARKET_RANGES[settings.marketRange].label}`);
}

// one day: the session's low-high range, the previous close as a dashed mark,
// the opening price as a small tick and the latest price as a bright bar
function renderDay(d) {
  const box = $("market");
  const S = d.session;
  d.view = null;
  d.xy = null;
  const up = d.day >= 0;
  box.classList.toggle("up", up);
  box.classList.toggle("down", !up);
  box.classList.toggle("stale", Date.now() - d.at > MARKET_TTL * 6);
  const [sym, name] = marketLabelParts();
  $("mkSym").textContent = sym;
  $("mkName").textContent = name;
  showQuote(d.price, d.day);
  const per = $("mkPeriod");
  per.textContent = fmtPct(d.day);
  per.className = "mk-period " + (up ? "up" : "down");

  let lo = Math.min(S.low, S.prev, d.price);
  let hi = Math.max(S.high, S.prev, d.price);
  const pad = (hi - lo) * 0.1 || hi * 0.002;
  lo -= pad;
  hi += pad;
  const X = (v) => (((v - lo) / (hi - lo)) * 200).toFixed(2);
  const range = $("mkDayRange");
  range.setAttribute("x", X(S.low));
  range.setAttribute("width", Math.max(1, X(S.high) - X(S.low)));
  for (const [id, v] of [["mkDayPrev", S.prev], ["mkDayOpen", S.open], ["mkDayLast", d.price]]) {
    $(id).setAttribute("x1", X(v));
    $(id).setAttribute("x2", X(v));
  }
  const cur = d.currency;
  $("mkDayLow").textContent = fmtMoney(S.low, cur);
  $("mkDayHigh").textContent = fmtMoney(S.high, cur);
  $("mkChart").setAttribute("aria-label", `${sym}: ${fmtPct(d.day)} today. Low ${fmtMoney(S.low, cur)}, high ${fmtMoney(S.high, cur)}, previous close ${fmtMoney(S.prev, cur)}.`);
  $("mkChart").querySelector("title").textContent = `Previous close ${fmtMoney(S.prev, cur)} · Open ${fmtMoney(S.open, cur)} · Low ${fmtMoney(S.low, cur)} · High ${fmtMoney(S.high, cur)}`;
}

function showQuote(price, pct, date) {
  const cur = marketShown ? marketShown.currency : "EUR";
  $("mkPrice").textContent = fmtMoney(price, cur);
  const ch = $("mkChange");
  if (date) {
    ch.textContent = date;
    ch.className = "mk-change";
  } else if (typeof pct === "number") {
    ch.textContent = fmtPct(pct);
    ch.className = "mk-change " + (pct >= 0 ? "up" : "down");
  } else {
    ch.textContent = "";
  }
  $("mkPrice").parentElement.classList.toggle("hovering", !!date);
}

function setupMarket() {
  const ranges = $("mkRanges");
  for (const id of Object.keys(MARKET_RANGES)) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = id;
    b.setAttribute("aria-label", MARKET_RANGES[id].label);
    b.addEventListener("click", () => {
      settings.marketRange = id;
      saveSettings();
      syncRanges();
      if (marketShown) renderMarket(marketShown);
      else loadMarket();
    });
    ranges.append(b);
  }
  const syncRanges = () => {
    for (const b of ranges.children) b.setAttribute("aria-pressed", String(b.textContent === settings.marketRange));
  };
  syncRanges();

  // hovering the chart reads off the price on that day
  const chart = $("mkChart");
  const cursor = $("mkCursor");
  chart.addEventListener("pointermove", (ev) => {
    const d = marketShown;
    if (!d || !d.xy) return;
    const r = chart.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * 200;
    let best = 0;
    for (let i = 1; i < d.xy.length; i++) if (Math.abs(d.xy[i][0] - x) < Math.abs(d.xy[best][0] - x)) best = i;
    cursor.setAttribute("x1", d.xy[best][0]);
    cursor.setAttribute("x2", d.xy[best][0]);
    cursor.setAttribute("visibility", "visible");
    showQuote(d.view[best][1], null, new Date(d.view[best][0]).toLocaleDateString(undefined, { day: "numeric", month: "short", year: settings.marketRange === "1M" || settings.marketRange === "6M" ? undefined : "2-digit" }));
  });
  chart.addEventListener("pointerleave", () => {
    cursor.setAttribute("visibility", "hidden");
    if (marketShown) showQuote(marketShown.price, marketShown.day);
  });

  loadMarket();
  // keep it current on a tab that stays open
  setInterval(() => {
    if (!document.hidden) loadMarket();
  }, 5 * 60 * 1000);
}

/* =========================================================================
   UI: tweaks panel
   ========================================================================= */

const CONTROLS = [
  { section: "You" },
  { key: "name", label: "Your name", type: "text", placeholder: "Shown in the greeting" },
  { key: "clock24", label: "24-hour clock", type: "switch" },
  { key: "bookmarks", label: "Show bookmarks bar", type: "switch" },
  { section: "Market" },
  { key: "market", label: "Show market widget", type: "switch" },
  { key: "marketSymbol", label: "Euronext code", type: "text", placeholder: "ISIN-market, e.g. LU1681043599-XPAR" },
  { key: "marketLabel", label: "Label", type: "text", placeholder: "e.g. CW8 · Amundi MSCI World" },
  { section: "New tab" },
  { key: "random", label: "Random animal each new tab", type: "switch" },
  { section: "Interaction" },
  { key: "reach", label: "Tap reach", type: "range", min: 80, max: 480, step: 10, fmt: (v) => `${v | 0}px` },
  { key: "scare", label: "Startle strength", type: "range", min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { section: "Movement" },
  { key: "density", label: "Density", type: "range", min: 0.2, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: "speed", label: "Speed", type: "range", min: 0.1, max: 3, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: "direction", label: "Direction", type: "range", min: 0, max: 359, step: 1, tune: true, fmt: (v) => `${v | 0}°` },
  { key: "spread", label: "Spread", type: "range", min: 0, max: 1, step: 0.01, tune: true, fmt: (v) => v.toFixed(2) },
  { key: "sway", label: "Sway", type: "range", min: 0, max: 1, step: 0.01, fmt: (v) => v.toFixed(2) },
  { section: "Look" },
  { key: "size", label: "Size", type: "range", min: 0.5, max: 2.2, step: 0.05, fmt: (v) => v.toFixed(2) },
  { key: "depth", label: "Depth", type: "range", min: 0, max: 1, step: 0.01, fmt: (v) => v.toFixed(2) },
  { key: "cell", label: "Cell size", type: "range", min: 6, max: 16, step: 1, fmt: (v) => `${v | 0}px` },
  { key: "trails", label: "ASCII trails", type: "switch" },
  { key: "bokeh", label: "Foreground blur", type: "switch" },
  { key: "scenery", label: "Scenery", type: "switch" },
  { key: "daylight", label: "Colours follow the time of day", type: "switch" },
];

const controlEls = {};

function getValue(c) {
  return c.tune ? settings.tune[current][c.key] : settings[c.key];
}

function setValue(c, v) {
  if (c.tune) settings.tune[current][c.key] = v;
  else settings[c.key] = v;
  saveSettings();
  onSettingChanged(c.key);
}

function onSettingChanged(key) {
  if (key === "density" || key === "bokeh") syncPopulation();
  if (key === "cell") {
    resize();
  }
  if (key === "name" || key === "clock24") updateClock();
  if (key === "bookmarks") renderBookmarks();
  if (key === "daylight") updateLight();
  if (key === "market") loadMarket();
  if (key === "marketLabel" && marketShown) renderMarket(marketShown);
  if (key === "marketSymbol") {
    // wait for the typing to settle before asking for a new symbol
    clearTimeout(marketTyping);
    marketTyping = setTimeout(() => loadMarket(), 900);
  }
}

function buildTweaks() {
  const body = $("tweaksBody");
  for (const c of CONTROLS) {
    if (c.section) {
      const h = document.createElement("div");
      h.className = "tweaks-section";
      h.textContent = c.section;
      body.append(h);
      continue;
    }
    const row = document.createElement("div");
    row.className = "control" + (c.type === "switch" ? " switch" : "");
    const id = `tw-${c.key}`;
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = c.label;
    row.append(label);

    if (c.type === "range") {
      const o = document.createElement("output");
      o.htmlFor = id;
      const input = document.createElement("input");
      input.type = "range";
      input.id = id;
      input.min = c.min;
      input.max = c.max;
      input.step = c.step;
      input.addEventListener("input", () => {
        const v = parseFloat(input.value);
        setValue(c, v);
        paintRange(c);
      });
      row.append(o, input);
      controlEls[c.key] = { c, input, o };
    } else if (c.type === "switch") {
      const b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.className = "toggle";
      b.setAttribute("role", "switch");
      b.addEventListener("click", () => {
        setValue(c, !getValue(c));
        paintSwitch(c);
      });
      row.append(b);
      controlEls[c.key] = { c, input: b };
    } else {
      const input = document.createElement("input");
      input.type = "text";
      input.id = id;
      input.maxLength = 40;
      input.placeholder = c.placeholder || "";
      input.spellcheck = false;
      input.addEventListener("input", () => setValue(c, input.value));
      row.append(input);
      controlEls[c.key] = { c, input };
    }
    body.append(row);
  }

  const panel = $("tweaks");
  const toggle = $("tweaksToggle");
  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) syncTweaks();
  };
  toggle.addEventListener("click", () => setOpen(panel.hidden));
  $("tweaksClose").addEventListener("click", (ev) => {
    setOpen(false);
    // return focus only for keyboard users, so mouse users don't get a stray focus ring
    if (ev.detail === 0) toggle.focus();
  });
  $("tweaksReset").addEventListener("click", () => {
    const keep = { name: settings.name, animal: settings.animal, random: settings.random };
    settings = { ...structuredClone(DEFAULTS), ...keep };
    saveSettings();
    resize();
    syncPopulation();
    updateClock();
    renderBookmarks();
    loadMarket();
    syncTweaks();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && !panel.hidden) setOpen(false);
  });
}

function paintRange(c) {
  const { input, o } = controlEls[c.key];
  const v = getValue(c);
  input.value = v;
  o.textContent = c.fmt(v);
  input.style.setProperty("--p", `${((v - c.min) / (c.max - c.min)) * 100}%`);
}

function paintSwitch(c) {
  controlEls[c.key].input.setAttribute("aria-checked", String(!!getValue(c)));
}

function syncTweaks() {
  for (const key in controlEls) {
    const { c, input } = controlEls[key];
    if (c.type === "range") paintRange(c);
    else if (c.type === "switch") paintSwitch(c);
    else if (document.activeElement !== input) input.value = getValue(c);
  }
}

/* =========================================================================
   Boot
   ========================================================================= */

const LAST_SHOWN_KEY = "asciiNewtab.lastShown";

function rememberShown(id) {
  try {
    localStorage.setItem(LAST_SHOWN_KEY, id);
  } catch {
    /* best effort */
  }
}

function chooseAnimalForThisTab() {
  if (!settings.random) return settings.animal;
  let lastShown = null;
  try {
    lastShown = localStorage.getItem(LAST_SHOWN_KEY);
  } catch {
    lastShown = null;
  }
  // never show the same animal twice in a row
  return pick(ANIMALS.filter((a) => a.id !== lastShown)).id;
}

function isTyping(el) {
  return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
}

async function boot() {
  await loadSettings();
  try {
    await Promise.all([document.fonts.load('600 12px "Geist Mono"'), document.fonts.load('450 16px "Geist"')]);
  } catch {
    /* fall back to system fonts */
  }

  current = chooseAnimalForThisTab();
  rememberShown(current);
  resize();
  syncPopulation(true);

  buildTweaks();
  const syncPicker = setupPicker();
  syncPicker();
  setupComposer();
  setupBookmarks();
  setupMarket();
  updateClock();
  let clockTimer = setInterval(updateClock, 1000);

  // pause the clock while the tab is hidden; refresh it on return
  document.addEventListener("visibilitychange", () => {
    clearInterval(clockTimer);
    clockTimer = 0;
    if (document.hidden) return;
    updateClock();
    clockTimer = setInterval(updateClock, 1000);
    last = 0;
    loadMarket(); // only refetches once the cached quote has gone stale
  });

  window.addEventListener("resize", () => {
    resize();
    syncPopulation();
  });

  // taps on empty space feed or startle the animals
  window.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0 || !ev.isPrimary) return;
    if (ev.target.closest(".glass, .tweaks, .bm-bar, .bm-menu, a, button, input, label")) return;
    if (document.activeElement && isTyping(document.activeElement)) document.activeElement.blur();
    tap(ev.clientX * R.dpr, ev.clientY * R.dpr);
  });

  window.addEventListener("pointermove", (ev) => {
    pointer.x = ev.clientX * R.dpr;
    pointer.y = ev.clientY * R.dpr;
    pointer.active = true;
  });
  document.addEventListener("pointerleave", () => (pointer.active = false));
  window.addEventListener("blur", () => (pointer.active = false));

  document.addEventListener("keydown", (ev) => {
    if (isTyping(document.activeElement) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (ev.key === "/") {
      ev.preventDefault();
      $("query").focus();
    }
  });

  if (hasChromeStorage) {
    // keep multiple open new tabs in step
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "sync" || !changes[STORAGE_KEY]) return;
      const next = changes[STORAGE_KEY].newValue;
      if (!next || JSON.stringify(next) === JSON.stringify(settings)) return;
      const prevAnimal = settings.animal;
      const prevCell = settings.cell;
      settings = sanitizeSettings(next);
      if (settings.cell !== prevCell) resize();
      if (!settings.random && settings.animal !== prevAnimal) showAnimal(settings.animal);
      syncPopulation();
      syncPicker();
      updateClock();
      renderBookmarks();
      loadMarket();
    });
  }

  requestAnimationFrame(frame);
}

boot();
