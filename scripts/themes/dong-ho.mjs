// Woodblock-print theme: a lotus pond after Vietnamese Dong Ho prints.
// One lotus per week. The stem is taller in busier weeks, and each of the
// seven petals is a day, coloured in when something happened.
import { fileURLToPath } from "node:url";
import { loadFont } from "../font.mjs";
import { esc, place, rng } from "../pixel.mjs";
import { streaks } from "../skyline.mjs";

const P = { paper: "#f5e5c3", deep: "#e9d2a2", ink: "#2a1f1a", red: "#c7361e", pink: "#eb9a80", green: "#3e7a54", moss: "#8fae6b", teal: "#235a5c", wave: "#5d9290", yellow: "#eba823" };
const font = loadFont(fileURLToPath(new URL("../../assets/fonts/Phudu-SemiBold.ttf", import.meta.url)));
const f1 = (n) => +n.toFixed(1);
const words = (s, x, y, size, fill, anchor) => `<path fill="${fill}" d="${font.outline(s, x, y, size, anchor)}"/>`;
// Colour block printed slightly off its ink outline, as on a hand-pulled print.
const print = (d, fill, w = 1.6, off = 1.5) => `<path fill="${fill}" transform="translate(${off} ${off})" d="${d}"/><path fill="none" stroke="${P.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`;
const wrap = (w, h, title, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>${esc(title)}</title>
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
${body}</svg>\n`;

// Mineral flecks in the paper
function flecks(w, h, seed, n) {
  const r = rng(seed);
  let d = "";
  for (let i = 0; i < n; i++) d += `M${f1(r() * w)} ${f1(r() * h)}l${f1(r() * 5 - 2.5)} ${f1(r() * 3 - 1.5)}`;
  return `<path stroke="#fffaf0" stroke-width="1.2" stroke-linecap="round" d="${d}"/>`;
}

// A carp whose spine follows an arc. radius 0 means it swims straight, facing right.
function carp(len, fat, radius) {
  // t runs 0 (nose) to 1 (tail root), s is the sideways offset
  const at = (t, s) => {
    if (!radius) return [(0.5 - t) * len, s];
    const a = ((0.5 - t) * len) / radius;
    return [Math.sin(a) * (radius + s), -Math.cos(a) * (radius + s)];
  };
  const pt = (t, s) => at(t, s).map(f1).join(" ");
  const half = (t) => fat * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.86) ** 0.62) + fat * 0.1;
  const ts = Array.from({ length: 25 }, (_, i) => i / 24);
  const body = `M${ts.map((t) => pt(t, half(t))).join("L")}L${ts.toReversed().map((t) => pt(t, -half(t))).join("L")}z`;
  const h = half(1);
  const tail = `M${pt(0.98, h)}Q${pt(1.1, h)} ${pt(1.32, fat * 1.05)}Q${pt(1.2, fat * 0.3)} ${pt(1.17, 0)}Q${pt(1.2, -fat * 0.3)} ${pt(1.32, -fat * 1.05)}Q${pt(1.1, -h)} ${pt(0.98, -h)}z`;
  const fin = (t, side, l) => `M${pt(t, side * half(t) * 0.9)}Q${pt(t + 0.03, side * fat * 1.7)} ${pt(t + l, side * fat * 1.75)}Q${pt(t + l * 0.8, side * fat * 1.2)} ${pt(t + l * 0.75, side * half(t + l * 0.75) * 0.9)}z`;
  const fins = fin(0.3, 1, 0.2) + fin(0.3, -1, 0.2) + fin(0.68, 1, 0.13) + fin(0.68, -1, 0.13);
  let scales = "";
  const rows = Math.max(3, Math.round(fat / 4.5)), step = 0.068;
  for (let i = 0; i < 10; i++) for (let j = -rows; j <= rows; j++) {
    const t = 0.33 + i * step, cell = (fat * 2) / rows / 1.6, s = (j + (i % 2 ? 0.5 : 0)) * cell;
    if (Math.abs(s) + cell / 2 < half(t) * 0.97) scales += `M${pt(t, s - cell / 2)}Q${pt(t + step * 1.3, s)} ${pt(t, s + cell / 2)}`;
  }
  const gill = `M${pt(0.23, half(0.23) * 0.9)}Q${pt(0.31, 0)} ${pt(0.23, -half(0.23) * 0.9)}`;
  const w = fat > 15 ? 1.8 : 1.1;
  const eyes = [1, -1].map((s) => { const [x, y] = at(0.12, s * half(0.12) * 0.55); return `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(fat * 0.13)}" fill="${P.paper}" stroke="${P.ink}" stroke-width="${w}"/>`; }).join("");
  const barbs = `M${pt(0.02, half(0) * 0.8)}Q${pt(-0.06, fat * 0.5)} ${pt(-0.03, fat * 0.85)}M${pt(0.02, -half(0) * 0.8)}Q${pt(-0.06, -fat * 0.5)} ${pt(-0.03, -fat * 0.85)}`;
  return print(tail + fins, P.yellow, w) + print(body, P.red, w) + `<path fill="none" stroke="${P.ink}" stroke-width="${w * 0.75}" stroke-linecap="round" d="${scales}${gill}${barbs}"/>${eyes}`;
}

