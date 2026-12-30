// Cuts the Canva drawing of Vel'Koz into a head and jointed tentacles, and
// repaints it in the character's in-game colours. Only needed when the drawing
// changes. Needs sharp: node tools/velkoz-rig.mjs <path to node_modules/sharp>
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const sharp = createRequire(import.meta.url)(process.argv[2] ?? "sharp");
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

const N = 800, { data: src } = await sharp(here("velkoz-source.webp")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const mix = (a, b, t) => a + (b - a) * t, sat = (v) => Math.max(0, Math.min(1, v)), step = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ramp = (stops) => { const c = stops.map(([t, h]) => [t, ...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))]); return (v) => { let i = 1; while (i < c.length - 1 && c[i][0] < v) i++; const a = c[i - 1], b = c[i], t = sat((v - a[0]) / (b[0] - a[0])); return [1, 2, 3].map((k) => mix(a[k], b[k], t)); }; };
const BONE = ramp([[0, "#121110"], [0.25, "#3b392f"], [0.5, "#78725a"], [0.75, "#b3a785"], [1, "#eadfc2"]]);
const LINING = ramp([[0, "#1c0713"], [0.4, "#7a2338"], [0.75, "#d9586a"], [1, "#ffb0a8"]]);
const NAVY = ramp([[0, "#050914"], [0.3, "#111a3c"], [0.55, "#1b3560"], [0.8, "#23787f"], [1, "#7fe3d0"]]);
const TIP = ramp([[0, "#17051f"], [0.35, "#5b1796"], [0.7, "#c02fe6"], [1, "#ff9dfb"]]);

// centre lines, root to tip
const ARMS = [
  { r: 42, joints: 9, pts: [[428, 215], [434, 165], [432, 110], [402, 62], [350, 40], [300, 37], [250, 55], [214, 90], [196, 130], [206, 166]] },
  { r: 48, joints: 10, pts: [[338, 335], [296, 288], [250, 240], [198, 232], [140, 248], [92, 296], [62, 350], [66, 405], [114, 444]] },
  { r: 56, joints: 13, pts: [[518, 455], [482, 530], [420, 585], [350, 605], [280, 582], [208, 545], [150, 575], [132, 640], [152, 702], [210, 745], [280, 740], [322, 684]] },
].map((a) => {
  const line = [];
  for (let i = 0; i < a.pts.length - 1; i++) for (let k = 0; k < 24; k++) {
    const [p, q, s, w] = [a.pts[Math.max(0, i - 1)], a.pts[i], a.pts[i + 1], a.pts[Math.min(a.pts.length - 1, i + 2)]], t = k / 24;
    line.push([0, 1].map((d) => 0.5 * (2 * q[d] + (s[d] - p[d]) * t + (2 * p[d] - 5 * q[d] + 4 * s[d] - w[d]) * t * t + (3 * q[d] - p[d] - 3 * s[d] + w[d]) * t ** 3)));
  }
  line.push(a.pts.at(-1));
  let len = 0; const s = line.map((p, i) => (len += i ? Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0));
  return { ...a, line, s, len };
});

// solid silhouette: close the holes the background removal left in dark areas
const blur = async (buf, r) => (await sharp(Buffer.from(buf), { raw: { width: N, height: N, channels: 1 } }).blur(r).extractChannel(0).raw().toBuffer());
const solid = new Uint8Array(N * N).map((_, i) => (src[i * 4 + 3] > 150 ? 255 : 0));
const fat = await blur(solid, 9), grown = new Uint8Array(N * N).map((_, i) => (fat[i] > 50 ? 255 : 0));
const out = new Uint8Array(N * N), stack = [0]; out[0] = 1; // flood from the corner
while (stack.length) { const i = stack.pop(), x = i % N; for (const j of [x && i - 1, x < N - 1 && i + 1, i - N, i + N]) if (j > 0 && j < N * N && !out[j] && !grown[j]) { out[j] = 1; stack.push(j); } }
const shrunk = await blur(new Uint8Array(N * N).map((_, i) => (out[i] ? 0 : 255)), 9);
const cover = await blur(new Uint8Array(N * N).map((_, i) => (shrunk[i] > 205 || solid[i] ? 255 : 0)), 0.9);

