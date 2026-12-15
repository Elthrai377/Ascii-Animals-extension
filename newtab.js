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
    swatch: [96, 160, 255],
    scale: 1.15,
    radius: 11,
    count: 12,
    speed: 2.4,
    turn: 1.5,
    phaseRate: 4.6,
    mode: "flow",
    direction: 30,
    spread: 0.35,
    trail: { chars: ".·'", color: [150, 190, 255], life: 1.4, at: [[-4, 0]] },
    variants: [
      { wing: [104, 168, 255], deep: [62, 110, 230], spot: [236, 244, 255], body: [40, 46, 84] },
      { wing: [190, 156, 255], deep: [132, 98, 228], spot: [248, 238, 255], body: [52, 40, 84] },
      { wing: [255, 176, 150], deep: [236, 118, 112], spot: [255, 244, 230], body: [76, 44, 46] },
      { wing: [255, 220, 120], deep: [238, 168, 64], spot: [255, 250, 226], body: [80, 58, 34] },
      { wing: [130, 222, 196], deep: [66, 170, 150], spot: [236, 255, 248], body: [34, 66, 60] },
    ],
    prep(e, sway, t) {
      if (e.perch) {
        // resting on a flower: the wings open and close, slowly
        const c = 0.5 + 0.5 * Math.cos(t * 1.3 + e.seed);
        e.f = 0.22 + 0.78 * c * c;
        return;
      }
      // flutter, then glide with the wings held open for a moment
      const glide = clamp(vnoise(t * 0.35, e.seed * 0.01, e.seed) * 2.2 - 1.05, 0, 1);
      const c = 0.5 + 0.5 * Math.cos(e.phase);
      e.f = lerp(0.2 + 0.8 * Math.pow(c, 0.8), 0.92, glide);
      e.speedMod = 0.75 + 0.35 * c;
    },
    wobble(e, t) {
      return 0.5 * Math.sin(t * 0.9 + e.seed * 5) + 0.2 * Math.sin(t * 2.1 + e.seed);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      // head, body and antennae
      if (ell(u, v, 3.6, 0, 1.0, 0.95) < 1) return hit(P.body, 1, 0, 1.15);
      if (ell(u, v, -0.6, 0, 4.0, 0.62) < 1) return hit(P.body);
      if (u > 4.5 && u < 6.9) {
        const cv = 0.35 + (u - 4.5) * 0.5;
        if (Math.abs(av - cv) < 0.4) return glyph(u > 6.2 ? "°" : "'", mix(P.body, WHITE, 0.6), 0.85);
      }
      if (av < 0.55) return false;
      // wings: a big rounded forewing and a smaller hindwing on each side,
      // drawn narrower as they fold up
      const w = (av - 0.55) / e.f;
      const d1 = ell(u - 0.25 * w, w, 1.3, 4.0, 3.3, 4.1);
      const d2 = ell(u + 0.1 * w, w, -2.6, 2.9, 2.6, 3.0);
      const d = Math.min(d1, d2);
      if (d >= 1) return false;
      const shade = 0.6 + 0.4 * e.f;
      if (d1 < 1 && ell(u - 0.25 * w, w, 2.0, 5.5, 0.85, 0.85) < 1) return hit(P.spot, 1, 0, shade);
      if (d > 0.74) return hit(P.deep, 1, 0, shade * 0.9);
      const c = w < 1.6 ? P.deep : P.wing;
      return hit(c, 1, 0.06, shade);
    },
    // tap: a flower opens there, and the nearest butterflies come to rest on it
    onTap(x, y, t) {
      const free = liveAnimals().filter((e) => !e.flower);
      free.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      // a petal colour that stands apart from the first visitor's wings
      const wing = free.length ? free[0].pal.wing : WHITE;
      const dist = (c) => Math.hypot(c[0] - wing[0], c[1] - wing[1], c[2] - wing[2]);
      const c = FLOWER_COLOURS.slice().sort((a, b) => dist(b) - dist(a))[(Math.random() * 2) | 0];
      const fl = { x, y, born: t, life: rand(17, 21), c, seed: (Math.random() * 1e6) | 0, spin: rand(0, TAU), bend: rand(-2.5, 2.5), leaves: [{ at: rand(0.2, 0.35), side: -1 }, { at: rand(0.45, 0.6), side: 1 }, { at: rand(0.7, 0.8), side: -1 }] };
      flowers.push(fl);
      if (flowers.length > 3) flowers.shift().life = 0;
      const want = Math.min(free.length, 1 + ((Math.random() * 2.2) | 0));
      for (let n = 0; n < want; n++) {
        const e = free[n];
        e.flower = fl;
        e.perch = null;
        e.spot = n === 0 ? [0, 0] : [rand(-1, 1) * 1.6, rand(-1, 1) * 1.6];
        e.arriveBy = t + 0.9 + n * 0.8;
      }
    },
    steer(e, t, dt) {
      const fl = e.flower;
      if (!fl) return false;
      const gone = t - fl.born > fl.life - 1.6 || fl.life === 0;
      if (e.perch && (gone || t > e.perch.until)) {
        // off again, with a little hop up and away
        e.flower = null;
        e.perch = null;
        e.heading = rand(0, TAU);
        e.scared = 0.5;
        e.scareX = Math.cos(e.heading);
        e.scareY = Math.sin(e.heading);
        return false;
      }
      const k = scaleFor(e) * R.cell;
      const tx = fl.x + e.spot[0] * k;
      const ty = fl.y + e.spot[1] * k;
      if (e.perch) {
        // now and then a speck of pollen floats up
        if (Math.random() < dt * 1.2) spark(tx + rand(-2, 2) * k, ty + rand(-2, 2) * k, { vy: -rand(6, 12) * R.dpr, wob: 6 * R.dpr, life: rand(1.6, 2.6), ch: pick(["·", "*", "."]), c: FLOWER_HEART, a: 0.8 });
        e.x = lerp(e.x, tx, Math.min(1, dt * 4));
        e.y = lerp(e.y, ty, Math.min(1, dt * 4));
        e.heading += angleDiff(e.perch.heading, e.heading) * Math.min(1, dt * 3);
        return HELD;
      }
      if (gone) {
        e.flower = null;
        return false;
      }
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 0.6 * k && t > fl.born + flowerGrowTime(fl) + 0.6) {
        e.perch = { until: t + rand(5, 9), heading: e.heading + rand(-0.5, 0.5) };
        return HELD;
      }
      // flutter over on a gentle curve, then settle, slowing down
      const ang = Math.atan2(dy, dx);
      e.heading += clamp(angleDiff(ang, e.heading), -3 * dt, 3 * dt);
      const v = clamp(d * 0.9, 1.2 * k, 7 * k) * dt;
      const along = d < 6 * k ? ang : e.heading;
      e.x += Math.cos(along) * Math.min(v, d);
      e.y += Math.sin(along) * Math.min(v, d);
      return HELD;
    },
    under(t) {
      for (let q = flowers.length - 1; q >= 0; q--) {
        const fl = flowers[q];
        const age = t - fl.born;
        if (age > fl.life || fl.life === 0) {
          flowers.splice(q, 1);
          continue;
        }
        drawFlower(fl, age);
      }
    },
    reset() {
      flowers.length = 0;
    },
  },
  {
    id: "koi",
    label: "Koi",
    swatch: [244, 196, 44],
    scale: 1.1,
    radius: 15,
    count: 10,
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
      // kohaku
      { base: [240, 238, 232], patch: [226, 64, 48], thr: 0.52 },
      // sanke
      { base: [240, 238, 232], patch: [220, 70, 52], thr: 0.56, dark: [36, 36, 42] },
      // tancho: a single red crown
      { base: [242, 240, 236], patch: [230, 52, 44], thr: 2, crown: true },
      // yamabuki
      { base: [250, 204, 70], patch: [255, 168, 50], thr: 0.66 },
      // orenji
      { base: [246, 132, 50], patch: [255, 186, 96], thr: 0.68 },
      // platinum
      { base: [214, 222, 232], patch: [186, 196, 212], thr: 0.62 },
    ],
    prep(e, sway, t) {
      e.amp = 1.1 * (0.4 + sway);
      e.fin = Math.sin(t * 2.4 + e.seed);
      e.gulp = e.gulpAt !== undefined && t - e.gulpAt < 0.5 ? Math.sin(((t - e.gulpAt) / 0.5) * Math.PI) : 0;
    },
    sample(u, v, e) {
      if (u < -14.5 || u > 7.4) return false;
      const P = e.pal;
      // the body bends in a travelling wave, more toward the tail
      const tw = clamp((5 - u) / 18, 0, 1);
      const vv = v - e.amp * Math.sin(e.phase - u * 0.3) * tw * tw * 1.7;
      const av = Math.abs(vv);
      // chubby, round-headed body tapering to the tail
      let hw = 0;
      if (u > -1) hw = (3.05 + 0.25 * e.gulp) * Math.sqrt(Math.max(0, 1 - sq((u - 1.4) / 5.8)));
      else if (u > -8.4) hw = 0.75 + 1.95 * Math.pow((u + 8.4) / 7.4, 1.25);
      if (av < hw) {
        // eyes, set wide near the front
        if (u > 4.3 && u < 5.1 && av > hw - 1.05 && av < hw - 0.3) return hit([26, 26, 34]);
        let c = P.base;
        if (P.crown) {
          if (ell(u, vv, 2.4, 0, 1.25, 1.2) < 1) c = P.patch;
        } else {
          const n = vnoise(u * 0.2 + e.seed * 0.7, vv * 0.32 + 3, e.seed);
          if (n > P.thr) c = P.patch;
          if (P.dark && vnoise(u * 0.32 + 5, vv * 0.45 + 9, e.seed + 3) > 0.74) c = P.dark;
        }
        // rounded: lighter along the back, darker at the flanks
        const edge = av / hw;
        const k = edge > 0.82 ? 0.8 : edge < 0.3 ? 1.06 : 1;
        return hit(c, 1, 0.06, k);
      }
      const fin = mix(P.base, WHITE, 0.4);
      // round pectoral fins, angled back and sculling slowly
      if (u > -3.5 && u < 3.6 && av < 7) {
        const ang = 0.95 + 0.22 * e.fin;
        const x = av - 2.2;
        const y = u - 1.4;
        const fx = x * Math.cos(ang) - y * Math.sin(ang);
        const fy = x * Math.sin(ang) + y * Math.cos(ang);
        if (ell(fx, fy, 2.1, 0, 2.4, 1.3) < 1) return hit(fin, 0.62);
      }
      // a long, soft tail fin in two rounded lobes
      if (u <= -7.6) {
        const tt = -7.6 - u;
        const fw = 0.6 + tt * 0.7;
        const lobe = tt > 4.2 ? Math.sqrt(Math.max(0, 1 - sq((tt - 4.2) / 2.7))) : 1;
        if (av < fw * lobe && !(tt > 4.4 && av < (tt - 4.4) * 0.75)) return hit(fin, 0.6 + 0.2 * (1 - tt / 7));
      }
      return false;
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
  {
    id: "jellyfish",
    label: "Jellyfish",
    swatch: [232, 56, 182],
    scale: 1.35,
    radius: 19,
    extent: 11, // the visible bell and tentacles: used to wrap round the screen edges
    count: 9,
    speed: 2.6,
    turn: 0.5,
    phaseRate: 2.1,
    mode: "flow",
    direction: 0,
    spread: 0.12,
    trail: { chars: "°.o", color: [220, 120, 210], life: 1.6, at: [[-15, -2], [-15, 2]] },
    variants: [
      { bell: [232, 56, 182], core: [255, 172, 230], arm: [240, 112, 202] },
      { bell: [168, 78, 240], core: [226, 182, 255], arm: [190, 122, 250] },
      { bell: [255, 96, 142], core: [255, 192, 208], arm: [255, 132, 172] },
      { bell: [86, 150, 255], core: [186, 220, 255], arm: [120, 176, 255] },
    ],
    prep(e, sway, t) {
      const c = Math.pow(Math.max(0, Math.sin(e.phase)), 2);
      e.c = c;
      e.Rw = 5.4 * (1 - 0.2 * c);
      e.H = 4.6 * (1 + 0.18 * c);
      e.speedMod = 0.3 + 1.3 * c;
      // lit up by a passing wave of light: a quick flash, then a long soft afterglow
      const g = e.litAt === undefined ? 99 : t - e.litAt;
      e.glow = g < 0.25 ? g / 0.25 : Math.exp(-(g - 0.25) / 1.6);
      if (e.glow < 0.01) e.glow = 0;
      if (e.glow > 0) e.speedMod += 0.6 * e.glow;
    },
    wobble(e, t) {
      return 0.18 * Math.sin(t * 0.35 + e.seed * 3);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      const gl = e.glow;
      if (u >= -0.5) {
        const d = sq(Math.max(u, 0) / e.H) + sq(v / e.Rw);
        if (d < 1) {
          if (u < 0 && ((Math.floor((v + 40) * 0.8) & 1) === 1)) return false;
          const glow = (1 + 0.35 * e.c) * (1 + 0.22 * gl);
          const bell = gl > 0 ? mix(P.bell, P.core, gl * 0.45) : P.bell;
          if (d < 0.32) return hit(gl > 0 ? mix(P.core, WHITE, gl * 0.35) : P.core, 0.95, 0.2, glow);
          if (d > 0.78) return hit(bell, 0.95, 0, 0.72 * glow);
          return hit(bell, 0.95, 0.15, glow);
        }
        // a soft halo around the bell while it glows
        if (gl > 0.05 && d < 1.7 && u > -0.5) return glyph(d < 1.3 ? "·:" : "·", P.core, gl * (1.7 - d) * 0.9);
        return false;
      }
      const depth = -u;
      if (depth > 16) return false;
      const armW = 1.5 + 0.5 * Math.sin(e.phase * 0.8 + depth * 0.6);
      const ga = 1 + 0.4 * gl;
      if (depth < 8.5 && av < armW * (1 - depth / 12)) return glyph("$§%&", gl > 0 ? mix(P.arm, WHITE, gl * 0.5) : P.arm, Math.min(1, (0.95 - depth * 0.05) * ga));
      const pull = 1 - 0.12 * e.c;
      for (let k = -4.3; k <= 4.4; k += 2.15) {
        if (Math.abs(k) < 1) continue;
        const cx = k * pull + 0.9 * Math.sin(e.phase * 0.7 + depth * 0.42 + k) * (depth / 12);
        if (Math.abs(v - cx) < 0.6) return glyph("()|:", gl > 0 ? mix(P.arm, WHITE, gl * 0.5) : P.arm, Math.min(1, 0.85 * (1 - depth / 16) * ga), 0.8);
      }
      return false;
    },
    // tap: a ring of light spreads through the water; each jellyfish it
    // touches lights up and gives a strong pulse, then glows on softly
    onTap(x, y, t) {
      jellyWaves.push({ x, y, born: t, lit: new Set() });
      if (jellyWaves.length > 3) jellyWaves.shift();
      for (let q = 0; q < 10; q++) {
        const a = rand(0, TAU);
        const sp = rand(10, 34) * R.dpr;
        spark(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.2, 2.2), ch: pick(["·", "°", "*"]), c: JELLY_LIGHT, a: 0.85, drag: 0.4 });
      }
    },
    tick(t) {
      const speed = 190 * R.dpr;
      for (let q = jellyWaves.length - 1; q >= 0; q--) {
        const w = jellyWaves[q];
        const r = (t - w.born) * speed;
        if (r > Math.hypot(R.W, R.H) + 200) {
          jellyWaves.splice(q, 1);
          continue;
        }
        for (const e of liveAnimals()) {
          if (w.lit.has(e) || Math.hypot(e.x - w.x, e.y - w.y) > r) continue;
          w.lit.add(e);
          e.litAt = t;
          // a fresh, strong contraction
          e.phase = Math.floor(e.phase / TAU) * TAU + TAU + 0.15;
          const k = scaleFor(e) * R.cell;
          for (let n = 0; n < 5; n++) spark(e.x + rand(-5, 5) * k, e.y + rand(-5, 5) * k, { vy: -rand(4, 10) * R.dpr, wob: 5 * R.dpr, life: rand(1.4, 2.4), ch: pick(["·", "°", "*"]), c: mix(e.pal.core, WHITE, 0.4), a: 0.8 });
        }
      }
    },
    over(t) {
      // the ring itself: a faint dotted circle, fading as it travels
      const speed = 190 * R.dpr;
      for (const w of jellyWaves) {
        const age = t - w.born;
        const r = (age * speed) / R.cell;
        const a = 0.9 * Math.exp(-age / 2.2);
        if (a < 0.02) continue;
        const ci = w.x / R.cell;
        const cj = w.y / R.cell;
        const n = Math.max(12, Math.ceil(TAU * r * 0.55));
        for (let q = 0; q < n; q++) {
          const ang = (q / n) * TAU;
          fxInk(ci + Math.cos(ang) * r, cj + Math.sin(ang) * r, q % 3 ? "·" : "°", JELLY_LIGHT, a * (0.65 + 0.35 * Math.sin(q * 1.7 + age * 4)), true);
        }
      }
    },
    reset() {
      jellyWaves.length = 0;
    },
  },
  {
    id: "dragonflies",
    label: "Dragonfly",
    swatch: [60, 214, 150],
    scale: 1.1,
    radius: 11,
    count: 10,
    speed: 3.4,
    turn: 2.2,
    phaseRate: 22,
    mode: "wander",
    retarget: [2.2, 5],
    direction: 60,
    spread: 0.55,
    trail: { chars: ".·", color: [140, 230, 190], life: 1.1, at: [[-9, 0]] },
    variants: [
      { body: [70, 214, 150], band: [30, 130, 100], eye: [140, 255, 210] },
      { body: [84, 170, 255], band: [36, 86, 180], eye: [170, 220, 255] },
      { body: [255, 120, 110], band: [176, 56, 60], eye: [255, 190, 170] },
      { body: [176, 130, 255], band: [104, 64, 190], eye: [220, 196, 255] },
    ],
    prep(e, sway, t) {
      e.beat = Math.sin(e.phase);
      if (e.visit) return;
      // long hovers, then a smooth dash somewhere else
      const dart = 0.5 + 0.5 * Math.sin(t * 0.7 + e.seed * 9);
      e.speedMod = 0.06 + 1.5 * Math.pow(dart, 3);
      if (e.dashUntil > t) e.speedMod = Math.max(e.speedMod, 1.7);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      // big round eyes, a small head and a chunky thorax
      if (ell(u, av, 3.15, 1.0, 1.1, 1.05) < 1) {
        if (ell(u, av, 3.55, 1.35, 0.42, 0.42) < 1) return hit(WHITE, 1, 0, 0.95);
        return hit(P.eye, 1, 0, 1.05);
      }
      if (ell(u, v, 2.3, 0, 0.85, 0.85) < 1) return hit(P.body, 1, 0, 0.85);
      if (ell(u, v, 0.7, 0, 1.6, 1.1) < 1) return hit(P.body, 1, 0.05);
      // a slender abdomen in soft bands, with a little round tip
      if (u < -0.6 && u > -8.6) {
        const w = Math.max(u > -2.4 ? 0.7 : 0.58, e.thin);
        if (av < w) return hit(((-u * 0.7) | 0) & 1 ? P.band : P.body);
      }
      if (ell(u, v, -8.7, 0, 0.65, 0.6) < 1) return hit(P.band);
      // four see-through wings, sweeping and shimmering as they beat
      if (av > 0.7) {
        const w = av - 0.7;
        for (let k = 0; k < 2; k++) {
          const sweep = (k ? -1 : 1) * 0.12 * e.beat;
          const base = k ? -0.4 : 1.15;
          const tilt = (k ? -0.16 : 0.12) + sweep;
          const len = k ? 5.4 : 6;
          const perp = u - base - tilt * w;
          const d = sq((w - len * 0.5) / (len * 0.52)) + sq(perp / 1.05);
          if (d < 1) {
            const shimmer = 0.46 + 0.12 * (k ? -e.beat : e.beat);
            if (d > 0.68) return hit(mix(P.eye, WHITE, 0.3), shimmer + 0.2);
            return hit(mix(P.eye, WHITE, 0.65), shimmer);
          }
        }
      }
      return false;
    },
    // tap: the nearest ones come over to look, hovering in a ring around the spot
    onTap(x, y, t) {
      const spot = { x, y, born: t, until: t + rand(5.5, 7) };
      dragonSpots.push(spot);
      if (dragonSpots.length > 2) dragonSpots.shift();
      const free = liveAnimals().filter((e) => !e.visit);
      free.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      const n = Math.min(free.length, 3 + ((Math.random() * 2) | 0));
      const a0 = rand(0, TAU);
      for (let q = 0; q < n; q++) {
        const e = free[q];
        e.visit = { spot, ang: a0 + (q / n) * TAU + rand(-0.3, 0.3), r: rand(6.5, 9), bob: rand(0, TAU), until: spot.until + rand(-0.8, 0.8) };
      }
      addRipple(x, y, { dur: 1.1, maxR: 3, chars: "°", color: [170, 230, 220] });
    },
    steer(e, t, dt) {
      const vi = e.visit;
      if (!vi) return false;
      if (t > vi.until) {
        // done looking: dash away
        e.visit = null;
        e.heading = vi.ang + rand(-0.5, 0.5);
        e.target = e.heading;
        e.retargetAt = t + rand(1.5, 3);
        e.dashUntil = t + rand(1, 1.6);
        return false;
      }
      const k = scaleFor(e) * R.cell;
      const sp = vi.spot;
      const ang = vi.ang + Math.sin(t * 0.4 + vi.bob) * 0.25;
      const r = vi.r * k + Math.sin(t * 1.3 + vi.bob) * 0.6 * k;
      const tx = sp.x + Math.cos(ang) * r;
      const ty = sp.y + Math.sin(ang) * r + Math.sin(t * 2.1 + vi.bob) * 0.5 * k;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      // a quick dash in, then hover in place, facing the spot
      const v = clamp(d * 2.2, 0.5 * k, 26 * k) * dt;
      e.x += (dx / d) * Math.min(v, d);
      e.y += (dy / d) * Math.min(v, d);
      const face = d > 3 * k ? Math.atan2(dy, dx) : Math.atan2(sp.y - e.y, sp.x - e.x);
      e.heading += angleDiff(face, e.heading) * Math.min(1, dt * 5);
      return HELD;
    },
    over(t) {
      // a dewdrop glinting where you tapped, while they look at it
      for (let q = dragonSpots.length - 1; q >= 0; q--) {
        const s = dragonSpots[q];
        const age = t - s.born;
        const left = s.until - t;
        if (left < -1) {
          dragonSpots.splice(q, 1);
          continue;
        }
        const a = Math.min(1, age * 3) * clamp(left + 1, 0, 1);
        const glint = 0.5 + 0.5 * Math.sin(age * 3.2);
        const ci = s.x / R.cell;
        const cj = s.y / R.cell;
        const drop = mix([120, 200, 230], WHITE, glint * 0.6);
        fxPaint(ci, cj, drop, a * 0.95, true);
        fxPaint(ci, cj - 1, drop, a * 0.45, true);
        fxPaint(ci - 1, cj, drop, a * 0.3, true);
        fxPaint(ci + 1, cj, drop, a * 0.3, true);
        if (glint > 0.85) fxInk(s.x / R.cell + 1, s.y / R.cell - 1, "·", WHITE, a * 0.8);
      }
    },
    reset() {
      dragonSpots.length = 0;
    },
  },
  {
    id: "frogs",
    label: "Frog",
    swatch: [110, 196, 86],
    scale: 1.15,
    radius: 13,
    count: 9,
    speed: 2.2,
    turn: 1.3,
    phaseRate: 1.7,
    mode: "wander",
    retarget: [3, 7],
    direction: 0,
    spread: 1,
    trail: { chars: "o°.", color: [120, 190, 150], life: 1.8, at: [[-7, 0]] },
    variants: [
      { skin: [112, 198, 86], dark: [66, 140, 56], belly: [180, 230, 140], eye: [214, 240, 150] },
      { skin: [150, 196, 80], dark: [98, 140, 48], belly: [214, 236, 150], eye: [236, 244, 160] },
      { skin: [84, 190, 150], dark: [44, 132, 104], belly: [160, 232, 200], eye: [196, 246, 214] },
      { skin: [96, 160, 230], dark: [56, 104, 180], belly: [170, 210, 250], eye: [204, 228, 255] },
    ],
    prep(e, sway, t) {
      // a slow breaststroke: legs drawn in, a kick, then a long glide
      const c = (e.phase / TAU) % 1;
      const kick = c < 0.18 ? c / 0.18 : c < 0.3 ? 1 : Math.max(0, 1 - (c - 0.3) / 0.5);
      e.ext = kick;
      e.speedMod = c < 0.3 ? 0.4 + 1.8 * kick : 0.25 + 1.6 * Math.max(0, 1 - (c - 0.3) / 0.6);
      const g = e.gulpAt === undefined ? 9 : t - e.gulpAt;
      e.gulp = g < 0.6 ? Math.sin((g / 0.6) * Math.PI) : 0;
      if (e.hunt && e.hunt.stage === "tongue") e.ext = 0;
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      // big bulging eyes, with a dark pupil and a bright glint
      if (ell(u, av, 2.6, 1.9, 1.25, 1.2) < 1) {
        if (ell(u, av, 3.0, 2.0, 0.42, 0.42) < 1) return hit(WHITE);
        if (ell(u, av, 2.8, 1.95, 0.75, 0.72) < 1) return hit([20, 26, 22]);
        return hit(P.eye, 1, 0, 1.05);
      }
      // a round, chubby body: lighter down the back, a few soft spots
      const sw = 1 + 0.12 * e.gulp;
      const d = ell(u, v, 0.2, 0, 3.9 * sw, 3.3 * sw);
      if (d < 1) {
        if (ell(u, v, 0, 0, 2.4, 1.3) < 1) return hit(P.belly, 1, 0, 0.92);
        const sp = hash2(Math.round(u * 0.7), Math.round(v * 0.7), e.seed);
        if (d > 0.3 && d < 0.8 && sp > 0.86) return hit(P.dark);
        return hit(P.skin, 1, 0.05, d > 0.8 ? 0.82 : 1);
      }
      // little front legs
      const fa = 0.6 * e.ext;
      if (segDist(u, av, 1.2, 2.8, 1.4 - fa, 4.3) < 0.55) return hit(P.skin, 1, 0, 0.85);
      if (ell(u, av, 1.5 - fa, 4.6, 0.65, 0.6) < 1) return hit(P.belly, 1, 0, 0.9);
      // back legs fold in, then stretch out behind in a kick
      const x = e.ext;
      const kx = lerp(-1.6, -4.4, x);
      const ky = lerp(4.6, 3.0, x);
      const fx = lerp(-4.0, -8.6, x);
      const fy = lerp(4.0, 2.2, x);
      if (segDist(u, av, -2.2, 2.0, kx, ky) < 0.85 || segDist(u, av, kx, ky, fx, fy) < 0.62) return hit(P.skin, 1, 0, 0.86);
      if (ell(u, av, fx - 0.5, fy, 1.15, 1.05) < 1) return hit(P.belly, 0.95, 0, 0.88);
      return false;
    },
    // tap: a fly appears; the nearest frog swims up and snaps it with its tongue
    onTap(x, y, t) {
      const fly = { x, y, bx: x, by: y, born: t, ph: rand(0, TAU), hunter: null, caught: false, gone: false };
      frogFlies.push(fly);
      if (frogFlies.length > 4) frogFlies.shift().gone = true;
      const e = nearestAnimal(x, y, (o) => !o.hunt);
      if (e) {
        e.hunt = { fly, stage: "approach", t0: t };
        fly.hunter = e;
      }
      addRipple(x, y, { dur: 0.8, maxR: 2.5, chars: "·", color: [200, 220, 200] });
    },
    tick(t, dt) {
      for (let q = frogFlies.length - 1; q >= 0; q--) {
        const f = frogFlies[q];
        const age = t - f.born;
        if (f.gone || age > 14) {
          if (f.hunter && f.hunter.hunt && f.hunter.hunt.fly === f) f.hunter.hunt = null;
          frogFlies.splice(q, 1);
          continue;
        }
        if (f.caught) continue;
        // buzzing about in little loops; it wanders off if nobody catches it
        const drift = age > 10 ? (age - 10) * 30 * R.dpr : 0;
        f.x = f.bx + Math.cos(age * 5.3 + f.ph) * 1.4 * R.cell + Math.sin(age * 8.1) * 0.5 * R.cell + drift;
        f.y = f.by + Math.sin(age * 4.1 + f.ph) * 1.0 * R.cell - drift * 0.6;
      }
    },
    steer(e, t, dt) {
      const h = e.hunt;
      if (!h) return false;
      const f = h.fly;
      if (f.gone) {
        e.hunt = null;
        return false;
      }
      const mouth = spritePoint(e, 3.8, 0, FROG_PT);
      const dx = f.x - mouth.x;
      const dy = f.y - mouth.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = scaleFor(e) * R.cell;
      const aim = Math.atan2(f.y - e.y, f.x - e.x);
      if (h.stage === "approach") {
        if (d < 10 * k && Math.abs(angleDiff(aim, e.heading)) < 0.45) {
          h.stage = "tongue";
          h.t0 = t;
          return HELD;
        }
        STEER.dx = Math.cos(aim);
        STEER.dy = Math.sin(aim);
        STEER.boost = d < 18 * k ? 0.7 : 1.5;
        STEER.turn = 3;
        STEER.crowd = 0.3;
        return true;
      }
      // tongue out, then back with the fly, then a happy gulp
      e.heading += angleDiff(aim, e.heading) * Math.min(1, dt * 8);
      const p = t - h.t0;
      h.mx = mouth.x;
      h.my = mouth.y;
      if (p < FROG_OUT) {
        // the tip chases the fly as it buzzes
        const q = p / FROG_OUT;
        h.tx = mouth.x + dx * q;
        h.ty = mouth.y + dy * q;
      } else {
        if (!f.caught) {
          f.caught = true;
          h.ox = dx;
          h.oy = dy;
        }
        const q = Math.max(0, 1 - (p - FROG_OUT) / FROG_BACK);
        const back = q * q * (3 - 2 * q);
        h.tx = mouth.x + h.ox * back;
        h.ty = mouth.y + h.oy * back;
        f.x = h.tx;
        f.y = h.ty;
        if (p > FROG_OUT + FROG_BACK) {
          f.gone = true;
          e.gulpAt = t;
          e.hunt = null;
          const top = spritePoint(e, 2, 0, FROG_PT);
          heartPop(top.x, top.y - 4 * k);
        }
      }
      return HELD;
    },
    over(t) {
      for (const f of frogFlies) {
        if (f.gone) continue;
        const i = f.x / R.cell;
        const j = f.y / R.cell;
        fxPaint(i, j, [70, 72, 84], 1, true);
        const flap = ((t * 18) | 0) & 1;
        fxInk(i - 1, j - (flap ? 1 : 0), flap ? "'" : "-", [210, 220, 236], 0.8);
        fxInk(i + 1, j - (flap ? 1 : 0), flap ? "'" : "-", [210, 220, 236], 0.8);
      }
      // tongues: pink, with a round sticky tip
      for (const e of liveAnimals()) {
        const h = e.hunt;
        if (!h || h.stage !== "tongue" || h.tx === undefined) continue;
        const len = Math.hypot(h.tx - h.mx, h.ty - h.my);
        const n = Math.max(1, Math.ceil(len / (R.cell * 0.5)));
        for (let q = 0; q <= n; q++) fxPaint(lerp(h.mx, h.tx, q / n) / R.cell, lerp(h.my, h.ty, q / n) / R.cell, FROG_TONGUE, 1, true);
        const ti = h.tx / R.cell;
        const tj = h.ty / R.cell;
        fxPaint(ti + 0.6, tj, FROG_TONGUE, 0.85, true);
        fxPaint(ti - 0.6, tj, FROG_TONGUE, 0.85, true);
        fxPaint(ti, tj + 0.6, FROG_TONGUE, 0.85, true);
        fxPaint(ti, tj - 0.6, FROG_TONGUE, 0.85, true);
      }
    },
    reset() {
      frogFlies.length = 0;
    },
  },
  {
    id: "cranes",
    label: "Crane",
    swatch: [214, 220, 238],
    scale: 1.1,
    radius: 15,
    count: 8,
    speed: 4.2,
    turn: 0.45,
    phaseRate: 1.9,
    mode: "flow",
    direction: 315,
    spread: 0.14,
    trail: { chars: "'`.", color: [190, 200, 225], life: 1.3, at: [[-9, 0]] },
    variants: [
      { white: [236, 240, 248], black: [40, 42, 52], grey: [168, 176, 194], crown: [232, 52, 56] },
      { white: [226, 232, 246], black: [46, 50, 60], grey: [160, 168, 188], crown: [222, 60, 66] },
      { white: [214, 220, 236], black: [54, 58, 70], grey: [150, 158, 178], crown: [214, 64, 70] },
    ],
    prep(e, sway, t) {
      // slow, deep wingbeats with long glides in between
      const g = vnoise(t * 0.22, 3.7, e.glideSeed ?? e.seed);
      const glide = clamp(g * 2.4 - 1.1, 0, 1);
      const c = Math.cos(e.phase);
      e.f = lerp(0.58 + 0.42 * c, 0.9, glide);
      e.span = 3 + 8 * e.f;
      e.speedMod = 0.85 + 0.25 * c * (1 - glide);
    },
    wobble(e, t) {
      return 0.08 * Math.sin(t * 0.4 + e.seed * 2);
    },
    sample(u, v, e) {
      const av = Math.abs(v);
      const P = e.pal;
      // pale beak, a dark head with a red crown, a long neck dark at the top
      if (u > 8.4 && u < 10.2 && av < Math.max(0.36, e.thin * 0.8)) return hit([224, 210, 150]);
      if (ell(u, v, 7.7, 0, 0.95, 0.85) < 1) return ell(u, v, 7.6, 0, 0.5, 0.45) < 1 ? hit(P.crown) : hit(P.black);
      if (u > 2.4 && u <= 7.6 && av < Math.max(0.42 + (7.6 - u) * 0.04, e.thin)) return hit(u > 4.8 ? P.black : P.white);
      // a soft, round body and a dark bustle of tail feathers
      if (ell(u, v, -0.4, 0, 3.6, 1.55) < 1) return hit(P.white, 1, 0.05);
      if (ell(u, v, -4.2, 0, 1.4, 1.1) < 1) return hit(P.black, 1, 0, 0.95);
      if (u <= -5.2 && u > -10.2 && Math.abs(av - 0.4) < 0.28) return glyph(":|", [150, 150, 160], 0.7);
      // broad rounded wings: white, with black flight feathers along the back edge and at the tips
      if (av >= 1.2 && av < 1.2 + e.span) {
        const s = (av - 1.2) / e.span;
        // leading edge bows forward, then sweeps back to a rounded tip
        const lead = 1.7 + 0.8 * Math.sin(Math.PI * s) - 3.4 * Math.pow(s, 1.7);
        const back = -2.7 - 0.9 * s;
        const tipR = s > 0.82 ? Math.sqrt(Math.max(0, 1 - sq((s - 0.82) / 0.18))) : 1;
        const mid = (lead + back) / 2;
        const half = ((lead - back) / 2) * tipR;
        if (Math.abs(u - mid) < half) {
          const shade = 0.74 + 0.26 * e.f;
          const fromBack = u - (mid - half);
          // separated primaries at the tip, a few rounded feathers along the back
          if (s > 0.72 && Math.sin((u - mid) * 3.2 + s * 9) > 0.55) return false;
          if (fromBack < 0.3 * Math.abs(Math.sin(s * Math.PI * 4))) return false;
          if (s > 0.72 || fromBack < 0.95) return hit(P.black, 1, 0, shade + 0.15);
          if (fromBack < 1.5) return hit(P.grey, 1, 0, shade);
          return hit(P.white, 1, 0.05, shade);
        }
      }
      return false;
    },
    // tap: the nearest crane takes the lead and the others fall in behind it in a V,
    // their wingbeats rippling down the line
    onTap(x, y, t) {
      const lead = nearestAnimal(x, y);
      if (!lead) return;
      const old = craneFlocks.find((f) => f.lead === lead || f.members.includes(lead));
      if (old) old.until = t;
      for (const f of craneFlocks) if (f.until > t) f.members = f.members.filter((m) => m !== lead);
      const others = liveAnimals().filter((e) => e !== lead && !craneFlocks.some((f) => f.until > t && (f.lead === e || f.members.includes(e))));
      others.sort((a, b) => Math.hypot(a.x - lead.x, a.y - lead.y) - Math.hypot(b.x - lead.x, b.y - lead.y));
      const flock = { lead, members: others.slice(0, 6), born: t, until: t + 16, dir: lead.heading, px: lead.x, py: lead.y, vx: 0, vy: 0 };
      flock.members.forEach((m, n) => {
        m.slot = n + 1;
        m.flock = flock;
        m.glideSeed = lead.seed;
      });
      lead.flock = flock;
      lead.slot = 0;
      lead.glideSeed = lead.seed;
      craneFlocks.push(flock);
      addRipple(x, y, { dur: 1.2, maxR: 4, chars: "·", color: [220, 226, 240] });
    },
    tick(t, dt) {
      for (let q = craneFlocks.length - 1; q >= 0; q--) {
        const f = craneFlocks[q];
        const L = f.lead;
        const dead = t > f.until || L.leaving || !entities.includes(L);
        if (dead) {
          for (const m of [L, ...f.members]) if (m.flock === f) m.flock = m.glideSeed = null;
          craneFlocks.splice(q, 1);
          continue;
        }
        // when the leader wraps round the screen edge, the V goes with it
        const jx = L.x - f.px;
        const jy = L.y - f.py;
        if (Math.abs(jx) > R.W / 2 || Math.abs(jy) > R.H / 2) {
          for (const m of f.members) {
            m.x += jx;
            m.y += jy;
          }
        } else if (dt > 0) {
          f.vx = lerp(f.vx, jx / dt, Math.min(1, dt * 4));
          f.vy = lerp(f.vy, jy / dt, Math.min(1, dt * 4));
        }
        f.px = L.x;
        f.py = L.y;
      }
    },
    steer(e, t, dt) {
      const f = e.flock;
      if (!f) return false;
      if (e.slot === 0) {
        // the leader flies straight on, easing back to the flock's way over time
        f.dir += angleDiff(Math.atan2(STEER.dy, STEER.dx), f.dir) * Math.min(1, dt * 0.08);
        STEER.dx = Math.cos(f.dir);
        STEER.dy = Math.sin(f.dir);
        STEER.turn = 1.5;
        STEER.crowd = 0;
        return true;
      }
      const L = f.lead;
      const k = scaleFor(L) * R.cell;
      const rank = Math.ceil(e.slot / 2);
      const side = e.slot % 2 ? 1 : -1;
      const c = Math.cos(L.heading);
      const s = Math.sin(L.heading);
      const back = rank * 16 * k;
      const lat = side * rank * 13 * k;
      const sx = L.x - c * back - s * lat;
      const sy = L.y - s * back + c * lat;
      // fly at the leader's depth, so the V is all one size
      e.z += (L.z - e.z) * Math.min(1, dt * 0.6);
      // keep pace with the leader, and ease into the slot
      const ease = Math.min(1, dt * 0.8);
      let mx = f.vx * dt + (sx - e.x) * ease;
      let my = f.vy * dt + (sy - e.y) * ease;
      const cap = 18 * k * dt;
      const m = Math.hypot(mx, my);
      if (m > cap) {
        mx *= cap / m;
        my *= cap / m;
      }
      e.x += mx;
      e.y += my;
      // face the way it moves while catching up, and the leader's way once in place
      const gap = Math.hypot(sx - e.x, sy - e.y) / k;
      const face = gap < 5 || m < 0.01 ? L.heading : Math.atan2(my, mx);
      e.heading += angleDiff(face, e.heading) * Math.min(1, dt * 2);
      // wingbeats ripple down the V
      e.phase += angleDiff(L.phase - rank * 0.75, e.phase) * Math.min(1, dt * 1.5);
      return HELD;
    },
    reset() {
      craneFlocks.length = 0;
    },
  },
  {
    id: "dragons",
    label: "Dragon",
    swatch: [222, 92, 70],
    scale: 1.4,
    radius: 21,
    extent: 17, // visible size, without the fire: used to wrap around the screen edges
    keepInView: true, // so few of them that the sky could otherwise sit empty
    noBokeh: true, // no blurred dragons behind the forest
    zRange: [0.8, 1], // always close: more cells for the details, and brighter
    count: 3,
    speed: 3.4,
    turn: 0.4,
    phaseRate: 1.35,
    mode: "flow",
    direction: 80,
    spread: 0.35,
    trail: { chars: "'`.", color: [255, 200, 160], life: 1.4, at: [[-16, 0]] },
    variants: [
      // crimson
      { body: [196, 62, 50], dark: [104, 26, 24], belly: [238, 176, 120], web: [150, 52, 46], tip: [236, 120, 84], horn: [240, 226, 196], eye: [255, 220, 100] },
      // jade
      { body: [58, 158, 118], dark: [24, 80, 60], belly: [206, 226, 170], web: [52, 126, 100], tip: [120, 214, 170], horn: [236, 232, 204], eye: [255, 226, 100] },
      // pearl
      { body: [222, 222, 234], dark: [130, 132, 152], belly: [250, 246, 238], web: [184, 186, 206], tip: [236, 238, 250], horn: [255, 246, 226], eye: [110, 190, 255] },
      // midnight
      { body: [70, 92, 160], dark: [30, 38, 76], belly: [170, 182, 220], web: [58, 76, 136], tip: [120, 150, 220], horn: [226, 230, 246], eye: [130, 230, 255] },
      // gold
      { body: [214, 160, 64], dark: [112, 72, 24], belly: [250, 226, 160], web: [176, 124, 52], tip: [244, 200, 110], horn: [255, 246, 220], eye: [255, 120, 60] },
    ],
    prep(e, sway, t) {
      // slow, deep wingbeats with long calm glides, like the cranes
      const g = vnoise(t * 0.16, 2.3, e.seed);
      const glide = clamp(g * 2.5 - 1.1, 0, 1);
      const c = Math.cos(e.phase);
      e.f = lerp(0.55 + 0.45 * c, 0.92, glide);
      e.speedMod = 0.85 + 0.25 * c * (1 - glide);
      e.sw = Math.sin(t * 0.7 + e.seed); // the neck and tail sway gently
      e.tw = t * 0.9 + e.seed;
      // seen very slightly from the side: the wing on the viewer's side looks bigger
      e.near += ((Math.cos(e.heading) >= 0 ? 1 : -1) - (e.near || 0)) * 0.05;
      e.near = e.near || 0;
      const b = e.breath;
      e.jaw = 0;
      if (b) {
        if (t < b.fireAt) e.jaw = 0.3 * clamp((t - b.t0) / (b.fireAt - b.t0), 0, 1);
        else if (t < b.end) e.jaw = 1;
        else e.jaw = Math.max(0, 1 - (t - b.end) * 3);
      }
    },
    wobble(e, t) {
      return 0.25 * Math.sin(t * 0.2 + e.seed * 2);
    },
    sample: sampleDragon,
        // tap a tree of the forest and the fire catches it, then spreads through the forest
    onTap(x, y, t) {
      const hitTree = forestTreeAt(x, y);
      const e = nearestAnimal(x, y, (o) => !o.breath);
      if (!e) {
        if (hitTree && hitTree.tr.at < 0) hitTree.tr.at = t;
        return;
      }
      e.breath = { x, y, t0: t, fireAt: t + 0.9, end: t + 2.8, tree: hitTree ? hitTree.tr : null };
      addRipple(x, y, { dur: 0.9, maxR: 3, chars: "·", color: [255, 200, 150] });
    },
    steer(e, t, dt) {
      // dragons give each other room: when two get close they drift gently apart
      const k0 = scaleFor(e) * R.cell;
      for (const o of liveAnimals()) {
        if (o === e) continue;
        const dx = e.x - o.x;
        const dy = e.y - o.y;
        const q = Math.hypot(dx, dy) / (30 * k0);
        if (q < 1 && q > 0) {
          const d = Math.hypot(dx, dy) || 1;
          const push = (1 - q) * 20 * k0 * dt;
          e.x += (dx / d) * push * 0.5;
          e.y += (dy / d) * push + (dy >= 0 ? 1 : -1) * push * 0.5;
        }
      }
      // keep well out of another dragon's fire
      for (const o of liveAnimals()) {
        if (o === e || !o.breath || t > o.breath.end) continue;
        const f = dragonFlame(o, t);
        const px = e.x - f.mx;
        const py = e.y - f.my;
        const along = px * f.c + py * f.s;
        const lat = -px * f.s + py * f.c;
        if (along > -6 * k0 && along < f.reach + 20 * k0 && Math.abs(lat) < 12 * k0) {
          const side = lat >= 0 ? 1 : -1;
          STEER.dx = -f.s * side;
          STEER.dy = f.c * side;
          STEER.boost = 2.2;
          STEER.turn = 3;
          STEER.crowd = 0;
          return true;
        }
      }
      const b = e.breath;
      if (!b) return false;
      if (t > b.end + 0.6) {
        e.breath = null;
        return false;
      }
      // turn to face the spot, slowing down while it breathes
      const m = dragonMouth(e);
      STEER.dx = b.x - m.x;
      STEER.dy = b.y - m.y;
      STEER.turn = 2.2;
      STEER.boost = t < b.fireAt ? 0.6 : 0.3;
      STEER.crowd = 0.5;
      if (t >= b.fireAt && t < b.end) {
        const f = dragonFlame(e, t);
        // the tree catches once the flames reach it
        if (b.tree && b.tree.at < 0 && t > b.fireAt + 0.35) b.tree.at = t;
        const ex = f.mx + f.c * f.len;
        const ey = f.my + f.s * f.len;
        if (Math.random() < dt * 12) spark(ex, ey, { vx: f.c * 26 * R.dpr + rand(-12, 12) * R.dpr, vy: f.s * 26 * R.dpr - rand(6, 18) * R.dpr, grav: -12 * R.dpr, drag: 0.4, life: rand(1.2, 2.2), ch: "*·.", c: [255, 200, 120], a: 0.85, wob: 8 * R.dpr });
      }
      return true;
    },
    over(t) {
      // the fire: a bright core of solid cells inside a flickering flurry of characters
      for (const e of liveAnimals()) {
        const b = e.breath;
        if (!b || t < b.fireAt || t > b.end) continue;
        const f = dragonFlame(e, t);
        if (f.len < R.cell) continue;
        const k = scaleFor(e) * R.cell;
        const ci = f.mx / R.cell;
        const cj = f.my / R.cell;
        const Lc = f.len / R.cell;
        const W = (4 * k) / R.cell;
        const box = Lc + W + 1;
        const tick = (t * 12) | 0;
        for (let j = Math.floor(cj - box); j <= cj + box; j++) {
          for (let i = Math.floor(ci - box); i <= ci + box; i++) {
            const dx = i + 0.5 - ci;
            const dy = j + 0.5 - cj;
            const along = dx * f.c + dy * f.s;
            if (along < 0 || along > Lc) continue;
            const h = along / Lc;
            const lat = Math.abs(-dx * f.s + dy * f.c);
            const w = W * (0.15 + 0.85 * Math.pow(h, 0.6)) * (h > 0.85 ? 1 - (h - 0.85) * 3.5 : 1);
            const turb = vnoise(along * 0.5 - t * 8, lat * 0.6 + e.seed, 9);
            const edge = lat / (w * (0.75 + 0.5 * turb));
            if (edge > 1) continue;
            const heat = 1 - 0.7 * h - 0.6 * edge * edge + 0.1 * turb;
            if (heat > 0.55) fxPaint(i, j, heat > 0.72 ? FIRE_CORE : FIRE_HOT, 0.95, true);
            else {
              const ch = FIRE_CHARS[(hash2(i, j, tick) * FIRE_CHARS.length) | 0];
              fxInk(i, j, ch, heat > 0.32 ? FIRE_MID : FIRE_COOL, 0.9 * (1 - 0.4 * h));
            }
          }
        }
      }
    },
  },
  {
    id: "bats",
    label: "Bat",
    swatch: [160, 130, 220],
    upright: true, // seen from the front, they never turn upside down
    scale: 1.25,
    radius: 12,
    count: 10,
    speed: 2.8,
    turn: 1.4,
    phaseRate: 6.2,
    mode: "wander",
    retarget: [2, 4.5],
    direction: 0,
    spread: 1,
    trail: { chars: "`'.", color: [170, 150, 220], life: 1, at: [[-2, 0]] },
    variants: [
      { body: [128, 104, 196], wing: [150, 122, 214], light: [196, 176, 240], ear: [255, 168, 196] },
      { body: [92, 112, 196], wing: [108, 132, 214], light: [168, 190, 244], ear: [255, 176, 200] },
      { body: [166, 96, 150], wing: [186, 112, 168], light: [228, 172, 214], ear: [255, 186, 206] },
      { body: [84, 148, 160], wing: [98, 166, 176], light: [160, 214, 220], ear: [255, 180, 190] },
    ],
    prep(e, sway, t) {
      e.flap = Math.sin(e.phase);
      e.bob = 0.6 * Math.cos(e.phase);
      // lean into turns as they flit about
      e.tilt = lerp(e.tilt || 0, clamp(Math.cos(e.heading) * 0.22, -0.22, 0.22), 0.1);
      e.blink = (t + e.seed * 0.29) % 3.7 < 0.13;
      // warmed by a nearby lantern
      let lit = 0;
      for (const L of batLamps) if (L.on > 0) lit = Math.max(lit, L.on * clamp(1 - Math.hypot(e.x - L.x, e.y - L.y) / (24 * R.cell * settings.size), 0, 1));
      e.lit = lit;
    },
    sample(u, v, e) {
      if (!batShape(u, v, e)) return false;
      if (e.lit > 0) {
        out.r = lerp(out.r, out.r * 1.25 + 40, e.lit);
        out.g = lerp(out.g, out.g * 1.15 + 22, e.lit);
        out.b = lerp(out.b, out.b * 0.95, e.lit);
      }
      return true;
    },
    shape(u, v, e) {
      const P = e.pal;
      u -= e.bob;
      const av = Math.abs(v);
      // big pointy ears with pink insides
      if (u > 1.5 && u < 5.0) {
        const x = (u - 1.5) / 3.5;
        const half = 1.15 * Math.pow(1 - x, 0.85);
        const cx = 1.35 + 0.45 * x;
        if (Math.abs(av - cx) < half) return Math.abs(av - cx) < half * 0.5 && x < 0.75 ? hit(P.ear) : hit(P.body, 1, 0, 0.92);
      }
      // a round, fluffy little body with a big face
      const d = ell(u, v, 0, 0, 2.8, 2.6);
      if (d < 1) {
        if (!e.blink) {
          if (ell(u, av, 0.85, 0.75, 0.34, 0.34) < 1) return hit(WHITE);
          if (ell(u, av, 0.55, 1.0, 0.85, 0.75) < 1) return hit([20, 18, 30]);
        } else if (Math.abs(u - 0.45) < 0.3 && Math.abs(av - 1.0) < 0.7) return hit([20, 18, 30]);
        if (ell(u, av, -0.45, 1.85, 0.45, 0.5) < 1) return hit(P.ear);
        if (u < -0.75 && u > -1.45 && Math.abs(av - 0.38) < 0.2) return hit(WHITE); // tiny fangs
        if (ell(u, v, -1.4, 0, 1.4, 1.5) < 1) return hit(P.light);
        return hit(P.body, 1, 0, d > 0.78 ? 0.88 : 1);
      }
      // little feet
      if (ell(u, av, -2.7, 0.65, 0.4, 0.35) < 1) return hit(P.body, 1, 0, 0.75);
      // wings: rounded, with scalloped lower edges, beating up and down
      if (av > 1.8) {
        const w = av - 1.8;
        const S = 7.2;
        if (w < S) {
          const s = w / S;
          const lift = e.flap * 2.6 * s; // the tips travel furthest
          const top = 1.6 + lift + 1.3 * Math.sin(Math.PI * Math.min(1, s * 1.25)) - 1.6 * s * s;
          const frac = s * 3 - Math.floor(s * 3);
          const bottom = -1.6 + lift + 1.6 * s + 1.4 * Math.pow(Math.sin(Math.PI * frac), 0.8) * (1 - 0.2 * s);
          if (u < top && u > bottom) {
            const fold = 0.72 + 0.28 * Math.abs(e.flap);
            if (top - u < 0.5) return hit(P.body, 1, 0, fold);
            return hit(P.wing, 1, 0, fold);
          }
        }
      }
      return false;
    },
    // tap: a little lantern lights up; the bats nearby come and circle round it
    onTap(x, y, t) {
      const lamp = { x, y, born: t, until: t + 9 };
      batLamps.push(lamp);
      if (batLamps.length > 2) batLamps.shift().until = t;
      const free = liveAnimals().filter((e) => !e.lamp);
      free.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      const n = Math.min(free.length, 4 + ((Math.random() * 2) | 0));
      // one merry-go-round: all the same way, spread evenly, on rings of different sizes
      const dir = Math.random() < 0.5 ? -1 : 1;
      const a0 = rand(0, TAU);
      for (let q = 0; q < n; q++) {
        const e = free[q];
        const ring = q % 2;
        e.lamp = { lamp, ang: a0 + (q / n) * TAU, rx: ring ? rand(25, 28) : rand(16, 18), ry: ring ? rand(15, 17) : rand(10, 11), w: dir * 0.6, until: lamp.until - rand(0, 1.2) };
      }
    },
    steer(e, t, dt) {
      const o = e.lamp;
      if (!o) return false;
      if (t > o.until) {
        e.lamp = null;
        e.target = e.heading = o.ang;
        e.retargetAt = t + rand(1, 2.5);
        return false;
      }
      const k = scaleFor(e) * R.cell;
      o.ang += o.w * dt;
      const tx = o.lamp.x + Math.cos(o.ang) * o.rx * k;
      const ty = o.lamp.y + Math.sin(o.ang) * o.ry * k;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const d = Math.hypot(dx, dy) || 1;
      const v = clamp(d * 1.8, 2 * k, 24 * k) * dt;
      e.x += (dx / d) * Math.min(v, d);
      e.y += (dy / d) * Math.min(v, d);
      e.heading = Math.atan2(dy, dx);
      return HELD;
    },
    under(t) {
      // the lantern's warm glow on the dark, under the bats
      for (let q = batLamps.length - 1; q >= 0; q--) {
        const L = batLamps[q];
        const age = t - L.born;
        const left = L.until - t;
        if (left < -1.5) {
          batLamps.splice(q, 1);
          continue;
        }
        const on = Math.min(1, age * 2) * clamp((left + 1.5) / 1.5, 0, 1);
        const flick = 0.9 + 0.1 * Math.sin(t * 7) * Math.sin(t * 3.1);
        L.on = on * flick;
        const ci = L.x / R.cell;
        const cj = L.y / R.cell;
        const rad = 16 * settings.size;
        for (let j = Math.floor(cj - rad); j <= cj + rad; j++)
          for (let i = Math.floor(ci - rad); i <= ci + rad; i++) {
            const r = Math.hypot(i + 0.5 - ci, (j + 0.5 - cj) * 1.1) / rad;
            if (r < 1) fxPaint(i, j, LAMP_GLOW, L.on * 0.32 * Math.pow(1 - r, 1.8), false);
          }
      }
    },
    over(t) {
      // the lantern itself: a round paper lantern with a dark cap and ribs,
      // and a few moths fluttering round it
      for (const L of batLamps) {
        if (!(L.on > 0)) continue;
        const ci = L.x / R.cell;
        const cj = L.y / R.cell + Math.sin(t * 1.3) * 0.3;
        const sz = settings.size;
        const rx = 3.2 * sz;
        const ry = 3.9 * sz;
        for (let j = Math.floor(cj - ry - 2); j <= cj + ry + 1; j++)
          for (let i = Math.floor(ci - rx - 1); i <= ci + rx + 1; i++) {
            const dx = (i + 0.5 - ci) / rx;
            const dy = (j + 0.5 - cj) / ry;
            const d = dx * dx + dy * dy;
            if (d < 1) {
              const rib = Math.abs(dy * ry) % (1.6 * sz) < 0.45;
              fxPaint(i, j, d < 0.35 ? LAMP_CORE : rib ? LAMP_RIB : LAMP_BODY, L.on, true);
            } else if (Math.abs(dx) < 0.45 && (Math.abs(dy + 1.08) < 0.12 * (3 / ry) + 0.1 || Math.abs(dy - 1.08) < 0.12 * (3 / ry) + 0.1)) fxPaint(i, j, LAMP_CAP, L.on, true);
          }
        fxInk(ci, cj - ry - 2, "|", LAMP_CAP, L.on * 0.9);
        if (Math.random() < 0.1) spark(L.x + rand(-5, 5) * R.cell, L.y + rand(-5, 5) * R.cell, { vx: rand(-12, 12) * R.dpr, vy: rand(-12, 12) * R.dpr, wob: 16 * R.dpr, drag: 0.9, life: rand(1, 2), ch: pick(["·", "°", "'"]), c: [255, 236, 190], a: 0.8 });
      }
    },
    reset() {
      batLamps.length = 0;
    },
  },
  {
    id: "shoal",
    label: "Fish",
    swatch: [90, 170, 230],
    side: true, // seen from the side
    tilt: 0.8,
    scale: 1.9,
    radius: 5,
    extent: 5,
    count: 36,
    speed: 3.6,
    turn: 1.8,
    phaseRate: 7,
    mode: "school",
    direction: 90,
    spread: 0.45,
    trail: { chars: "°.", color: [140, 190, 230], life: 1, at: [[-3, 0]] },
    variants: [
      // blue
      { back: [70, 130, 214], belly: [210, 230, 250], fin: [150, 190, 240] },
      // neon tetras
      { back: [50, 86, 150], belly: [196, 214, 236], fin: [130, 164, 214], stripe: [80, 220, 255], rear: [246, 70, 84] },
      // gold
      { back: [236, 170, 56], belly: [255, 232, 150], fin: [255, 204, 110] },
      // mint
      { back: [66, 176, 146], belly: [200, 246, 226], fin: [140, 220, 196] },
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
      e.flick = Math.sin(e.phase);
    },
    sample(u, v, e) {
      const P = e.pal;
      if (u > 2.6 || u < -4 || Math.abs(v) > 2.6) return false;
      // a little fan of a tail, flicking
      if (u < -1.7) {
        const t = -1.7 - u;
        const tv = v - e.flick * t * 0.35;
        if (t < 2.1 && Math.abs(tv) < 0.35 + t * 0.62 && !(t > 1.4 && Math.abs(tv) < (t - 1.4) * 0.9)) return hit(P.fin, 0.95);
        return false;
      }
      // a round body, a tiny fin on top
      const d = ell(u, v, 0.2, 0, 2.3, 1.75);
      if (d >= 1) {
        if (u > -1 && u < 0.6 && v < 0 && v > -2.35 + (u + 1) * 0.45) return hit(P.fin, 0.9);
        return false;
      }
      // a big eye with a glint
      if (ell(u, v, 1.25, -0.35, 0.36, 0.36) < 1) return hit(WHITE);
      if (ell(u, v, 1.15, -0.25, 0.62, 0.62) < 1) return hit([16, 18, 28]);
      if (P.stripe && Math.abs(v - 0.05) < 0.38 && u < 0.6) return hit(P.stripe, 1, 0.3, 1.15);
      if (P.rear && u < -0.8 && v > 0.2) return hit(P.rear);
      return hit(v > 0.35 ? P.belly : P.back, 1, 0.08, d > 0.75 ? 0.88 : 1);
    },
    // tap: a fishing hook drops in. A fish comes to sniff the bait, bites,
    // and gets yanked straight up and off the screen, flailing
    onTap(x, y, t) {
      if (fishHooks.some((h) => h.stage !== "gone" && Math.abs(h.x - x) < 20 * R.dpr)) return;
      fishHooks.push({ x, y, born: t, stage: "drop", hy: -2 * R.cell, fish: null, at: t, vy: 0 });
      if (fishHooks.length > 3) fishHooks.shift();
    },
    tick(t, dt) {
      for (let q = fishHooks.length - 1; q >= 0; q--) {
        const h = fishHooks[q];
        const age = t - h.at;
        if (h.stage === "drop") {
          // falls in fast, settles with a little bounce
          const p = Math.min(1, (t - h.born) / 0.7);
          const ease = 1 - Math.pow(1 - p, 3) + Math.sin(p * Math.PI) * 0.06;
          h.hy = lerp(-2 * R.cell, h.y, ease);
          if (p >= 1) {
            h.stage = "wait";
            h.at = t;
            // the nearest fish gets curious
            const e = nearestAnimal(h.x, h.y, (o) => !o.hooked && !o.sniff);
            if (e) {
              e.sniff = h;
              h.fish = e;
            }
          }
        } else if (h.stage === "wait") {
          h.hy = h.y + Math.sin(age * 2.2) * 0.4 * R.cell;
          if (age > 9 || (h.fish && !entities.includes(h.fish))) {
            // nobody bit: reel it back up slowly
            if (h.fish) h.fish.sniff = null;
            h.fish = null;
            h.stage = "reel";
            h.at = t;
          }
        } else if (h.stage === "bite") {
          // a few frantic tugs before the yank
          h.hy = h.y + Math.sin(age * 40) * 0.5 * R.cell;
          const e = h.fish;
          if (age > 0.4) {
            h.stage = "yank";
            h.at = t;
            h.vy = 0;
            // the rest of the school bolts
            for (const o of liveAnimals()) {
              if (o === e) continue;
              const dx = o.x - h.x;
              const dy = o.y - h.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d < tapReach() * 1.4) o.flash = { until: t + rand(0.6, 0.9), dir: Math.atan2(dy, dx), power: 1 - d / (tapReach() * 1.4) };
            }
            for (let n = 0; n < 8; n++) spark(h.x, h.hy, { vx: rand(-60, 60) * R.dpr, vy: -rand(20, 80) * R.dpr, grav: 120 * R.dpr, drag: 0.7, life: rand(0.6, 1.1), ch: pick(["'", "°", ".", "o"]), c: [190, 220, 255], a: 0.9 });
          }
        } else if (h.stage === "yank") {
          // abruptly, ridiculously fast, straight up
          h.vy += 5200 * R.dpr * dt;
          h.hy -= (380 * R.dpr + h.vy) * dt;
          if (h.hy < -40 * R.cell) {
            h.stage = "gone";
            h.at = t;
            const e = h.fish;
            if (e) entities = entities.filter((o) => o !== e);
            // a new fish swims in a little later
            h.respawnAt = t + 3;
          }
        } else if (h.stage === "reel") {
          h.hy -= 160 * R.dpr * dt;
          if (h.hy < -3 * R.cell) {
            h.stage = "gone";
            h.at = t;
          }
        } else if (h.stage === "gone") {
          if (h.respawnAt && t > h.respawnAt) {
            h.respawnAt = 0;
            syncPopulation();
          }
          if (t - h.at > 4) fishHooks.splice(q, 1);
        }
      }
    },
    steer(e, t, dt) {
      const h = e.sniff;
      if (h) {
        if (h.stage === "wait") {
          // swim up to the bait, hesitate, nibble... and bite
          const m = spritePoint(e, 2.4, 0.3, FISH_PT);
          const dx = h.x - m.x;
          const dy = h.hy + 0.9 * R.cell - m.y;
          const d = Math.hypot(dx, dy) || 1;
          const k = scaleFor(e) * R.cell;
          if (d < 0.8 * k) {
            if (!e.nibbleAt) e.nibbleAt = t;
            if (t - e.nibbleAt > 0.8) {
              h.stage = "bite";
              h.at = t;
              e.hooked = h;
              e.sniff = null;
              return HELD;
            }
          }
          const v = clamp(d * 1.6, 0.6 * k, 9 * k) * dt;
          e.x += (dx / d) * Math.min(v, d);
          e.y += (dy / d) * Math.min(v, d);
          e.heading = dx >= 0 ? 0 : Math.PI;
          e.face += clamp((dx >= 0 ? 1 : -1) - e.face, -dt * 3, dt * 3);
          return HELD;
        }
        e.sniff = null;
      }
      const hk = e.hooked;
      if (hk) {
        // hanging from the hook by the mouth, head up, flailing wildly
        const k = scaleFor(e) * R.cell;
        const wild = hk.stage === "yank" ? 1 : 0.5;
        e.ang = -Math.PI / 2 + Math.sin(t * 26) * 0.55 * wild + (hk.stage === "yank" ? Math.sin(t * 9) * 0.4 : 0);
        e.phase += dt * 40;
        e.x = hk.x + Math.sin(t * 31) * 0.6 * k * wild;
        e.y = hk.hy + 3.2 * k;
        if (hk.stage === "yank" && Math.random() < dt * 30) spark(e.x + rand(-2, 2) * k, e.y + rand(0, 4) * k, { vx: rand(-40, 40) * R.dpr, vy: rand(-20, 40) * R.dpr, grav: 160 * R.dpr, life: rand(0.4, 0.8), ch: pick(["'", ".", "°"]), c: [190, 220, 255], a: 0.85 });
        return HELD;
      }
      const f = e.flash;
      if (!f) return false;
      if (t > f.until) {
        e.flash = null;
        return false;
      }
      const left = clamp((f.until - t) / 0.8, 0, 1);
      STEER.dx = Math.cos(f.dir);
      STEER.dy = Math.sin(f.dir);
      STEER.boost = 1 + 5 * left * (0.5 + 0.5 * f.power);
      STEER.turn = 9;
      STEER.crowd = 0;
      return true;
    },
    over(t) {
      for (const h of fishHooks) {
        if (h.stage === "gone") continue;
        const ci = Math.floor(h.x / R.cell);
        const hj = h.hy / R.cell;
        // the line, from the top of the screen down to the hook
        for (let j = 0; j < hj - 1; j++) fxInk(ci, j, "|", FISH_LINE, 0.55, true);
        // a little J-shaped hook, with a wriggling pink worm on it
        const j0 = Math.floor(hj);
        fxPaint(ci, j0 - 1, HOOK_STEEL, 1, true);
        fxPaint(ci, j0, HOOK_STEEL, 1, true);
        fxPaint(ci, j0 + 1, HOOK_STEEL, 1, true);
        fxPaint(ci - 1, j0 + 2, HOOK_STEEL, 1, true);
        fxPaint(ci - 2, j0 + 1, HOOK_STEEL, 1, true);
        if (!h.fish || !h.fish.hooked) {
          const w = Math.sin(t * 7) > 0 ? 1 : 0;
          fxPaint(ci - 1 + w, j0 + 2, FISH_WORM, 1, true);
          fxPaint(ci - w, j0 + 3, FISH_WORM, 1, true);
        }
        const e = h.fish;
        if (e && e.hooked) {
          // a big "!" popping up beside the poor fish
          const k = scaleFor(e) * R.cell;
          const bx = e.x / R.cell + 3.5 * (k / R.cell) + 1;
          const by = (e.y - 3 * k) / R.cell + Math.sin(t * 22) * 0.4;
          const n = h.stage === "yank" ? 2 : 1;
          for (let m = 0; m < n; m++) {
            const x = bx + m * 2;
            for (let r = 0; r < 3; r++) fxPaint(x, by + r, FISH_ALARM, 1, true);
            fxPaint(x, by + 4, FISH_ALARM, 1, true);
          }
        } else if (e && e.sniff && e.nibbleAt) {
          fxInk(e.x / R.cell + 1.5, (e.y - 3.5 * scaleFor(e) * R.cell) / R.cell, "?", [210, 226, 255], 0.9);
        }
      }
    },
    reset() {
      for (const h of fishHooks) if (h.fish) h.fish.sniff = h.fish.hooked = null;
      fishHooks.length = 0;
    },
  },
];
