const pad = (x, y, rx, fill = P.green) => {
  const ry = rx * 0.32;
  return print(`M${f1(x)} ${f1(y)}L${f1(x + rx * 0.94)} ${f1(y - ry * 0.34)}A${rx} ${f1(ry)} 0 1 0 ${f1(x + rx * 0.94)} ${f1(y + ry * 0.34)}z`, fill, 1.2, 1);
};

export function draw(weeks) {
  weeks = weeks.slice(-54);
  const W = 960, H = 384, WATER = 246, BASE = 306, r = rng(9);
  const totals = weeks.map((w) => w.reduce((s, d) => s + d.count, 0));
  const max = Math.max(...totals, 1), total = totals.reduce((a, b) => a + b, 0);
  const { current, longest } = streaks(weeks.flat().map((d) => d.count));
  const gap = 876 / Math.max(weeks.length, 1);

  const cloud = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${print("M0 20h118c12 0 12-17 0-17c-3 0-6 1-8 4c0-20-30-26-37-8c-8-15-34-10-32 7c-14-6-24 4-20 14M52 8c-6-8-18-3-15 5c2 6 11 4 9-1M92 7c-6-8-17-3-14 5c2 5 10 4 8-1", P.deep, 1.8, 2)}</g>`;
  const sun = `<circle cx="790" cy="82" r="46" fill="${P.red}"/><circle cx="788" cy="80" r="46" fill="none" stroke="${P.ink}" stroke-width="1.8"/>`;

  let waves = "";
  for (let row = 0; row < 4; row++) for (let i = -1; i < 25; i++) {
    const x = i * 40 + (row % 2) * 20, y = WATER + 21 + row * 15;
    for (const a of [19, 12, 5]) waves += `M${x + 20 - a} ${y}a${a} ${f1(a * 0.62)} 0 0 1 ${a * 2} 0`;
  }

  const layers = ["", "", ""], tips = [];
  weeks.forEach((week, i) => {
    const x = 42 + gap * (i + 0.5), n = totals[i];
    if (!n) { layers[i % 3] += pad(x, WATER + 3 + (i % 2) * 5, 9, P.moss); return; }
    const h = 24 + 128 * Math.sqrt(n / max), y = WATER - h, lean = (r() - 0.5) * 7;
    let s = `<path fill="none" stroke="${P.green}" stroke-width="2.4" d="M${f1(x)} ${WATER + 4}Q${f1(x + lean)} ${f1(y + h * 0.45)} ${f1(x)} ${f1(y)}"/>`;
    const petals = week.map(({ weekday, count }) => ({ a: (weekday - 3) * 27, count })).sort((p, q) => Math.abs(q.a) - Math.abs(p.a));
    for (const { a, count } of petals) {
      const fill = !count ? P.paper : count < 3 ? P.pink : count < 7 ? P.red : P.yellow, l = 15 - Math.abs(a) * 0.03;
      s += `<path transform="translate(${f1(x)} ${f1(y)}) rotate(${a})" fill="${fill}" stroke="${P.ink}" stroke-width=".9" stroke-linejoin="round" d="M0 1C-5-4-4-${f1(l - 4)} 0-${f1(l)}C4-${f1(l - 4)} 5-4 0 1z"/>`;
    }
    s += `<path fill="${P.moss}" stroke="${P.ink}" stroke-width=".9" d="M${f1(x - 4)} ${f1(y - 1)}q4 6 8 0z"/>`;
    layers[i % 3] += s;
    tips.push({ x, y, n });
  });

  const wings = "M0 0C-8-13-19-14-20-9C-20-5-9-1 0 0C8-13 19-14 20-9C20-5 9-1 0 0";
  const flies = tips.sort((a, b) => b.n - a.n).slice(0, 3).map(({ x, y }, i) => {
    const fx = f1(x + [16, -18, 14][i]), fy = f1(Math.max(24, y - 34 - i * 5));
    return `<g transform="translate(${fx} ${fy})"><g class="fly" style="animation-delay:-${i * 1.7}s"><g class="wing">${print(wings, P.paper, 1.2, 0)}</g><path stroke="${P.red}" stroke-width="3" stroke-linecap="round" d="M0-3V15"/><circle cy="-4" r="3" fill="${P.ink}"/></g></g>`;
  }).join("");
  let pads = "";
  for (let i = 0; i < 9; i++) pads += pad(70 + i * 102 + r() * 40, WATER + 8 + r() * 9, 20 + r() * 12);

  const days = (n) => (n === 1 ? "day" : "days");
  const stat = (n, unit, label, x) => words(String(n), x, 345, 34, P.red) + (unit ? words(unit, x + font.width(String(n), 34) + 6, 345, 17, P.ink) : "") + words(label, x, 364, 14, P.ink);
  const title = `${total} contributions in the last year, current streak ${current} ${days(current)}, longest streak ${longest} ${days(longest)}`;
  return wrap(W, H, title, `
.s{animation:sway 5s ease-in-out infinite alternate;transform-origin:0 ${WATER}px}.s1{animation-duration:6.3s;animation-delay:-2s}.s2{animation-duration:7.1s;animation-delay:-4s}
@keyframes sway{from{transform:skewX(-1.6deg)}to{transform:skewX(1.6deg)}}
.fly{animation:hover 4.6s ease-in-out infinite alternate}@keyframes hover{0%{transform:translate(-5px,3px)}40%{transform:translate(3px,-5px)}100%{transform:translate(6px,2px)}}
.wing{animation:flap .22s linear infinite alternate}@keyframes flap{to{transform:scaleY(.72)}}
.swim{animation:swim 34s linear infinite}.late{animation-delay:-19s;animation-duration:43s}@keyframes swim{from{transform:translateX(-80px)}to{transform:translateX(1040px)}}
.cloud{animation:drift 16s ease-in-out infinite alternate}@keyframes drift{to{transform:translateX(26px)}}
`, `<clipPath id="page"><rect width="${W}" height="${H}" rx="6"/></clipPath><clipPath id="pond"><path d="M10 ${WATER}h${W - 20}v${BASE - WATER}h-${W - 20}z"/></clipPath>
<g clip-path="url(#page)"><rect width="${W}" height="${H}" fill="${P.paper}"/>${flecks(W, H, 4, 420)}${sun}<g class="cloud">${cloud(690, 96, 1)}${cloud(330, 30, 0.8)}</g><g class="cloud" style="animation-delay:-9s">${cloud(60, 44, 1.1)}</g>
<rect x="10" y="${WATER}" width="${W - 20}" height="${BASE - WATER}" fill="${P.teal}"/><g clip-path="url(#pond)"><path fill="none" stroke="${P.wave}" stroke-width="1.3" d="${waves}"/><g class="swim"><g transform="translate(0 286)">${carp(58, 9, 0)}</g></g><g class="swim late"><g transform="translate(0 277)">${carp(42, 7, 0)}</g></g></g>
<path stroke="${P.ink}" stroke-width="1.8" d="M10 ${WATER}h${W - 20}M10 ${BASE}h${W - 20}"/>${layers.map((l, i) => `<g class="s s${i}">${l}</g>`).join("")}${pads}${flies}
${stat(total, "", "contributions in the last year", 34)}${stat(current, days(current), "current streak", 440)}${stat(longest, days(longest), "longest streak", 730)}
<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="3" fill="none" stroke="${P.ink}" stroke-width="2.6"/><rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="none" stroke="${P.ink}" stroke-width="1"/></g>`);
}

function button(label, art) {
  const w = Math.ceil(font.width(label, 21)) + 54;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 42" width="${w}" height="42" role="img"><title>${esc(label)}</title><rect x="4" y="5" width="${w - 5}" height="36" rx="3" fill="${P.red}"/><rect x="1" y="1" width="${w - 6}" height="35" rx="3" fill="${P.paper}" stroke="${P.ink}" stroke-width="2"/>${place(art, 11, 9, 20, P.red)}${words(label, 39, 26, 21, P.ink)}</svg>\n`;
}

