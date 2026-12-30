// Pixel animation for the velkoz theme: Vel'Koz swims sideways through
// a field of stars, tentacles rippling out behind. Every frame is
// drawn here in code, packed into one indexed PNG strip, and stepped through
// with CSS inside the SVG.
import { deflateSync } from "node:zlib";
import { Pixels, plain, rng } from "./pixel.mjs";

export const W = 120, H = 160;
const FRAMES = 72, SECONDS = 6, TAU = Math.PI * 2;
const LINE = "#07030f";
const SHELL = ["#1d1b1a", "#39372d", "#5b5742", "#837b5b", "#afa47b", "#ddd1a6"]; // bone-coloured chitin
const GLOW = ["#4a1049", "#87217c", "#c93fb6", "#ff8df0"]; // chitin lit by the eye
const CORAL = ["#4a1529", "#8a2b43", "#c44d5f", "#ee8580"];
const TEAL = ["#0a1024", "#121b3a", "#1a3052", "#20586a", "#2f8a8c"];
const INDIGO = ["#150e33", "#24174f", "#3a2278", "#5733a8", "#8050d6"];
const SCYTHE = ["#6a1aa0", "#9a28cc", "#cf3cf0", "#f277ff", "#ffd0ff"];
const SEAM = ["#8c1a8a", "#d433c4", "#ff6fe6", "#ffc4f8"];

const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function png(w, h, colors) { // colors: "#rrggbb" or null per pixel, at most 255 different ones
  const pal = [null, ...new Set(colors.filter(Boolean))], index = new Map(pal.map((c, i) => [c, i]));
  if (pal.length > 256) throw new Error("Too many colours for an indexed image");
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = index.get(colors[y * w + x] ?? null);
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), o = Buffer.alloc(b.length + 8); o.writeUInt32BE(data.length, 0); b.copy(o, 4); o.writeUInt32BE(crc(b), b.length + 4); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 3;
  const plte = Buffer.concat(pal.map((c) => Buffer.from((c ?? "#000000").slice(1), "hex")));
  return `data:image/png;base64,${Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("PLTE", plte), chunk("tRNS", Buffer.from([0])), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]).toString("base64")}`;
}

