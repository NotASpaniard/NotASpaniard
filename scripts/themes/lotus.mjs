// Hand-printed lotus pond. The paintings in assets/art/lotus were generated with Canva;
// this file places them according to the contribution data.
// One lotus per week: the stem is taller in busier weeks, and the flower opens
// further the more days had contributions. Empty weeks leave the water bare.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadFont } from "../font.mjs";
import { esc, place, rng } from "../pixel.mjs";
import { streaks } from "../skyline.mjs";

const at = (p) => fileURLToPath(new URL(`../../assets/${p}`, import.meta.url));
const font = loadFont(at("fonts/Phudu-SemiBold.ttf"));
const lotus = JSON.parse(readFileSync(at("art/lotus/lotus.json"), "utf8"));
const data = (name) => `data:image/webp;base64,${readFileSync(at(`art/lotus/${name}.webp`)).toString("base64")}`;
const INK = "#2b2620", RED = "#a93a24", INDIGO = "#1f4144", STEM = "#6b7046";
const f1 = (n) => +n.toFixed(1);
const words = (s, x, y, size, fill, anchor) => `<path fill="${fill}" d="${font.outline(s, x, y, size, anchor)}"/>`;

// Wobbles edges and leaves dry patches, like ink pressed from a carved block
const inkFilter = (rough, dry) => `<filter id="ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${rough}" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".5 .22" numOctaves="3" seed="9"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -9 0 0 0 ${dry}"/><feComposite in="d" operator="in"/></filter>`;
const svg = (w, h, title, defs, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>${esc(title)}</title>
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}.petal{opacity:0}}</style>
<defs>${defs}</defs>
${body}</svg>\n`;
// torn paper outline
function torn(w, h, seed, d = 2.2, step = 9) {
  const r = rng(seed), p = [], j = () => r() * d;
  for (let x = 0; x < w; x += step) p.push([x, j()]);
  for (let y = 0; y < h; y += step) p.push([w - j(), y]);
  for (let x = w; x > 0; x -= step) p.push([x, h - j()]);
  for (let y = h; y > 0; y -= step) p.push([j(), y]);
  return `M${p.map((q) => q.map(f1).join(" ")).join("L")}z`;
}
const flowers = (used) => used.map((k) => `<image id="l${k}" width="${lotus[k].w}" height="${lotus[k].h}" href="${data(`lotus-${k + 1}`)}"/>`).join("");
// draws flower k with the end of its stem at x, y
const flower = (k, x, y, scale, turn = 0) => `<use href="#l${k}" transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(turn)}) scale(${scale.toFixed(4)}) translate(${-lotus[k].stem} ${-lotus[k].h})"/>`;
const stem = (x0, y0, x1, y1, bend, w) => {
  const d = `M${f1(x0)} ${f1(y0)}Q${f1((x0 + x1) / 2 + bend)} ${f1((y0 + y1) / 2)} ${f1(x1)} ${f1(y1)}`;
  return `<path fill="none" stroke="${INK}" stroke-width="${w}" d="${d}"/><path fill="none" stroke="${STEM}" stroke-width="${f1(w * 0.55)}" stroke-dasharray="7 .8 3 .5" d="${d}"/>`;
};