/* ---------- frogs: flies and tongues ---------- */

const frogFlies = []; // { x, y, bx, by, born, ph, hunter, caught, gone }
const FROG_TONGUE = [255, 122, 152];
const FROG_OUT = 0.16; // seconds for the tongue to shoot out
const FROG_BACK = 0.3; // and to come back with the fly
const FROG_PT = { x: 0, y: 0 };
/* ---------- END frogs */




/* ---------- dragonflies: something to look at ---------- */

const dragonSpots = []; // { x, y, born, until }
/* ---------- END dragonflies */



/* ---------- cranes: flying in a V ---------- */

const craneFlocks = []; // { lead, members, born, until, dir, px, py, vx, vy }
/* ---------- END cranes */









/* ---------- bats: a lantern in the dark ---------- */

const batLamps = []; // { x, y, born, until, on }
const LAMP_GLOW = [255, 196, 110];
const LAMP_CORE = [255, 244, 196];
const LAMP_BODY = [255, 176, 84];
const LAMP_CAP = [120, 70, 50];
const LAMP_RIB = [236, 140, 70];

// the bat's own drawing; the animal's sampler adds the lantern's warm light on top
function batShape(u, v, e) {
  return ANIMAL_BY_ID.bats.shape(u, v, e);
}
/* ---------- END bats */