const pick = (ramp, v) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---- the creature -------------------------------------------------------
// Local coordinates: the big eye is at 0,0, x to the right, y down.
const mirror = (pts) => pts.map(([x, y]) => [-x, y]);
const FLAP = [[-6, -14], [-15, -17], [-24, -15], [-31, -9], [-34, -1], [-32, 7], [-26, 12], [-18, 14], [-11, 12], [-9, 0]];
const LINING = [[-13, -8], [-20, -11], [-26, -8], [-29, -1], [-26, 6], [-15, 8]];
const JAW = [[-13.5, 3], [-9.5, 9], [-7.5, 14], [-10, 20], [-14.5, 36], [-18.5, 23], [-26, 32], [-26.5, 18], [-35, 20], [-33, 11], [-29, 6], [-20, 6]];
const CHIN = [[0, 9], [3.5, 13], [8, 13.5], [9, 19], [5, 24], [0, 36], [-5, 24], [-9, 19], [-8, 13.5], [-3.5, 13]];
const BROW = [[0, -6.5], [-3, -11], [-8, -12], [-13, -9], [-17, -2.5], [-18.5, -10], [-13, -17], [-5, -20.5], [5, -20.5], [13, -17], [18.5, -10], [17, -2.5], [13, -9], [8, -12], [3, -11]];
const POD = [[-9, -13], [-10, -20], [-16, -24], [-25, -23.5], [-40, -17], [-30, -14.5], [-24, -9], [-17, -8]];
const CREST = [[-10, -17], [-8, -24], [-3, -27.5], [3, -27.5], [8, -24], [10, -17], [0, -15]];
const inside = (pts, x, y) => {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = pts[i], [c, d] = pts[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
};
// one armour plate: lit from the upper left, pink where the eye shines on it
const plate = (pts, tone, ridge) => (x, y) => {
  if (!inside(pts, x, y)) return null;
  const far = Math.hypot(x, y), lit = !inside(pts, x - 1, y - 1.3), dark = !inside(pts, x + 1, y + 1.3), toEye = !inside(pts, x - (x / far) * 1.3, y - (y / far) * 1.3);
  if (toEye && far < 21) return GLOW[far < 11 ? 3 : far < 16 ? 2 : 1];
  if (dark) return SHELL[0];
  const groove = ridge && ((ridge(x, y) % 5) + 5) % 5 < 1;
  return pick(SHELL, tone - y / 110 - x / 210 + (lit ? 0.3 : 0) - (groove ? 0.2 : 0));
};
const lining = (pts) => (x, y) => inside(pts, x, y) ? pick(CORAL, 0.8 - (Math.hypot(x, y) - 12) / 17 - ((((y + Math.abs(x) * 0.3) % 4) + 4) % 4 < 1 ? 0.25 : 0)) : null;
const smallEye = (ex, ey, r, open) => (x, y) => {
  const a = x - ex, b = y - ey, e = Math.hypot(a, b * 1.15);
  if (e > r + 1) return null;
  if (e > r) return LINE;
  if (Math.abs(b) > r * open) return SHELL[1];
  return Math.abs(a) < 0.6 && Math.abs(b) < r - 1 ? "#ffffff" : e < r - 1.2 ? SEAM[3] : SEAM[2];
};
const bigEye = (open, beat) => (x, y) => {
  const e = Math.hypot(x / 15, (y - 1) / 15);
  if (e > 1) return null;
  if (e > 0.88) return "#3a0636";
  const angle = Math.atan2(y, x), r = Math.hypot(x, y);
  if (r > 11.2) return Math.sin(angle * 14) > 0.2 ? "#8a1272" : "#5c0a50";
  if (open < 0.2) return Math.abs(y) < 0.9 ? "#ff8df0" : SHELL[Math.abs(y) > 8 ? 2 : 1];
  if (Math.abs(y) > 11.2 * open) return SHELL[Math.abs(y) > 8 ? 2 : 1];
  const slit = Math.abs(x) / 1.7 + Math.abs(y) / 7;
  if (slit < 1) return "#6d0f66";
  const halo = Math.hypot(x / 4.4, y / 8.6) / beat;
  if (halo < 0.82) return "#ffffff";
  if (halo < 1.05) return "#ffd6fb";
  const v = Math.sin(angle * 11 + r * 0.5) * 0.7 + r;
  if (y > 2.5 + Math.abs(x) * 0.25) return v < 7.6 ? "#c79bff" : v < 9.6 ? "#8a62f5" : "#5a3fd0"; // the lower half cools to blue
  return v < 7.2 ? "#ff8df0" : v < 9.4 ? "#f04fdc" : "#c22bb8";
};

// Vel'Koz swims to the left: head first, neck and tentacles streaming out behind.
const SIZE = 0.76, PX = 1 / SIZE; // head scale, and one screen pixel in head units
// The whole body is one travelling wave, ~, that starts at the head and runs to the tips.
const WAVES = 3, LENGTH = 74; // waves per loop, and pixels from crest to crest
const swell = (s, t) => (6.5 + s * 0.04) * Math.sin(TAU * (s / LENGTH - t * WAVES));
const LEAN = (t) => Math.round(Math.cos(TAU * t * WAVES) * 6) / 6 * 0.3; // the head noses along the wave, in a few fixed tilts so the pixels don't boil

function frame(i) {
  const t = i / FRAMES, p = new Pixels(W, H), hx = Math.round(29 + 2 * Math.sin(TAU * t)), hy = Math.round(76 + swell(0, t)), lean = LEAN(t), cos = Math.cos(lean), sin = Math.sin(lean);
  const wake = (s) => 76 + swell(s, t); // height of the body s pixels behind the head
  const outline = () => {
    const g = p.grid.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!g[y * W + x]) {
      const on = (a, b) => a >= 0 && b >= 0 && a < W && b < H && g[b * W + a] && g[b * W + a] !== LINE;
      if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) p.set(x, y, LINE);
    }
  };

  // the three tentacles carry the same wave on, fanned out and a touch out of step
  const ROOT = 27, LEN = 57;
  const tentacle = (side, phase, fat) => {
    const at = (u) => {
      const s = ROOT + u * LEN, fan = side * (3 + 21 * Math.sin(Math.min(1, u * 1.25) * Math.PI / 2));
      return [hx + s, wake(s - phase * 5 * u) + fan];
    };
    const N = 150;
    for (let k = N; k >= 0; k--) {
      const u = k / N, [bx, by] = at(u), rad = fat * (1 - u) ** 0.6 + 0.5, R = Math.ceil(rad);
      for (let j = -R; j <= R; j++) for (let q = -R; q <= R; q++) {
        const X = Math.round(bx) + q, Y = Math.round(by) + j, dx = X - bx, dy = Y - by;
        if (dx * dx + dy * dy > rad * rad) continue;
        const lit = 0.52 - (dx * 0.2 + dy) / (rad * 2.2), ring = (u * LEN) % 6 < 0.9 && u < 0.66 && Math.abs(dy) < rad * 0.8;
        const m = u + ((X + Y) & 1 ? 0.03 : -0.03); // checkered steps between the colours
        p.set(X, Y, m > 0.66 ? pick(SCYTHE, lit * 0.55 + (m - 0.66) * 1.7) : pick(m > 0.42 ? INDIGO : TEAL, lit - (ring ? 0.22 : 0)));
      }
    }
    outline();
  };
  tentacle(-1, 0.9, 5); tentacle(1, -0.9, 5); tentacle(0, 0, 5.4);

  // armoured neck: overlapping plates, their spines swept back
  for (let s = 34; s >= 8; s -= 4) {
    const y = wake(s), w = 14 - s * 0.24;
    for (let xx = -4; xx <= 6; xx++) for (let yy = -20; yy <= 20; yy++) {
      const ay = Math.abs(yy), edge = xx < 2 ? w + (xx + 4) * 0.5 : w + 3 - (xx - 6) * -0.2 - (xx < 5 ? 0 : 1);
      if (ay > edge || (xx > 2 && ay < w - 1)) continue;
      p.set(hx + s + xx, y + yy, ay > edge - 1.2 ? (yy < 0 ? SHELL[4] : SHELL[0]) : xx === 2 ? GLOW[0] : pick(SHELL, 0.42 - yy / 38 - xx / 40));
    }
  }
  outline();

  const blink = [40, 41, 42, 43].includes(i) ? [0.5, 0.08, 0.08, 0.55][i - 40] : 1, wink = [8, 9, 10].includes(i) ? 0.2 : 1, beat = 1 + 0.12 * Math.sin(TAU * t * 4);
  const rib = (x, y) => Math.abs(x) * 0.8 - y * 0.55, down = (x, y) => Math.abs(x) * 0.5 + y;
  const layers = [
    plate(CREST, 0.42, null), smallEye(0, -22.8, 3.3, wink),
    plate(FLAP, 0.44, rib), plate(mirror(FLAP), 0.44, rib), lining(LINING), lining(mirror(LINING)),
    plate(POD, 0.5, rib), plate(mirror(POD), 0.5, rib), smallEye(-18.5, -17, 3.6, blink), smallEye(18.5, -17, 3.6, blink),
    bigEye(blink, beat),
    plate(JAW, 0.46, down), plate(mirror(JAW), 0.46, down), plate(CHIN, 0.54, down), plate(BROW, 0.5, rib),
  ];
  const q = new Pixels(W, H);
  for (let y = hy - 34; y <= hy + 34; y++) for (let x = hx - 36; x <= hx + 44; x++) {
    const dx = (x - hx) * PX, dy = (y - hy) * PX, v = -dx * sin + dy * cos;
    let u = dx * cos + dy * sin;
    u -= Math.max(0, v - 8) * 0.55 + Math.max(0, -v - 12) * 0.35; // jaw and horns are swept back by the speed
    u *= u < 0 ? 1.3 : 0.92; // turned towards where it swims: the near side is foreshortened
    let c = null;
    for (const layer of layers) c = layer(u + 0.01, v + 0.01) ?? c;
    if (c) q.set(x, y, c);
  }
  // a dark line parts the head from the neck behind it
  q.grid.forEach((c, k) => { if (c) for (const o of [1, -1, W, -W]) if (!q.grid[k + o]) p.set((k + o) % W, Math.floor((k + o) / W), LINE); });
  q.grid.forEach((c, k) => { if (c) p.set(k % W, Math.floor(k / W), c); });
  // sparks left behind in its wake
  const r = rng(77);
  for (let k = 0; k < 16; k++) {
    const age = (t * 2 + r()) % 1, y = hy + (r() - 0.5) * 74, x = hx + 14 + age * 74;
    if (age < 0.85 && !p.get(Math.round(x), Math.round(y))) p.set(Math.round(x), Math.round(y), SEAM[age < 0.3 ? 2 : age < 0.6 ? 1 : 0]);
  }
  return p.grid;
}