export function draw(weeks) {
  weeks = weeks.slice(-54);
  const W = 960, CUT = 52, WATER = 314 - CUT, STRIP = 372, H = 446, r = rng(21);
  const totals = weeks.map((w) => w.reduce((s, d) => s + d.count, 0));
  const max = Math.max(...totals, 1), total = totals.reduce((a, b) => a + b, 0);
  const { current, longest } = streaks(weeks.flat().map((d) => d.count));
  const gap = 880 / Math.max(weeks.length, 1);

  const plants = weeks.map((week, i) => {
    const active = week.filter((d) => d.count).length;
    const k = [0, 0, 1, 2, 3, 3, 4, 4][active];
    const root = WATER + 10 + r() * 26, jitter = (r() - 0.5) * 5, turn = (r() - 0.5) * 13, bend = (r() - 0.5) * 12;
    return { x: 40 + gap * (i + 0.5) + jitter, active, k, root, turn, bend, tall: 26 + 142 * Math.sqrt(totals[i] / max) };
  }).filter((p) => p.active).sort((a, b) => a.root - b.root);
  const layers = ["", "", ""];
  plants.forEach((p, i) => {
    const scale = 0.118 + (p.root - WATER) * 0.0006, top = WATER - p.tall;
    layers[i % 3] += `${stem(p.x, p.root, p.x, top, p.bend, 2.6)}<path stroke="#c8b98a" stroke-width="1" opacity=".7" d="M${f1(p.x - 7)} ${f1(p.root + 1)}h5m4 0h6"/>${flower(p.k, p.x, top + 3, scale, p.turn)}`;
  });
  // three passes, so neighbouring plants move differently
  const field = layers.map((l, i) => `<g class="s s${i}">${l}</g>`).join("");
  const petals = plants.length ? Array.from({ length: 6 }, (_, i) => `<g transform="translate(${f1(90 + i * 150 + r() * 60)} 0)"><path class="petal" style="animation-delay:-${f1(i * 3.7)}s" fill="#c65a48" stroke="#6b2c20" stroke-width=".5" d="M0 0q5-5 9 0q-4 4-9 0z"/></g>`).join("") : "";

  const days = (n) => (n === 1 ? "day" : "days");
  const stat = (n, unit, label, x) => words(String(n), x, 411, 36, RED) + (unit ? words(unit, x + font.width(String(n), 36) + 7, 411, 17, INK) : "") + words(label, x, 430, 14, INK);
  return svg(W, H, `${total} contributions in the last year, current streak ${current} ${days(current)}, longest streak ${longest} ${days(longest)}`,
    `${inkFilter(1, 7.3)}${flowers([...new Set(plants.map((p) => p.k))])}<clipPath id="sheet"><path d="${torn(W, H, 3)}"/></clipPath>`, `
.s{animation:sway 6s ease-in-out infinite alternate;transform-origin:0 ${WATER + 20}px}.s1{animation-duration:7.4s;animation-delay:-3s}.s2{animation-duration:8.3s;animation-delay:-5s}
@keyframes sway{from{transform:skewX(-1.3deg)}to{transform:skewX(1.3deg)}}
.petal{animation:fall 19s linear infinite}@keyframes fall{0%{transform:translate(0,70px) rotate(0);opacity:0}8%{opacity:.9}70%{transform:translate(70px,${WATER + 24}px) rotate(400deg);opacity:.9}85%,100%{transform:translate(92px,${WATER + 26}px) rotate(400deg);opacity:0}}
`, `<g clip-path="url(#sheet)"><image y="${-CUT}" width="${W}" height="480" href="${data("pond")}"/>${field}${petals}
<g transform="translate(0 ${STRIP})"><image width="${W}" height="320" preserveAspectRatio="none" href="${data("paper")}"/></g><g filter="url(#ink)"><path fill="${INK}" d="M0 ${STRIP - 1}h${W}v2.6h-${W}z"/>${stat(total, "", "contributions in the last year", 34)}${stat(current, days(current), "current streak", 440)}${stat(longest, days(longest), "longest streak", 730)}</g></g>`);
}

function button(label, art, i) {
  const w = Math.ceil(font.width(label, 22)) + 58, h = 44;
  return svg(w, h, label, `${inkFilter(0.9, 7.4)}<clipPath id="c"><path d="${torn(w, h, 30 + i, 1.8, 6)}"/></clipPath>`, "",
    `<g clip-path="url(#c)"><image x="${-40 * i}" y="${-30 - i * 12}" width="600" height="200" preserveAspectRatio="none" href="${data("paper")}"/></g><g filter="url(#ink)"><path fill="none" stroke="${INK}" stroke-width="1.8" d="M4 4h${w - 8}v${h - 8}h-${w - 8}z"/>${place(art, 13, 11, 22, RED)}${words(label, 44, 30, 22, INK)}</g>`);
}