/* ---------- jellyfish: waves of light ---------- */

const jellyWaves = []; // { x, y, born, lit }
const JELLY_LIGHT = [200, 226, 255];
/* ---------- END jellyfish */





/* ---------- butterflies: tap-grown flowers ---------- */

const flowers = [];
const FLOWER_COLOURS = [
  [255, 168, 200],
  [255, 236, 242],
  [196, 172, 255],
  [255, 196, 120],
  [150, 200, 255],
];
const FLOWER_HEART = [255, 214, 92];
const FLOWER_LEAF = [86, 156, 92];
const FLOWER_STEM = [110, 176, 104];

// time for the stem to grow from the bottom of the screen up to the bloom
function flowerGrowTime(fl) {
  return 0.8 + Math.min(2.2, (R.H - fl.y) / (380 * R.dpr));
}

// a flower that grows from the bottom of the screen: the stem rises, leaves unfold
// along it, then the bloom opens where you clicked. At the end it wilts away.
function drawFlower(fl, age) {
  const size = settings.size;
  const grow = flowerGrowTime(fl);
  const close = clamp((fl.life - age) / 1.8, 0, 1);
  const a = Math.min(1, age * 4) * Math.min(1, close * 1.5);
  const ci = fl.x / R.cell;
  const top = fl.y / R.cell;
  const base = R.rows + 1;
  const H = base - top;
  // the stem, growing upward with a gentle curve and sway
  const g = clamp(age / grow, 0, 1);
  const reach = H * (1 - Math.pow(1 - g, 2.2));
  const sway = (j) => {
    const s = (base - j) / H; // 0 at the bottom, 1 at the bloom
    return Math.sin(s * Math.PI) * fl.bend + Math.sin(age * 0.9 + s * 2) * 0.35 * s;
  };
  let prev = Math.round(ci + sway(base));
  for (let q = 0; q <= reach; q++) {
    const j = base - q;
    const x = Math.round(ci + sway(j));
    fxInk(x, j, x > prev ? "/" : x < prev ? "\\" : "|", FLOWER_STEM, a * 0.95, false);
    // leaves unfold in turn as the stem passes them
    const s = q / H;
    for (const L of fl.leaves) {
      if (Math.abs(s - L.at) > 0.5 / H) continue;
      const open = clamp((reach / H - L.at) * 6, 0, 1);
      for (let k = 1; k <= Math.round(3 * open * size); k++) fxPaint(x + L.side * k, j - Math.round(k * 0.45), FLOWER_LEAF, a * (k === 1 ? 0.95 : 0.8), false);
    }
    prev = x;
  }
  if (g < 1) return;
  // the bloom: five round petals around a golden heart, opening with a little bounce
  const t2 = age - grow;
  const open = t2 < 0.9 ? 1 - Math.pow(1 - t2 / 0.9, 3) * Math.cos((t2 / 0.9) * 4) : 1;
  const gsz = clamp(open, 0, 1.12) * (0.35 + 0.65 * close) * size * 0.95;
  if (gsz <= 0.05) return;
  const bx = ci + sway(top);
  const spin = fl.spin + age * 0.05;
  const R0 = 4 * gsz;
  for (let j = Math.floor(top - R0 - 1); j <= top + R0 + 1; j++) {
    for (let i = Math.floor(bx - R0 - 1); i <= bx + R0 + 1; i++) {
      const dx = i + 0.5 - bx;
      const dy = j + 0.5 - top;
      const r = Math.hypot(dx, dy);
      if (r < 0.9 * gsz) {
        fxPaint(i, j, FLOWER_HEART, a, false);
        continue;
      }
      const ang = Math.atan2(dy, dx) - spin;
      const pa = (Math.round((ang / TAU) * 5) / 5) * TAU;
      const rx = dx * Math.cos(spin) + dy * Math.sin(spin);
      const ry = -dx * Math.sin(spin) + dy * Math.cos(spin);
      const pd = Math.hypot(rx - Math.cos(pa) * 1.9 * gsz, ry - Math.sin(pa) * 1.9 * gsz) / (1.45 * gsz);
      if (pd < 1) fxPaint(i, j, pd > 0.7 ? mix(fl.c, [0, 0, 0], 0.22) : r < 1.5 * gsz ? mix(fl.c, WHITE, 0.4) : fl.c, a, false);
    }
  }
}
/* ---------- END butterflies */