function backdrop() {
  const ramp = ["#05030d", "#0a0518", "#120824", "#1d0c36", "#2d104a", "#43155c"], BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const r = rng(19), grid = Array.from({ length: 40 * 40 }, r), g = (x, y) => grid[(((y % 40) + 40) % 40) * 40 + (((x % 40) + 40) % 40)];
  const smooth = (x, y) => { const a = Math.floor(x), b = Math.floor(y), s = (v) => v * v * (3 - 2 * v), fx = s(x - a), fy = s(y - b); return (g(a, b) * (1 - fx) + g(a + 1, b) * fx) * (1 - fy) + (g(a, b + 1) * (1 - fx) + g(a + 1, b + 1) * fx) * fy; };
  const fbm = (x, y) => smooth(x, y) * 0.55 + smooth(x * 2.1 + 9, y * 2.1) * 0.3 + smooth(x * 4.3, y * 4.3 + 5) * 0.15;
  const p = new Pixels(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const band = Math.exp(-(((x - 78 + (y - 80) * 0.62) / 34) ** 2)), v = band * (fbm(x / 21, y / 21) * 1.9 - 0.32) + 0.1 * fbm(x / 30 + 7, y / 30);
    p.set(x, y, ramp[Math.max(0, Math.min(5, Math.floor(v * 5 + BAYER[(y % 4) * 4 + (x % 4)] / 16)))]);
  }
  return p.grid;
}