// Tools as prints hung on a line to dry
function shelf(rows) {
  const W = 880, ROW = 112, H = rows.length * ROW + 12, tints = [P.paper, P.yellow, P.paper, P.pink, P.paper, P.moss];
  let body = `<rect width="${W}" height="${H}" rx="6" fill="${P.red}"/>`, n = 0;
  rows.forEach((row, r) => {
    const top = 18 + r * ROW, sag = (x) => top + 18 * (1 - ((x - 440) / 440) ** 2);
    body += `<path fill="none" stroke="${P.ink}" stroke-width="2.4" d="M0 ${top}Q440 ${top + 36} ${W} ${top}"/>`;
    const cell = (W - 30) / row.length, w = Math.min(66, cell - 14);
    row.forEach((art, i) => {
      const x = 15 + cell * (i + 0.5), y = sag(x), tint = tints[(i + r * 2) % tints.length];
      body += `<g transform="translate(${f1(x)} ${f1(y)})"><g class="hang" style="animation-delay:-${f1((n++ * 1.37) % 5)}s"><path fill="#8d2212" d="M${f1(-w / 2 + 4)} 4h${f1(w)}v76h-${f1(w)}z"/><path fill="${tint}" stroke="${P.ink}" stroke-width="1.8" d="M${f1(-w / 2)} 0h${f1(w)}v76h-${f1(w)}z"/><path fill="none" stroke="${P.ink}" stroke-width=".8" d="M${f1(-w / 2 + 4)} 5h${f1(w - 8)}v66h-${f1(w - 8)}z"/>${place(art, -18, 20, 36, P.ink)}<path fill="${P.yellow}" stroke="${P.ink}" stroke-width="1.4" d="M-4-6h8V9h-8z"/></g></g>`;
    });
  });
  return wrap(W, H, rows.flat().map((a) => a.title).join(", "), ".hang{animation:hang 3.4s ease-in-out infinite alternate}@keyframes hang{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}", body);
}

