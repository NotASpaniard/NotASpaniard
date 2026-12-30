// The pixel city of the velkoz banner: one tower per week, taller in busier
// weeks. Each tower has seven blocks of windows, Sunday on top, and more of
// them are lit the more happened that day. The busiest days blow up now and then.
import { Pixels, rng } from "./pixel.mjs";
import { png } from "./velkoz-pixel.mjs";

const PX = 1.5, TOP = 60, GROUND = 318, STRONG = 7; // banner units per pixel, top and ground line, contributions that make a day "strong"
const f1 = (n) => +n.toFixed(1);
const WALLS = [["#1d1140", "#281853", "#140b2e"], ["#241348", "#311b5e", "#190d34"], ["#1a1545", "#252059", "#110e30"]]; // face, lit side, shaded side
const RIM = "#8b3fb8", ROOF = "#4a2a80", UNLIT = "#352063", LIT = ["#a24fe6", "#ff7fe9", "#ffe9fd"];

export function city(weeks, width) {
  const cols = Math.ceil(width / PX), rows = Math.ceil((GROUND + 24 - TOP) / PX), p = new Pixels(cols, rows), r = rng(31);
  const totals = weeks.map((w) => w.reduce((s, d) => s + d.count, 0)), max = Math.max(...totals, 1);
  const base = Math.round((GROUND - TOP) / PX);

  // a dim skyline further away, only for depth
  for (let x = 6; x < cols - 4;) {
    const w = 7 + Math.floor(r() * 9), h = 20 + Math.floor(r() * 34);
    p.rect(x, base - h, w, h + 16, "#150c2f");
    p.rect(x, base - h, w, 1, "#24154a");
    for (let k = 0; k < 5; k++) p.set(x + 1 + Math.floor(r() * (w - 2)), base - h + 3 + Math.floor(r() * (h - 8)), "#2c1a55");
    x += w + Math.floor(r() * 4);
  }

  const gap = (width - 18) / PX / Math.max(weeks.length, 1), w = Math.max(3, Math.min(13, Math.floor(gap) - (gap % 1 < 0.3 ? 1 : 0))), strong = [], towers = [];
  weeks.forEach((week, i) => {
    const n = totals[i], x = Math.round(6 + gap * i), h = n ? Math.round(32 + 116 * Math.sqrt(n / max)) : 9 + Math.floor(r() * 5), y = base - h;
    const [face, light, shade] = WALLS[Math.floor(r() * WALLS.length)], mid = x + (w >> 1), kind = n ? Math.floor(r() * 5) : 0;
    p.rect(x, y, w, h + 16, face).rect(x, y, 1, h + 16, shade);
    p.rect(x + w - 2, y, 1, h + 16, light).rect(x + w - 1, y, 1, h + 16, RIM); // the portal on the right lights this side
    p.rect(x, y, w, 1, ROOF);
    let peak = y;
    if (kind === 1) { p.rect(mid, y - 7, 1, 7, ROOF).set(mid, y - 8, "#ff4fe0"); peak -= 8; } // mast with a beacon
    if (kind === 2) { p.rect(x + 1, y - 2, w - 2, 2, face).rect(x + 1, y - 2, w - 2, 1, ROOF).rect(x + 2, y - 4, w - 4, 2, light); peak -= 4; } // stepped crown
    if (kind === 3) { for (let k = 0; k < w; k++) p.rect(x + k, y - Math.floor(k * 0.6), 1, Math.floor(k * 0.6) + 1, k === w - 1 ? RIM : light); peak -= Math.floor(w * 0.6); } // slanted roof
    if (kind === 4) { p.rect(x + 1, y - 3, 3, 2, light).set(x + 1, y - 1, shade); p.set(x + 3, y - 1, shade); peak -= 3; } // water tank
    towers.push({ n, x: (x + w / 2) * PX, y: TOP + peak * PX });

    const floors = (h - 13) / 7;
    if (n) for (let day = 0; day < 7; day++) {
      const count = week.find((d) => d.weekday === day)?.count ?? 0, level = count >= STRONG ? 2 : count >= 3 ? 1 : 0;
      const y0 = y + 3 + Math.round(day * floors), y1 = y + 3 + Math.round((day + 1) * floors);
      const cells = [];
      for (let b = y0; b < Math.max(y1 - 1, y0 + 1); b += 2) for (let a = x + 1; a < x + w - 1; a += 2) cells.push([a, b]);
      const want = count ? Math.max(1, Math.ceil(cells.length * [0.35, 0.65, 0.95][level])) : 0;
      cells.map((c) => [r(), c]).sort((a, b) => a[0] - b[0]).forEach(([, [a, b]], k) => p.set(a, b, k < want ? LIT[level] : UNLIT));
      if (level === 2) strong.push({ count, x: (x + w / 2) * PX, y: TOP + ((y0 + y1) / 2) * PX });
    }
  });
  const image = `<image y="${TOP}" width="${f1(cols * PX)}" height="${rows * PX}" preserveAspectRatio="none" style="image-rendering:pixelated" href="${png(cols, rows, p.grid)}"/>`;
  return { image, strong, towers };
}