/* ---------- fish: gone fishing ---------- */

const fishHooks = []; // { x, y, born, stage, hy, fish, at, vy, respawnAt }
const FISH_PT = { x: 0, y: 0 };
const FISH_LINE = [200, 210, 226];
const HOOK_STEEL = [196, 204, 218];
const FISH_WORM = [255, 128, 150];
const FISH_ALARM = [255, 224, 96];
/* ---------- END shoal */






/* ---------- dragons ----------
   Seen from above (and very slightly from the side), gliding like the cranes
   on big membranous wings. +u toward the head (snout at u = 12.8), v lateral. */

const DRAGON_PT = { x: 0, y: 0 };
const FIRE_CORE = [255, 248, 214];
const FIRE_HOT = [255, 214, 96];
const FIRE_MID = [255, 150, 50];
const FIRE_COOL = [236, 76, 40];
const FIRE_CHARS = "*+x·°";
const DRAGON_FLAME = { mx: 0, my: 0, c: 1, s: 0, len: 0, reach: 0 };

// lateral sway of the neck and tail
function dragonSway(u, e) {
  if (u > 4) return 0.5 * e.sw * sq((u - 4) / 8);
  if (u < -4) return 1.4 * ((-4 - u) / 13) * Math.sin(e.tw + u * 0.35);
  return 0;
}