const layer = () => Buffer.alloc(N * N * 4), head = layer(), parts = ARMS.map((a) => Array.from({ length: a.joints }, layer));
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const i = y * N + x, alpha = Math.max(cover[i], src[i * 4 + 3] > 90 ? src[i * 4 + 3] * 0.6 : 0);
  if (alpha < 4) continue;
  const a0 = src[i * 4 + 3] / 255, [r, g, b] = [0, 1, 2].map((k) => src[i * 4 + k] * a0), light = Math.max(r, g, b) / 255;
  let arm = -1, s = 0, best = 1e9;
  ARMS.forEach((a, n) => a.line.forEach((p, k) => { const d = Math.hypot(p[0] - x, p[1] - y), lim = a.r * mix(1, 0.6, step(0.55, 1, a.s[k] / a.len)); if (d < lim && d < best && k) { best = d; arm = n; s = a.s[k]; } }));
  if (arm === 0 && (x - 455) * 95 + (y - 140) * 62 > 0) arm = -1; // the crest lies in front of the top tentacle
  let c;
  const ex = (x - 433) / 76, ey = (y - 314) / 82, eye = Math.hypot(ex, ey), red = step(0.26, 0.5, (r - g) / 255) * step(0.3, 0.6, light);
  const bone = BONE(sat(light ** 0.66 * 1.02)), lining = LINING(light), shell = bone.map((v, k) => mix(v, lining[k], red));
  if (arm >= 0) {
    const u = s / ARMS[arm].len, v = light ** 0.8, n = NAVY(v), t = TIP(sat(v * 1.25)), m = step(0.5, 0.88, u), root = arm === 2 ? step(0, 26, s) : 1;
    c = n.map((q, k) => mix(shell[k], mix(q, t[k], m), root));
  } else c = shell;
  if (eye < 1.04 && x > 356) { // violet eye: magenta at the slit, blue towards the lower edge
    const cool = sat(0.25 + ey * 0.45 + Math.abs(ex) * 0.35), w = 1 - step(0.94, 1.04, eye);
    const e = [mix(r, r * 0.45 + g * 0.2, cool), g * 0.9 + b * 0.08 * cool, Math.min(255, mix(b, b * 1.25 + 10 * light, cool))];
    c = c.map((v, k) => mix(v, e[k], w));
  }
  const put = (buf, k) => { buf.set([c[0], c[1], c[2], alpha * k].map((v) => Math.max(0, Math.min(255, Math.round(v)))), i * 4); };
  if (arm < 0) { put(head, 1); continue; }
  const START = 30, a = ARMS[arm], L = (a.len - START) / a.joints;
  if (s < START + 18) put(head, 1);
  for (let k = 0; k < a.joints; k++) { const from = START + k * L; if (s >= from - 6 && (s < from + L + 18 || k === a.joints - 1)) put(parts[arm][k], step(from - 6, from, s)); }
}

const cut = async (buf) => {
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  for (let i = 0; i < N * N; i++) if (buf[i * 4 + 3]) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
  const webp = await sharp(buf, { raw: { width: N, height: N, channels: 4 } }).extract(box).webp({ quality: 84, effort: 6 }).toBuffer();
  return { x: x0, y: y0, w: box.width, h: box.height, src: webp.toString("base64") };
};
const rig = { head: await cut(head), arms: [] };
for (const [n, a] of ARMS.entries()) rig.arms.push(await Promise.all(parts[n].map(async (buf, k) => {
  const from = 30 + (k * (a.len - 30)) / a.joints, p = a.line[a.s.findIndex((s) => s >= from)];
  return { ...(await cut(buf)), at: p.map(Math.round) };
})));
writeFileSync(here("../assets/art/velkoz/rig.json"), JSON.stringify(rig));