// ---- explosions ----------------------------------------------------------
const B = 32, SHOTS = 14; // sprite size and frames; the first frame is empty
export const BOOM = (() => {
  const strip = [], r = rng(8), HOT = ["#ffffff", "#ffe3a8", "#ffa6f3", "#ff4fe0", "#b02be0", "#5a1c8c", "#2c1250"];
  const bits = Array.from({ length: 30 }, () => { const a = r() * Math.PI * 2, v = 0.35 + r() * 0.95; return { x: Math.cos(a) * v, y: Math.sin(a) * v - 0.35, big: r() < 0.4, life: 0.55 + r() * 0.45 }; });
  const puffs = Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * Math.PI * 2 + r(), d = 2 + r() * 5; return { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.8, s: 2.6 + r() * 2.4, late: r() * 0.15 }; });
  for (let f = 0; f < SHOTS; f++) {
    const p = new Pixels(B, B), t = (f - 1) / (SHOTS - 2), c = B / 2;
    if (f) {
      for (const q of puffs) { // fireballs swell, cool and break up from the middle
        const u = t - q.late;
        if (u < 0 || u > 0.78) continue;
        const grow = 1 - (1 - Math.min(1, u * 3.4)) ** 2, rad = q.s * grow * (u > 0.45 ? 1 - (u - 0.45) * 1.2 : 1), hole = u > 0.4 ? (u - 0.4) * 2.9 * rad : 0;
        const X = c + q.x * (0.5 + grow), Y = c + q.y * (0.5 + grow) - u * 5;
        for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
          const d = Math.hypot(x, y);
          if (d <= rad && d >= hole) p.set(X + x, Y + y, HOT[Math.max(0, Math.min(6, Math.floor(u * 7.5 + (d / rad) * 1.8 + (y > 0 ? 0.5 : -0.3))))]);
        }
      }
      if (f === 1) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (Math.abs(x) + Math.abs(y) < 6) p.set(c + x, c + y, "#ffffff");
      if (f === 2) for (let k = 3; k < 13; k++) for (const [x, y] of [[k, 0], [-k, 0], [0, k], [0, -k]]) p.set(c + x, c + y, k < 9 ? "#ffffff" : "#ffa6f3"); // flash
      for (const q of bits) { // square chunks fly out and fall
        if (t > q.life) continue;
        const go = 13.5 * (1 - (1 - t) ** 2.2), X = c + q.x * go, Y = c + q.y * go + 11 * t * t, heat = HOT[Math.min(5, Math.floor((t / q.life) * 5))];
        p.set(X, Y, heat); if (q.big && t < q.life * 0.7) { p.set(X + 1, Y, heat); p.set(X, Y + 1, heat); p.set(X + 1, Y + 1, HOT[4]); }
      }
    }
    strip.push(...p.grid);
  }
  return {
    defs: `<image id="boom" width="${B}" height="${B * SHOTS}" style="image-rendering:pixelated" href="${png(B, B * SHOTS, strip)}"/>`,
    css: `.boom{animation:boom 9s linear infinite}@keyframes boom{0%{transform:translateY(0);animation-timing-function:steps(${SHOTS})}13%,100%{transform:translateY(-${B * SHOTS}px)}}`,
  };
})();
export const boom = (x, y, scale, delay, secs = 9) => `<svg x="${f1(x - (B * scale) / 2)}" y="${f1(y - (B * scale) / 2)}" width="${f1(B * scale)}" height="${f1(B * scale)}" viewBox="0 0 ${B} ${B}"><use class="boom" style="animation-duration:${secs}s;animation-delay:${f1(delay)}s" href="#boom"/></svg>`;