// tools stamped by hand on one long strip of paper
function shelf(rows) {
  const W = 880, ROW = 84, H = rows.length * ROW + 24, r = rng(12);
  let marks = "";
  rows.forEach((row, j) => row.forEach((art, i) => {
    const cell = 830 / row.length, x = 25 + cell * (i + 0.5) + (r() - 0.5) * 5, y = 12 + ROW * (j + 0.5) + (r() - 0.5) * 4;
    marks += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1((r() - 0.5) * 7)})">${place(art, -21, -21, 42, (i + j) % 3 === 1 ? RED : INDIGO)}</g>`;
  }));
  return svg(W, H, rows.flat().map((a) => a.title).join(", "), `${inkFilter(1.3, 6.9)}<clipPath id="c"><path d="${torn(W, H, 5)}"/></clipPath>`, "",
    `<g clip-path="url(#c)"><image width="${W}" height="294" preserveAspectRatio="none" href="${data("paper")}"/></g><g filter="url(#ink)"><path fill="none" stroke="${INK}" stroke-width="1.8" d="M9 9h${W - 18}v${H - 18}h-${W - 18}z"/>${marks}</g>`);
}

// carp gazing at the moon, signed with a seal
function scene(name) {
  const W = 420, H = 390;
  const lines = name.trim().split(/\s+/).slice(-3), size = Math.min(20, ...lines.map((l) => (20 * 68) / font.width(l, 20)));
  const sw = Math.max(...lines.map((l) => font.width(l, size))) + 18, sh = lines.length * (size + 3) + 12;
  const seal = `<g filter="url(#ink)"><g transform="translate(24 24) rotate(-2)"><rect width="${f1(sw)}" height="${f1(sh)}" rx="3" fill="${RED}"/>${lines.map((l, i) => words(l, sw / 2, 7 + (i + 1) * (size + 3) - size * 0.2, size, "#efe0bd", "middle")).join("")}</g></g>`;
  const petals = [[120, 0], [250, 6], [330, 12]].map(([x, t]) => `<g transform="translate(${x} 0)"><path class="petal" style="animation-delay:-${t}s" fill="#d98f80" stroke="#5b2a22" stroke-width=".6" d="M0 0q7-7 13 0q-6 6-13 0z"/></g>`).join("");
  return svg(W, H, sceneAlt, `${inkFilter(1.2, 7.2)}<clipPath id="c"><path d="${torn(W, H, 7)}"/></clipPath>`, `
.drift{animation:drift 11s ease-in-out infinite alternate;transform-origin:210px 195px}@keyframes drift{from{transform:scale(1.01) rotate(-.5deg)}to{transform:scale(1.045) rotate(.5deg)}}
.petal{animation:fall 18s linear infinite}@keyframes fall{0%{transform:translate(0,-20px) rotate(0)}100%{transform:translate(70px,420px) rotate(420deg)}}
`, `<g clip-path="url(#c)"><g class="drift"><image x="-4" y="-18" width="428" height="428" href="${data("carp")}"/></g>${petals}${seal}</g>`);
}

export const bannerAlt = "My last year on GitHub as a lotus pond, one flower per week, with my streaks underneath";
export const sceneAlt = "A carp gazing at the moon above a lotus, in the style of a Dong Ho print";
export const note = "đầm sen phía trên là một năm trên github của mình. mỗi bông là một tuần, tuần càng nhiều ngày làm việc thì hoa càng nở. tuần nào nghỉ thì mặt nước để trống.";
export const render = ({ cfg, links, tools }) => ({
  buttons: links.map((l, i) => button(l.label, l.art, i)),
  shelf: shelf(tools),
  scene: scene(cfg.name),
});