/* The wing, built like a bat's: an arm from the shoulder to the elbow and the
   wrist (with a small thumb claw), then four long fingers fanning back, the
   membrane stretched between them in scallops and attached along the flank.
   Points are (u, w): w runs out from the body side, at full spread. */
const WING_SPAN = 13;
const WING = (() => {
  const S = WING_SPAN;
  const sh = [1.6, 0];
  const el = [3.8, 0.3 * S];
  const wr = [2.7, 0.52 * S];
  const tips = [[-1.4, 1.0 * S], [-4.3, 0.86 * S], [-6.0, 0.64 * S], [-6.5, 0.38 * S]];
  const attach = [-5.4, 0.02 * S];
  const fan = tips.concat([attach]).map((p) => ({ p, ang: Math.atan2(p[1] - wr[1], p[0] - wr[0]), len: Math.hypot(p[0] - wr[0], p[1] - wr[1]) }));
  return { sh, el, wr, tips, attach, fan };
})();

function inTri(px, py, a, b, c) {
  const d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]);
  const d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1]);
  const d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

// 0 nothing, 1 membrane (with how far out, in out.r), 2 bone, 3 claw
const WING_HIT = { kind: 0, depth: 0 };
function dragonWingAt(u, ws) {
  const W = WING;
  const H = WING_HIT;
  H.kind = 0;
  if (ws < -0.3 || ws > WING_SPAN + 1.2 || u > 4.6 || u < -7.6) return H;
  // bones: the arm, and the fingers reaching slightly past the membrane to a claw
  if (segDist(u, ws, W.sh[0], W.sh[1], W.el[0], W.el[1]) < 0.55 || segDist(u, ws, W.el[0], W.el[1], W.wr[0], W.wr[1]) < 0.48) return ((H.kind = 2), H);
  if (segDist(u, ws, W.wr[0], W.wr[1], W.wr[0] + 0.9, W.wr[1] + 0.5) < 0.3) return ((H.kind = 3), H); // thumb claw
  for (const t of W.tips) {
    const dx = t[0] - W.wr[0];
    const dy = t[1] - W.wr[1];
    const L = Math.hypot(dx, dy);
    const ex = t[0] + (dx / L) * 0.7;
    const ey = t[1] + (dy / L) * 0.7;
    const d = segDist(u, ws, W.wr[0], W.wr[1], ex, ey);
    if (d < 0.32) return ((H.kind = Math.hypot(u - t[0], ws - t[1]) < 0.75 && Math.hypot(u - W.wr[0], ws - W.wr[1]) > L ? 3 : 2), H);
  }
  // membrane: the triangles by the arm, and the fan between the fingers
  if (inTri(u, ws, W.sh, W.el, W.wr) || inTri(u, ws, W.sh, W.wr, W.attach)) {
    H.kind = 1;
    H.depth = 0.25;
    return H;
  }
  const ang = Math.atan2(ws - W.wr[1], u - W.wr[0]);
  const d = Math.hypot(u - W.wr[0], ws - W.wr[1]);
  for (let k = 0; k < W.fan.length - 1; k++) {
    const A = W.fan[k];
    const B = W.fan[k + 1];
    // angles sweep from the outer finger round to the flank
    let a0 = A.ang;
    let a1 = B.ang;
    let x = ang;
    if (a1 < a0) a1 += TAU;
    if (x < a0) x += TAU;
    if (x > a1) continue;
    const fr = (x - a0) / (a1 - a0 || 1);
    // each panel of membrane is pulled in between the fingertips
    const scallop = k === W.fan.length - 2 ? 0.12 : 0.24;
    const r = lerp(A.len, B.len, fr) * (1 - scallop * Math.sin(Math.PI * fr));
    if (d < r) {
      H.kind = 1;
      H.depth = d / r;
      return H;
    }
    return H;
  }
  return H;
}