// Carp circling the moon's reflection, signed with a seal
function scene(name) {
  const W = 420, H = 390, cx = 205, cy = 186;
  let ripples = "";
  for (const [rad, seed] of [[62, 1], [78, 2], [146, 3], [164, 4], [186, 5], [208, 6], [232, 7]]) {
    const r = rng(seed);
    for (let a = r() * 60; a < 350;) {
      const span = 24 + r() * 50, p = (deg) => `${f1(cx + rad * Math.cos((deg * Math.PI) / 180))} ${f1(cy + rad * Math.sin((deg * Math.PI) / 180))}`;
      ripples += `M${p(a)}A${rad} ${rad} 0 0 1 ${p(a + span)}`;
      a += span + 12 + r() * 26;
    }
  }
  const lily = (x, y, s, rot) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${print("M0 0L38-9A39 39 0 1 0 38 9z", P.green, 1.8, 2)}<path stroke="${P.ink}" stroke-width="1.2" d="M0 0L-36 0M0 0L-24-26M0 0L-24 26M0 0L8-35M0 0L8 35"/></g>`;
  const lotus = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${[-78, 78, -52, 52, -26, 26, 0].map((a) => `<path transform="rotate(${a})" fill="${Math.abs(a) > 60 ? P.paper : P.pink}" stroke="${P.ink}" stroke-width="1.6" d="M0 4C-14-8-11-32 0-42C11-32 14-8 0 4z"/>`).join("")}<path fill="${P.yellow}" stroke="${P.ink}" stroke-width="1.6" d="M-9 0q9 12 18 0q-9-8-18 0z"/></g>`;
  // the seal holds up to three words of the name, one per line
  const lines = name.trim().split(/\s+/).slice(-3), size = Math.min(22, ...lines.map((l) => (22 * 74) / font.width(l, 22)));
  const sw = Math.max(...lines.map((l) => font.width(l, size))) + 20, sh = lines.length * (size + 3) + 13;
  const seal = `<g transform="translate(${f1(W - 26 - sw)} ${f1(H - 26 - sh)}) rotate(-3)"><rect width="${f1(sw)}" height="${f1(sh)}" rx="4" fill="${P.red}"/><rect x="3.5" y="3.5" width="${f1(sw - 7)}" height="${f1(sh - 7)}" rx="2" fill="none" stroke="${P.paper}" stroke-width="1.3"/>${lines.map((l, i) => words(l, sw / 2, 8 + (i + 1) * (size + 3) - size * 0.2, size, P.paper, "middle")).join("")}</g>`;
  return wrap(W, H, "A carp circling the moon in a lotus pond", `
.orbit{animation:orbit 38s linear infinite;transform-origin:${cx}px ${cy}px}@keyframes orbit{to{transform:rotate(360deg)}}
.ring{fill:none;stroke:${P.paper};stroke-width:1.6;opacity:0;animation:ring 6s ease-out infinite;transform-origin:${cx}px ${cy}px}@keyframes ring{0%{transform:scale(.9);opacity:.8}100%{transform:scale(3.4);opacity:0}}
.moon{animation:moon 5s ease-in-out infinite alternate;transform-origin:${cx}px ${cy}px}@keyframes moon{to{transform:scale(1.04,.98)}}
`, `<clipPath id="c"><rect x="12" y="12" width="${W - 24}" height="${H - 24}"/></clipPath><rect width="${W}" height="${H}" rx="6" fill="${P.paper}"/>${flecks(W, H, 8, 160)}
<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="${P.teal}"/><path fill="none" stroke="${P.wave}" stroke-width="1.8" stroke-linecap="round" d="${ripples}"/>
<circle class="ring" cx="${cx}" cy="${cy}" r="48"/><circle class="ring" style="animation-delay:-3s" cx="${cx}" cy="${cy}" r="48"/>
<g class="moon"><circle cx="${cx + 2}" cy="${cy + 2}" r="46" fill="${P.yellow}"/><circle cx="${cx}" cy="${cy}" r="46" fill="none" stroke="${P.ink}" stroke-width="2"/><path stroke="${P.teal}" stroke-width="3" stroke-linecap="round" d="M${cx - 30} ${cy + 18}h34M${cx - 6} ${cy + 28}h30M${cx + 14} ${cy + 8}h22"/></g>
<g class="orbit"><g transform="translate(${cx} ${cy})">${carp(190, 27, 112)}</g><g transform="translate(${cx} ${cy}) rotate(180)">${carp(70, 11, 106)}</g></g>
${lily(48, 340, 1.25, -30)}${lily(118, 368, 0.8, 200)}${lily(384, 40, 1.1, 140)}${lotus(66, 330, 0.95)}</g>
<rect x="5" y="5" width="${W - 10}" height="${H - 10}" rx="3" fill="none" stroke="${P.ink}" stroke-width="2.6"/><rect x="12" y="12" width="${W - 24}" height="${H - 24}" fill="none" stroke="${P.ink}" stroke-width="1.6"/>${seal}`);
}

export const bannerAlt = "My last year on GitHub as a lotus pond, one flower per week, with my streaks underneath";
export const sceneAlt = "A carp circling the moon in a lotus pond";
export const note = "đầm sen phía trên là một năm trên github của mình. mỗi bông là một tuần, mỗi cánh có màu là một ngày mình có làm gì đó. chuồn chuồn chỉ ghé những tuần bận rộn nhất.";
export const render = ({ cfg, links, tools }) => ({
  buttons: links.map((l) => button(l.label, l.art)),
  shelf: shelf(tools),
  scene: scene(cfg.name),
});