// a dead ringed planet, half in shadow
function planet() {
  const p = new Pixels(W, H), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const px = 97, py = 27, R = 11;
  const ringAt = (x, y) => { const a = x - px, b = y - py, m = a * 0.94 - b * 0.34, q = a * 0.34 + b * 0.94, e = Math.hypot(m / 19, q / 4.6); return e < 1 && e > 0.74 ? (e > 0.93 || e < 0.8 ? "#4d2570" : "#7c3f9e") : null; };
  for (let y = py - 14; y <= py + 14; y++) for (let x = px - 21; x <= px + 21; x++) {
    const a = x - px, b = y - py, ball = Math.hypot(a, b) < R, ring = ringAt(x, y), front = a * 0.34 + b * 0.94 > 0;
    if (ball) { const l = 0.62 - (a * 0.7 + b * 0.6) / 19 + (Math.sin(b * 1.1 + a * 0.35) > 0.55 ? -0.12 : 0) + (BAYER[(((y % 4) + 4) % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.12; p.set(x, y, pick(["#10071f", "#1f0f38", "#351a56", "#552b7c", "#7d479f"], l)); }
    if (ring && (front || !ball)) p.set(x, y, ring);
  }
  return p.grid;
}

// Vietnamese marks for the pixel font, drawn around the plain letters
const MARKS = { "\u0300": ["#.", ".#"], "\u0301": [".#", "#."], "\u0309": ["##", ".#"], "\u0303": [".#.#", "#.#."], "\u0302": [".##.", "#..#"], "\u0306": ["#..#", ".##."] };
function name(text) {
  const words = text.trim().split(/\s+/), rows = [""], letters = (s) => [...s.normalize("NFC")];
  const wide = (s) => letters(s).reduce((w, ch) => w + cell(ch).w + 1, -1);
  const cell = (ch) => {
    const marks = [...ch.normalize("NFD")].slice(1), base = plain(ch), g = new Pixels(8, 9).text(base, 0, 0, "x");
    let w = base === " " ? 3 : 0;
    g.grid.forEach((c, i) => { if (c) w = Math.max(w, (i % 8) + 1); });
    return { base, marks, w: w + (marks.includes("\u031b") ? 1 : 0), stroke: /[đĐ]/.test(ch) };
  };
  for (const w of words) { const l = rows.at(-1), next = l ? `${l} ${w}` : w; if (wide(next) <= W - 8 || !l) rows[rows.length - 1] = next; else rows.push(w); }
  const lines = rows.slice(0, 2), p = new Pixels(W, H);
  lines.forEach((line, n) => {
    let x = Math.round((W - wide(line)) / 2);
    const y = H - 14 - (lines.length - 1 - n) * 15;
    for (const ch of letters(line)) {
      const { base, marks, w, stroke } = cell(ch), tall = "bdfhkltij".includes(base);
      p.text(base, x, y, "#ffe3fc");
      if (stroke) p.rect(x + 2, y + 1, 3, 1, "#ffe3fc").set(x + 1, y + 1, null);
      if (marks.includes("\u031b")) p.set(x + w - 1, y + 1, "#ffe3fc");
      if (marks.includes("\u0323")) p.set(x + 1, y + 8, "#ff6fe6");
      let up = y - (tall ? 3 : 1);
      for (const m of marks) if (MARKS[m]) {
        const art = MARKS[m], mx = x + Math.max(0, Math.floor((4 - art[0].length) / 2));
        art.forEach((row, j) => [...row].forEach((q, k) => { if (q === "#") p.set(mx + k, up + j, "#ff6fe6"); }));
        up -= 3;
      }
      x += w + 1;
    }
  });
  const g = p.grid.slice(); // drop shadow
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W; x++) if (g[y * W + x] && !g[(y + 1) * W + x]) p.set(x, y + 1, "#7a1a86");
  return { svg: p.svg(), lines: lines.length };
}

export function pixelScene(label, title) {
  const caption = name(label);
  const r = rng(43), strip = Array.from({ length: FRAMES }, (_, i) => frame(i)).flat();
  // three star layers drift past at different speeds; each repeats after W pixels
  const stars = [[70, "#5b4a86", 30, 1], [38, "#a995d8", 15, 1], [13, "#ffffff", 8, 2]].map(([n, color, secs, size]) => {
    let d = "", cross = "";
    for (let i = 0; i < n; i++) {
      const x = 1 + Math.floor(r() * (W - 2)), y = Math.floor(r() * H);
      for (const o of [0, -W]) { d += `M${x + o} ${y}h1v1h-1z`; if (size > 1 && i % 2) cross += `M${x + o - 1} ${y}h1v1h-1zM${x + o + 1} ${y}h1v1h-1zM${x + o} ${y - 1}h1v1h-1zM${x + o} ${y + 1}h1v1h-1z`; }
    }
    return `<g class="stars" style="animation-duration:${secs}s;animation-timing-function:steps(${W})"><path fill="${color}" d="${d}"/>${cross ? `<path class="twinkle" fill="#c98bff" d="${cross}"/>` : ""}</g>`;
  }).join("");
  const img = (src, h = H, extra = "") => `<image width="${W}" height="${h}" style="image-rendering:pixelated" ${extra}href="${src}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 4}" height="${H * 4}" role="img">
<title>${title}</title>
<style>
.stars{animation:drift 30s linear infinite}@keyframes drift{to{transform:translateX(${W}px)}}
.twinkle{animation:twinkle 1.8s step-end infinite}@keyframes twinkle{0%{opacity:1}50%{opacity:0}}
.swim{animation:swim ${SECONDS}s steps(${FRAMES}) infinite}@keyframes swim{to{transform:translateY(-${H * FRAMES}px)}}
.comet{animation:comet 11s steps(150) infinite}@keyframes comet{0%,70%{transform:translate(0,0);opacity:1}82%,100%{transform:translate(-170px,110px);opacity:1}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<clipPath id="c"><rect width="${W}" height="${H}" rx="3"/></clipPath>
<g clip-path="url(#c)" shape-rendering="crispEdges">${img(png(W, H, backdrop()))}${stars}${img(png(W, H, planet()))}<g class="comet"><path fill="#fff" d="M126 12h2v1h-2z"/><path fill="#d79bff" d="M128 11h2v1h-2zM130 10h2v1h-2z"/><path fill="#6b3f9c" d="M132 9h3v1h-3zM135 8h3v1h-3z"/></g>${img(png(W, H * FRAMES, strip), H * FRAMES, 'class="swim" ')}<rect y="${H - 14 - (caption.lines - 1) * 15 - 8}" width="${W}" height="60" fill="#07030f" opacity=".72"/>${caption.svg}</g></svg>\n`;
}