function sampleDragon(u, v, e) {
  if (u < -19 || u > 14.5) return false;
  const P = e.pal;
  const vv = v - dragonSway(u, e);
  const av = Math.abs(vv);
  const nearSide = Math.sign(v || 1) === Math.sign(e.near || 1) ? 1 : 0;
  const tilt = Math.abs(e.near || 0);
  const side = nearSide ? 1 + 0.08 * tilt : 1 - 0.1 * tilt;

  // head: a long skull, brow ridges over glowing eyes, nostrils, two pairs of horns
  if (u > 8) {
    if (ell(u, av, 10.5, 0.72, 0.38, 0.3) < 1) return hit(P.eye, 1, 0.3, 1.2);
    if (segDist(u, av, 9.9, 0.95, 11.1, 0.75) < 0.22) return hit(P.dark, 1, 0, side);
    if (u > 12.4 && u < 12.9 && Math.abs(av - 0.35) < 0.16) return hit(P.dark);
    const jaw = 0.3 * (e.jaw || 0);
    if (ell(u, vv, 10.0, 0, 1.9, 1.25 + jaw) < 1 || (u > 10.5 && u < 13.3 && av < (0.95 + jaw) * (1 - (u - 10.5) / 3.6))) {
      if (u > 12 && av < 0.18 && e.jaw > 0.3) return hit(FIRE_HOT);
      return hit(P.body, 1, 0.06, (av < 0.3 ? 1.1 : 1) * side);
    }
  }
  if (segDist(u, av, 9.2, 0.75, 7.0, 1.9) < 0.3 || segDist(u, av, 7.0, 1.9, 6.0, 2.0) < 0.22) return hit(P.horn);
  if (segDist(u, av, 9.6, 1.1, 8.4, 1.7) < 0.2) return hit(P.horn, 1, 0, 0.9);

  // neck, body and tail: rows of scales, a crest of spines down the back
  let hw = 0;
  if (u > 4 && u <= 9) hw = 0.95 - 0.35 * ((u - 4) / 5);
  else if (u > -4.5 && u <= 4) hw = 1.95 * Math.sqrt(Math.max(0, 1 - sq((u + 0.2) / 4.3))) + 0.4;
  else if (u <= -4.5 && u > -16.5) hw = Math.max(1.3 * (1 - (-4.5 - u) / 12.5) + 0.15, e.thin);
  if (hw > 0 && av < hw) {
    // spines: little diamonds along the middle of the back
    const sp = ((u * 0.75) % 1 + 1) % 1;
    if (u < 8.5 && u > -14 && av < 0.42 * (1 - Math.abs(sp - 0.5) * 2) + 0.05) return hit(P.dark, 1, 0, 1.05);
    const scale = ((Math.floor(u * 1.7) + Math.floor(av * 1.7)) & 1) ? 0.92 : 1;
    return hit(P.body, 1, 0.05, (av > hw * 0.72 ? 0.86 : 1) * scale * side);
  }
  // spade at the end of the tail
  if (u < -15.8 && u > -18.6 && av < 1.2 * (1 - Math.abs(u + 16.9) / 1.7)) return hit(P.dark);
  // hind legs tucked back, claws showing
  if (ell(u, av, -2.8, 1.9, 1.0, 0.6) < 1) return hit(P.body, 1, 0, 0.82 * side);
  if (segDist(u, av, -3.4, 2.2, -4.6, 2.4) < 0.25) return hit(P.horn, 1, 0, 0.85);

  // the wings: the one on the viewer's side a little longer and lighter
  const reach = nearSide ? 1 + 0.08 * tilt : 1 - 0.14 * tilt;
  const ws = (av - 1.15) / Math.max(0.25, e.f * reach);
  const wh = dragonWingAt(u, ws);
  if (!wh.kind) return false;
  const shade = (0.72 + 0.28 * e.f) * (nearSide ? 1 : 1 - 0.18 * tilt);
  if (wh.kind === 2) return hit(P.dark, 1, 0, shade * 1.1);
  if (wh.kind === 3) return hit(P.horn, 1, 0, shade);
  // the membrane: lit near the bones, deeper and more see-through toward its edge
  return hit(mix(P.web, P.tip, wh.depth * 0.6), 1, 0, shade * (1.12 - 0.32 * wh.depth));
}

// the tip of the snout, in screen pixels
function dragonMouth(e) {
  return spritePoint(e, 13.3, dragonSway(13.3, e), DRAGON_PT);
}

// where the fire starts and which way it goes; the stream stops short of any other dragon
function dragonFlame(e, t) {
  const b = e.breath;
  const f = DRAGON_FLAME;
  const m = dragonMouth(e);
  f.mx = m.x;
  f.my = m.y;
  // the stream can only point roughly the way the head faces
  const face = e.heading;
  let dir = Math.atan2(b.y - m.y, b.x - m.x);
  dir = face + clamp(angleDiff(dir, face), -0.6, 0.6);
  f.c = Math.cos(dir);
  f.s = Math.sin(dir);
  const k = scaleFor(e) * R.cell;
  f.reach = 24 * k;
  let len = f.reach * Math.min(1, (t - b.fireAt) / 0.4) * Math.min(1, (b.end - t) / 0.5 + 0.2);
  for (const o of entities) {
    if (o === e || o.A !== e.A || o.leaving || o.bokeh) continue;
    const px = o.x - m.x;
    const py = o.y - m.y;
    const along = px * f.c + py * f.s;
    const lat = Math.abs(-px * f.s + py * f.c);
    const ko = scaleFor(o) * R.cell;
    if (along > 0 && lat < 8 * ko) len = Math.min(len, Math.max(0, along - 22 * ko));
  }
  f.len = Math.max(0, len);
  return f;
}
/* ---------- END dragons */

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
  tuneVersion: 2,
};
const TUNE_VERSION = 2;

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

  // the animals were redrawn in tune version 2, with new default directions
  const tune = raw.tune && typeof raw.tune === "object" && raw.tuneVersion === TUNE_VERSION ? raw.tune : {};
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

const BG = [0, 0, 0]; // pure black: OLED screens switch those pixels off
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
  e.face = Math.cos(e.heading) >= 0 ? 1 : -1;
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
  for (const A of ANIMALS) if (A.reset) A.reset();
  sparks.length = 0;
  hearts.length = 0;
  syncPopulation();
  return true;
}

function switchAnimal(id) {
  if (!showAnimal(id)) return;
  settings.animal = id;
  rememberShown(id);
  saveSettings();
}

/* ---------- sprite frame ----------
   Most animals are seen from above and simply turn to face where they go.
   Side-view animals (A.side) keep their feet down: they mirror to face left
   or right, with a quick squash while they turn round, and tilt a little
   up or down. Upright animals (A.upright) never turn at all. */

const STEER = { dx: 0, dy: 0, boost: 1, turn: 1, crowd: 1 };
const HELD = 2; // returned by A.steer when the animal positioned itself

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
  return Math.abs(f) < 0.16 ? (f < 0 ? -0.16 : 0.16) : f;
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

/* ---------- effects drawn by an animal's interaction ----------
   `front` effects cover the animals, the others sit underneath them. */

function fxPaint(i, j, c, a, front = false) {
  i = Math.floor(i);
  j = Math.floor(j);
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

function fxInk(i, j, ch, c, a, front = true) {
  i = Math.floor(i);
  j = Math.floor(j);
  if (i < 0 || j < 0 || i >= R.cols || j >= R.rows || a <= 0.012) return;
  glyphs.push(i, j, front ? 32001 : -1, c[0] * light.r, c[1] * light.g, c[2] * light.b, Math.min(1, a), ch);
}

// small drifting particles (pollen, bubbles, embers, sparkles...)
const sparks = []; // { x, y, vx, vy, age, life, ch, c, a, front, wob, grav }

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
    fxInk(p.x / R.cell, p.y / R.cell, ch, p.c, a, p.front);
  }
}

// a little pixel heart that floats up and fades
const hearts = []; // { x, y, age, life, c }
const HEART = [" X X ", "XXXXX", "XXXXX", " XXX ", "  X  "];

function heartPop(x, y, c = [255, 140, 176]) {
  hearts.push({ x, y, age: 0, life: 1.8, c });
  if (hearts.length > 12) hearts.shift();
}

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
    const ci = h.x / R.cell + Math.sin(h.age * 3) * 0.6;
    const cj = h.y / R.cell - h.age * 3.2;
    for (let r = 0; r < HEART.length; r++)
      for (let c = 0; c < 5; c++) if (HEART[r][c] === "X") fxPaint(ci + c - 2, cj + r - 2, r === 1 && c === 1 ? mix(h.c, WHITE, 0.6) : h.c, a, true);
  }
}

// the live, settled animals of the current kind
function liveAnimals() {
  const A = ANIMAL_BY_ID[current];
  return entities.filter((e) => e.A === A && !e.leaving && !e.bokeh && e.fade > 0.6);
}

function nearestAnimal(x, y, filter) {
  let best = null;
  let bd = Infinity;
  for (const e of liveAnimals()) {
    if (filter && !filter(e)) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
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

  // most animals have an interaction of their own
  if (A.onTap) {
    A.onTap(x, y, simTime);
    return;
  }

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

  const cur = ANIMAL_BY_ID[current];
  if (cur.tick) cur.tick(t, dt * motion);
  stepSparks(dt * motion);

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

  // samplers use this to keep thin parts (necks, legs) at least about one cell wide
  e.thin = 0.55 / k;
  const ang = spriteAngle(e);
  const cs = Math.cos(ang) / k;
  const sn = Math.sin(ang) / k;
  const f = faceOf(e);
  const bright = brightOf(e);

  for (let j = j0; j <= j1; j++) {
    const dy = j + 0.5 - cy;
    for (let i = i0; i <= i1; i++) {
      const dx = i + 0.5 - cx;
      if (A.sample((dx * cs + dy * sn) / f, -dx * sn + dy * cs, e)) putCell(e, i, j, order, buf, transparentBg, bright);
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

let trailChars = ".";

function render(dt) {
  const buf = R.buf;
  buf.fill(0); // transparent: the blurred far layer shows through empty cells
  R.occ.fill(-1);
  glyphs.length = 0;
  sceneInk.length = 0;
  const sdt = dt * (reducedMotion.matches ? 0.3 : 1);
  drawScenes(false, sdt);
  const cur = ANIMAL_BY_ID[current];
  if (cur.under) cur.under(simTime, sdt);

  const sorted = entities.slice().sort((a, b) => a.z - b.z);
  for (let n = 0; n < sorted.length; n++) {
    rasterize(sorted[n], n, buf, false);
    emitTrails(sorted[n], dt);
  }
  drawFood(buf);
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

// OLED scenery: pure black, with a few vivid colours that glow out of it
const STAR = [215, 225, 255];
const GRASS = [40, 150, 84];
const GRASS_LIGHT = [96, 206, 120];
const STEM = [60, 150, 80];
const PETALS = [
  [255, 96, 170],
  [255, 214, 70],
  [180, 120, 255],
  [255, 140, 90],
  [110, 190, 255],
];
const POLLEN = [255, 222, 120];
const PAD = [18, 92, 50];
const PAD_LIGHT = [34, 130, 70];
const PAD_RIM = [70, 184, 96];
const LOTUS = [255, 110, 186];
const LOTUS_HEART = [255, 226, 120];
const MOON_GOLD = [255, 222, 140];
const RIPPLE = [80, 200, 230];
const RAIN = [130, 196, 255];
const PLANKTON = [
  [70, 220, 255],
  [255, 90, 220],
  [160, 110, 255],
];
const SURFACE = [24, 80, 190];
const REED = [44, 140, 80];
const CATTAIL = [170, 100, 50];
const WATER = [50, 170, 210];
const FIREFLY = [190, 255, 90];
const SUN = [255, 70, 56];
const SUN_TOP = [255, 150, 90];
const MIST = [255, 140, 170];
const MOUNT_SIL = [36, 26, 70];
const RAY = [40, 180, 210];
const KELP = [40, 180, 110];
const CORALS = [
  [255, 90, 130],
  [255, 160, 60],
  [190, 100, 255],
];
const BUBBLE = [150, 220, 255];
const PINES = [
  [6, 18, 14],
  [9, 28, 20],
  [13, 40, 28],
];
const PINE_EDGE = [30, 78, 52];
const CHAR = [26, 14, 12];
const FOREST_FIRE = [
  [255, 246, 200],
  [255, 206, 80],
  [255, 130, 36],
  [214, 50, 26],
];
const EMBER = [255, 160, 70];
const SMOKE = [90, 84, 90];
const FIRE_GLOW = [255, 96, 30];
const MOON = [255, 238, 176];
const MOON_SHADE = [214, 196, 136];
const NIGHT_CLOUD = [90, 74, 150];
const HILLS = [30, 20, 56];

// stars: always there on the black, brighter at night
function initStars(st, sky) {
  st.stars = [];
  const n = Math.round((st.cols * st.rows * sky) / 150);
  for (let q = 0; q < n; q++) {
    const r = Math.random();
    st.stars.push({ i: rand(0, st.cols) | 0, j: rand(0, st.rows * sky) | 0, ph: rand(0, TAU), sp: rand(0.5, 2), ch: r < 0.07 ? "+" : r < 0.5 ? "." : "·" });
  }
}

function drawStars(st, t) {
  const k = 0.35 + 0.65 * light.night;
  for (const s of st.stars) {
    const tw = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
    ink(s.i, s.j, s.ch, STAR, k * (0.1 + 0.45 * tw * tw));
  }
}

// a glowing disc (sun, moon) with a soft halo; `shade(i, j, d)` can darken parts of it
function glowDisc(ci, cj, r, top, bottom, a, halo, shade) {
  const H = r * halo;
  for (let j = Math.floor(cj - H); j <= cj + H; j++) {
    for (let i = Math.floor(ci - H); i <= ci + H; i++) {
      const d = Math.hypot(i + 0.5 - ci, j + 0.5 - cj);
      if (d < r) {
        const c = mix(top, bottom, clamp((j + 0.5 - (cj - r)) / (2 * r), 0, 1));
        paint(i, j, shade ? shade(i, j, d, c) : c, a);
      } else if (d < H) paint(i, j, bottom, a * 0.2 * sq(1 - (d - r) / (H - r)));
    }
  }
}

// a silhouette filled down to the bottom of the screen
function fillRidge(r, c, a) {
  for (let i = 0; i < r.length; i++) for (let j = Math.floor(r[i]); j < R.rows; j++) paint(i, j, c, a);
}

function ridgeLine(cols, base, amp, f, seed) {
  const r = new Float32Array(cols);
  for (let i = 0; i < cols; i++) r[i] = base - amp * vnoise(i * f, 3, seed) - amp * 0.4 * vnoise(i * f * 2.7, 5, seed + 1);
  return r;
}

function makePads(st, n, r0, r1, flowerChance) {
  const pads = [];
  for (let q = 0; q < n * 6 && pads.length < n; q++) {
    const p = { ci: rand(0, st.cols), cj: rand(0, st.rows), r: rand(r0, r1), notch: rand(0, TAU), flower: Math.random() < flowerChance, seed: (Math.random() * 1e6) | 0, ph: rand(0, TAU) };
    if (pads.some((o) => Math.hypot(o.ci - p.ci, o.cj - p.cj) < o.r + p.r + 3)) continue;
    pads.push(p);
  }
  return pads;
}

function drawPads(st, alpha, t) {
  for (const p of st.pads) {
    const r = p.r;
    for (let j = Math.floor(p.cj - r); j <= Math.ceil(p.cj + r); j++) {
      for (let i = Math.floor(p.ci - r); i <= Math.ceil(p.ci + r); i++) {
        const dx = i + 0.5 - p.ci;
        const dy = j + 0.5 - p.cj;
        const d = Math.hypot(dx, dy) / r;
        if (d > 1) continue;
        if (d > 0.3 && Math.abs(angleDiff(Math.atan2(dy, dx), p.notch)) < 0.2) continue; // the notch
        paint(i, j, d > 0.82 ? PAD_RIM : hash2(i, j, p.seed) > 0.86 ? PAD_LIGHT : PAD, alpha);
      }
    }
    if (p.flower) {
      // a pink lotus, glowing softly
      const fi = Math.round(p.ci - r * 0.3);
      const fj = Math.round(p.cj - r * 0.3);
      const glow = 0.85 + 0.15 * Math.sin(t * 0.8 + p.ph);
      paint(fi, fj, LOTUS_HEART, glow);
      for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) paint(fi + a, fj + b, LOTUS, glow);
      for (const [a, b] of [[-1, -1], [1, -1]]) paint(fi + a, fj + b, LOTUS, glow * 0.55);
    }
  }
}

function makeGrass(st, chance, maxH) {
  const g = [];
  for (let i = 0; i < st.cols; i++) if (Math.random() < chance) g.push({ i, h: 1 + ((Math.random() * maxH) | 0), ph: rand(0, TAU), c: Math.random() < 0.35 ? GRASS_LIGHT : GRASS });
  return g;
}

function drawGrass(st, t, alpha) {
  const base = st.rows - 1;
  for (const b of st.grass) stalk(b.i, base, b.h, Math.sin(t * 0.8 + b.ph) * 0.35 * b.h, b.c, alpha);
}

function makeFlies(st, n) {
  const f = [];
  for (let q = 0; q < n; q++) f.push({ x: rand(0, st.cols), y: rand(st.rows * 0.35, st.rows), ph: rand(0, TAU), sp: rand(0.15, 0.45), blink: rand(0.6, 1.4) });
  return f;
}

function drawFlies(st, t) {
  const k = 0.45 + 0.55 * light.night;
  for (const f of st.flies) {
    const x = f.x + Math.sin(t * f.sp + f.ph) * 7;
    const y = f.y + Math.sin(t * f.sp * 1.3 + f.ph * 2) * 4;
    const glow = Math.pow(Math.max(0, Math.sin(t * f.blink + f.ph)), 3);
    if (glow < 0.05) continue;
    ink(x, y, glow > 0.6 ? "*" : "·", FIREFLY, k * glow * 0.95);
    if (glow > 0.7) paint(x, y, FIREFLY, k * (glow - 0.7) * 0.8);
  }
}

// rings spreading on still water (rain, fish rising)
function stepRings(st, t, dt, rate, maxR, color) {
  if (Math.random() < dt * rate) st.rings.push({ x: rand(0, st.cols), y: rand(st.rows * 0.15, st.rows), born: t, R: rand(maxR * 0.5, maxR) });
  for (let q = st.rings.length - 1; q >= 0; q--) {
    const g = st.rings[q];
    const p = (t - g.born) / 2.6;
    if (p > 1) {
      st.rings.splice(q, 1);
      continue;
    }
    const r = 0.5 + g.R * (1 - Math.pow(1 - p, 2));
    const a = 0.6 * (1 - p);
    const n = Math.max(6, Math.ceil(TAU * r * 1.1));
    for (let k = 0; k < n; k++) {
      const ang = (k / n) * TAU;
      ink(g.x + Math.cos(ang) * r, g.y + Math.sin(ang) * r * 0.55, "·", color, a);
    }
  }
}

// a tree's fire: intensity f (0..1), how charred it is
const FIRE_BURN = 9; // seconds a tree burns at full strength
const FIRE_STATE = { f: 0, char: 0 };
function forestFire(tr, t) {
  FIRE_STATE.f = 0;
  FIRE_STATE.char = 0;
  if (tr.at < 0 || t < tr.at) return FIRE_STATE;
  const age = t - tr.at;
  FIRE_STATE.f = clamp(age / 1.2, 0, 1) * clamp(1 - (age - FIRE_BURN) / 3, 0, 1);
  // charred as it burns, then slowly green again
  FIRE_STATE.char = clamp((age - 1.5) / 4, 0, 1) * clamp(1 - (age - FIRE_BURN - 14) / 8, 0, 1);
  if (age > FIRE_BURN + 22) {
    tr.at = -1;
    tr.spread = false;
  }
  return FIRE_STATE;
}

// the forest seen from above: tree crowns packed over the whole screen, the
// dark forest floor showing between them. Each crown's cells are worked out once.
function makeForest(st) {
  st.trees = [];
  const area = st.cols * st.rows;
  for (let q = 0; q < area / 9 && st.trees.length < area / 24; q++) {
    const r = rand(2.4, 5.2);
    const x = rand(-2, st.cols + 2);
    const y = rand(-2, st.rows + 2);
    if (st.trees.some((o) => Math.hypot(o.x - x, o.y - y) < (o.r + r) * 0.78)) continue;
    st.trees.push({ x, y, r, pine: Math.random() < 0.6, tone: rand(0.75, 1.15), seed: (Math.random() * 1e6) | 0, at: -1, spread: false, cells: null });
  }
  // the bigger crowns sit on top
  st.trees.sort((a, b) => a.r - b.r);
  for (const tr of st.trees) {
    tr.cells = [];
    const pts = tr.pine ? 9 : 6;
    for (let j = Math.floor(tr.y - tr.r - 1); j <= tr.y + tr.r + 1; j++) {
      for (let i = Math.floor(tr.x - tr.r - 1); i <= tr.x + tr.r + 1; i++) {
        const dx = i + 0.5 - tr.x;
        const dy = j + 0.5 - tr.y;
        const d = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        // pines: a star of needle tips; broadleaf trees: soft lumpy rounds
        const edge = tr.pine ? tr.r * (0.78 + 0.22 * Math.abs(Math.cos(ang * pts * 0.5 + tr.seed))) : tr.r * (0.85 + 0.15 * vnoise(Math.cos(ang) * 2 + 5, Math.sin(ang) * 2, tr.seed));
        if (d > edge) continue;
        // lit from the top left: a bright rim on that side, shade on the other
        const lit = -(dx + dy) / (Math.SQRT2 * tr.r);
        const k = d / edge;
        let c = mix(PINES[k < 0.35 ? 2 : k < 0.75 ? 1 : 0], PINES[2], clamp(lit * 0.6, 0, 1));
        if (k > 0.72 && lit > 0.25) c = mix(c, PINE_EDGE, 0.55);
        if (tr.pine && k < 0.18) c = mix(c, PINE_EDGE, 0.35); // the pointed tip
        tr.cells.push(i, j, c[0] * tr.tone, c[1] * tr.tone, c[2] * tr.tone);
      }
    }
  }
}

const TREE_C = [0, 0, 0];
function drawCrown(st, tr, t, dt) {
  const { f, char } = forestFire(tr, t);
  const cells = tr.cells;
  for (let q = 0; q < cells.length; q += 5) {
    const i = cells[q];
    const j = cells[q + 1];
    TREE_C[0] = cells[q + 2];
    TREE_C[1] = cells[q + 3];
    TREE_C[2] = cells[q + 4];
    let c = TREE_C;
    if (char > 0) c = mix(c, CHAR, char);
    if (f > 0) {
      // dark, charring needles with tongues of flame running through them
      c = mix(c, CHAR, f * 0.7);
      const heat = vnoise(i * 0.8 - t * 2, j * 0.8 + t * 3, tr.seed) * f * (1.15 - 0.4 * Math.hypot(i + 0.5 - tr.x, j + 0.5 - tr.y) / tr.r);
      if (heat > 0.74) c = FOREST_FIRE[1];
      else if (heat > 0.62) c = FOREST_FIRE[2];
      else if (heat > 0.5) c = FOREST_FIRE[3];
      else if (heat > 0.4) c = mix(c, FOREST_FIRE[3], 0.45);
    }
    paint(i, j, c, 1);
  }
  if (f <= 0) return;
  // the fire's glow on the forest floor around the tree
  const gr = tr.r + 2.5;
  const n = Math.ceil(TAU * gr);
  for (let q = 0; q < n; q++) {
    const ang = (q / n) * TAU;
    for (let k = 0; k < 2; k++) paint(tr.x + Math.cos(ang) * (gr - k), tr.y + Math.sin(ang) * (gr - k), FIRE_GLOW, 0.18 * f * (0.6 + 0.4 * Math.sin(t * 7 + q)));
  }
  // flames flickering over the crown
  for (let q = 0; q < 6 * f; q++) {
    const ang = hash2(q, (t * 6) | 0, tr.seed) * TAU;
    const d = hash2(q + 9, (t * 6) | 0, tr.seed) * tr.r * 0.8;
    ink(tr.x + Math.cos(ang) * d, tr.y + Math.sin(ang) * d, pick(["^", "*", "'"]), FOREST_FIRE[q % 3 === 0 ? 0 : 1], 0.95);
  }
  // embers and smoke drifting off
  if (Math.random() < dt * 2.5 * f) spark((tr.x + rand(-0.6, 0.6) * tr.r) * R.cell, (tr.y + rand(-0.6, 0.6) * tr.r) * R.cell, { vx: rand(-14, 14) * R.dpr, vy: -rand(8, 26) * R.dpr, wob: 10 * R.dpr, drag: 0.7, life: rand(1.5, 3), ch: pick(["*", "·", "'"]), c: EMBER, a: 0.9, front: false });
  if (Math.random() < dt * 1.2 * f) spark(tr.x * R.cell, tr.y * R.cell, { vx: rand(4, 14) * R.dpr, vy: -rand(4, 12) * R.dpr, wob: 6 * R.dpr, drag: 0.85, life: rand(2.5, 4), ch: "oO°", c: SMOKE, a: 0.4, front: false });
  // the fire spreads to the neighbouring crowns
  if (!tr.spread && t - tr.at > 1.4) {
    tr.spread = true;
    for (const o of st.trees) {
      if (o === tr || o.at >= 0) continue;
      if (Math.hypot(o.x - tr.x, o.y - tr.y) < tr.r + o.r + 3) o.at = t + rand(0.4, 2.2);
    }
  }
}

// the dragon scene's tree under a point, the crown on top first
function forestTreeAt(x, y) {
  const s = scenes.find((q) => q.id === "dragons" && !q.leaving && q.st && q.st.trees);
  if (!s) return null;
  const ci = x / R.cell;
  const cj = y / R.cell;
  for (let q = s.st.trees.length - 1; q >= 0; q--) {
    const tr = s.st.trees[q];
    if (Math.hypot(ci - tr.x, cj - tr.y) < tr.r * 0.95) return { tr, st: s.st };
  }
  return null;
}

const SCENES = {
  // a meadow at night: grass along the bottom, bright little flowers, golden pollen
  butterflies: {
    init(st) {
      initStars(st, 0.5);
      st.grass = makeGrass(st, 0.85, 4);
      st.flowers = [];
      const n = Math.round(st.cols / 7);
      for (let q = 0; q < n; q++) st.flowers.push({ i: rand(0, st.cols), h: 3 + ((Math.random() * 7) | 0), ph: rand(0, TAU), c: pick(PETALS) });
      st.pollen = [];
      for (let q = 0; q < Math.round(st.cols / 9); q++) st.pollen.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.3, 0.9), ph: rand(0, TAU) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      drawGrass(st, t, 0.6);
      const base = st.rows - 1;
      for (const f of st.flowers) {
        const tip = stalk(f.i, base, f.h, Math.sin(t * 0.9 + f.ph) * 0.3 * f.h, STEM, 0.55);
        const j = base - f.h;
        paint(tip, j, mix(f.c, WHITE, 0.45), 0.95);
        for (const [a, b] of [[-1, 0], [1, 0], [0, -1]]) paint(tip + a, j + b, f.c, 0.9);
      }
      for (const p of st.pollen) {
        p.y -= p.sp * dt;
        p.x += p.sp * 0.6 * dt;
        if (p.y < 0) p.y = st.rows;
        if (p.x > st.cols) p.x = 0;
        const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + p.ph);
        ink(p.x + Math.sin(t * 0.7 + p.ph) * 1.5, p.y, tw > 0.85 ? "*" : "·", POLLEN, 0.25 + 0.5 * tw);
      }
    },
  },

  // a pond under the moon: its golden reflection shimmering, rings on the water, lotus on the pads
  koi: {
    init(st) {
      st.pads = makePads(st, Math.max(3, Math.round((st.cols * st.rows) / 5600)), 4.5, 8, 0.6);
      st.mx = st.cols * rand(0.6, 0.8);
      st.rings = [];
    },
    under(st, t, dt) {
      for (let j = 1; j < st.rows; j++) {
        const s = j / st.rows;
        const w = 1 + 5 * s;
        for (let i = Math.floor(st.mx - w); i <= st.mx + w; i++) {
          const n = vnoise(i * 0.6 + t * 0.6, j * 0.5 - t * 0.3, 7);
          const edge = 1 - Math.abs(i + 0.5 - st.mx) / w;
          if (n * edge < 0.32) continue;
          ink(i, j, n > 0.7 ? "~" : "-", MOON_GOLD, Math.min(0.9, (n * edge - 0.32) * 2.2) * (0.5 + 0.5 * s));
        }
      }
      stepRings(st, t, dt, 0.5, 6, RIPPLE);
    },
    over(st, t) {
      drawPads(st, 0.92, t);
    },
  },

  // the deep: a faint blue glow from the surface far above, plankton twinkling in the dark
  jellyfish: {
    init(st) {
      st.specks = [];
      const n = Math.round((st.cols * st.rows) / 150);
      for (let q = 0; q < n; q++) st.specks.push({ x: rand(0, st.cols), y: rand(0, st.rows), sp: rand(0.2, 0.9), ph: rand(0, TAU), tw: rand(0.4, 1.6), c: pick(PLANKTON) });
    },
    under(st, t, dt) {
      const top = Math.min(10, st.rows * 0.2);
      for (let j = 0; j < top; j++) {
        const a = 0.22 * sq(1 - j / top);
        for (let i = 0; i < st.cols; i++) paint(i, j, SURFACE, a * (0.75 + 0.25 * vnoise(i * 0.12 + t * 0.2, j * 0.3, 21)));
      }
      for (const p of st.specks) {
        p.y -= p.sp * dt;
        if (p.y < -1) {
          p.y = st.rows + 1;
          p.x = rand(0, st.cols);
        }
        const glow = Math.pow(0.5 + 0.5 * Math.sin(t * p.tw + p.ph), 3);
        const x = p.x + Math.sin(t * 0.4 + p.ph) * 1.2;
        ink(x, p.y, glow > 0.7 ? "*" : "·", p.c, 0.12 + 0.75 * glow);
      }
    },
  },

  // a marsh: reeds and cattails standing in still water, their reflections below, fireflies
  dragonflies: {
    init(st) {
      initStars(st, 0.5);
      st.flies = makeFlies(st, 16);
      st.line = st.rows - Math.max(4, Math.round(st.rows * 0.1));
      st.reeds = [];
      const n = Math.round(st.cols / 3.5);
      for (let q = 0; q < n; q++) st.reeds.push({ i: rand(0, st.cols), h: 4 + ((Math.random() * 11) | 0), ph: rand(0, TAU), cat: Math.random() < 0.35 });
    },
    under(st, t) {
      drawStars(st, t);
      const base = st.line;
      for (let i = 0; i < st.cols; i++) {
        const n = vnoise(i * 0.15 + t * 0.3, 2, 5);
        ink(i, base + 1, n > 0.55 ? "~" : "-", WATER, 0.35 + 0.35 * n);
      }
      for (const r of st.reeds) {
        const lean = Math.sin(t * 0.6 + r.ph) * 0.18 * r.h;
        const tip = stalk(r.i, base, r.h, lean, REED, 0.75);
        // the reflection: upside down and dimmer, broken by the water
        for (let k = 0; k < Math.min(r.h, st.rows - base - 2); k++) if (hash2(r.i | 0, k, (t * 2) | 0) > 0.35) ink(r.i + lean * (k / r.h), base + 2 + k, "|", REED, 0.22);
        if (!r.cat) continue;
        paint(tip, base - r.h, CATTAIL, 0.95);
        paint(tip, base - r.h - 1, CATTAIL, 0.95);
        ink(tip, base - r.h - 2, "'", REED, 0.6);
      }
      drawFlies(st, t);
    },
  },

  // a lily pond in the rain: pads and lotus, raindrop rings, fireflies in the grass
  frogs: {
    init(st) {
      initStars(st, 0.4);
      st.pads = makePads(st, Math.max(4, Math.round((st.cols * st.rows) / 4200)), 5, 9, 0.45);
      st.grass = makeGrass(st, 0.6, 3);
      st.flies = makeFlies(st, 10);
      st.rings = [];
    },
    under(st, t, dt) {
      drawStars(st, t);
      stepRings(st, t, dt, 2.2, 3.5, RAIN);
      drawPads(st, 0.85, t);
      drawGrass(st, t, 0.55);
      drawFlies(st, t);
    },
  },

  // a red sun low over the mountains, bands of pink mist drifting across it
  cranes: {
    init(st) {
      initStars(st, 0.45);
      st.sx = st.cols * rand(0.62, 0.78);
      st.sy = st.rows * 0.64;
      st.sr = Math.max(5, Math.min(st.rows * 0.17, 16));
      st.ridge = ridgeLine(st.cols, st.rows - 1, Math.max(4, st.rows * 0.16), 0.03, 41);
      st.mist = [];
      for (let q = 0; q < 5; q++) st.mist.push({ y: st.sy + rand(-1.2, 1.2) * st.sr, x: rand(0, st.cols), w: rand(14, 34), sp: rand(0.3, 0.8) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      glowDisc(st.sx, st.sy, st.sr, SUN_TOP, SUN, 0.95, 2.4);
      for (const m of st.mist) {
        m.x += m.sp * dt;
        if (m.x - m.w > st.cols) m.x = -m.w;
        for (let i = Math.floor(m.x - m.w); i <= m.x + m.w; i++) {
          const e = 1 - Math.abs(i - m.x) / m.w;
          ink(i, m.y, e > 0.5 ? "=" : "-", MIST, 0.25 + 0.6 * e);
        }
      }
      fillRidge(st.ridge, MOUNT_SIL, 1);
    },
  },

  // a reef: shafts of light from the surface, kelp swaying, bright corals, bubbles rising
  shoal: {
    init(st) {
      st.rays = [];
      for (let q = 0; q < 4; q++) st.rays.push({ x: rand(0.1, 0.9) * st.cols, w: rand(5, 11), slope: rand(0.2, 0.45), ph: rand(0, TAU), a: rand(0.08, 0.13) });
      st.kelp = [];
      for (let q = 0; q < Math.round(st.cols / 9); q++) st.kelp.push({ i: rand(0, st.cols), h: 6 + ((Math.random() * 12) | 0), ph: rand(0, TAU) });
      st.coral = [];
      for (let q = 0; q < Math.round(st.cols / 14); q++) st.coral.push({ i: rand(0, st.cols), r: rand(1.5, 3.2), c: pick(CORALS), seed: (Math.random() * 1e6) | 0 });
      st.bubbles = [];
    },
    under(st, t, dt) {
      for (const r of st.rays) {
        const x0 = r.x + Math.sin(t * 0.08 + r.ph) * 5;
        const fade = Math.max(st.rows * 0.8, 1);
        for (let j = 0; j < fade; j++) {
          const fall = 1 - j / fade;
          const c = x0 + j * r.slope;
          for (let i = Math.floor(c - r.w); i <= Math.ceil(c + r.w); i++) {
            const off = Math.abs(i + 0.5 - c) / r.w;
            if (off < 1) paint(i, j, RAY, r.a * fall * (1 - off * off));
          }
        }
      }
      const base = st.rows - 1;
      for (const k of st.kelp) {
        for (let q = 0; q < k.h; q++) {
          const s = q / k.h;
          const x = k.i + Math.sin(t * 0.7 + k.ph + q * 0.35) * 1.6 * s;
          ink(x, base - q, q & 1 ? ")" : "(", KELP, 0.75 - 0.3 * s);
        }
      }
      for (const c of st.coral) {
        for (let j = Math.floor(base - c.r * 1.6); j <= base; j++)
          for (let i = Math.floor(c.i - c.r); i <= c.i + c.r; i++) {
            const d = Math.hypot((i + 0.5 - c.i) / c.r, (j + 0.5 - base) / (c.r * 1.6));
            if (d < 1 && hash2(i, j, c.seed) > d * 0.55) paint(i, j, c.c, 0.9);
          }
        if (Math.random() < dt * 0.4) st.bubbles.push({ x: c.i, y: base - c.r * 1.6, sp: rand(2, 4), ph: rand(0, TAU) });
      }
      for (let q = st.bubbles.length - 1; q >= 0; q--) {
        const b = st.bubbles[q];
        b.y -= b.sp * dt;
        if (b.y < -1) {
          st.bubbles.splice(q, 1);
          continue;
        }
        ink(b.x + Math.sin(t * 2 + b.ph) * 0.8, b.y, b.y < st.rows * 0.5 ? "o" : "°", BUBBLE, 0.7);
      }
    },
  },

  // a dark forest seen from above. Click a tree: the dragon sets it alight, and the fire spreads
  dragons: {
    init(st) {
      makeForest(st);
    },
    under(st, t, dt) {
      for (const tr of st.trees) drawCrown(st, tr, t, dt);
    },
  },

  // a full moon: craters, a soft halo, wisps of cloud passing, dark hills below
  bats: {
    init(st) {
      initStars(st, 0.75);
      st.mx = st.cols * rand(0.7, 0.82);
      st.my = st.rows * 0.28;
      st.mr = Math.max(4, Math.min(st.rows * 0.13, 11));
      st.hills = ridgeLine(st.cols, st.rows + 1, Math.max(3, st.rows * 0.1), 0.04, 51);
      st.clouds = [];
      for (let q = 0; q < 3; q++) st.clouds.push({ x: rand(0, st.cols), y: st.my + rand(-1.3, 1.6) * st.mr, w: rand(8, 18), sp: rand(0.4, 0.9) });
    },
    under(st, t, dt) {
      drawStars(st, t);
      const seed = 61;
      glowDisc(st.mx, st.my, st.mr, MOON, MOON, 0.95, 2.6, (i, j, d, c) => (vnoise(i * 0.35, j * 0.35, seed) > 0.62 ? MOON_SHADE : c));
      for (const c of st.clouds) {
        c.x += c.sp * dt;
        if (c.x - c.w > st.cols) c.x = -c.w;
        for (let i = Math.floor(c.x - c.w); i <= c.x + c.w; i++) {
          const e = 1 - Math.abs(i - c.x) / c.w;
          ink(i, c.y, e > 0.5 ? "~" : "-", NIGHT_CLOUD, 0.25 + 0.55 * e);
        }
      }
      fillRidge(st.hills, HILLS, 1);
    },
  },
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
