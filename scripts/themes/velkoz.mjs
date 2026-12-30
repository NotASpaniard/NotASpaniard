// The Void: fan art of Vel'Koz. The creature and landscape were generated with
// Canva; the city is drawn in velkoz-city.mjs. One tower per week, taller in
// busier weeks, with a block of windows per day. The strongest days explode, and
// the eye's beam hits the three busiest weeks.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadFont } from "../font.mjs";
import { esc, place, rng } from "../pixel.mjs";
import { streaks } from "../skyline.mjs";
import { BOOM, boom, city } from "../velkoz-city.mjs";
import { pixelScene } from "../velkoz-pixel.mjs";

const at = (p) => fileURLToPath(new URL(`../../assets/${p}`, import.meta.url));
const font = loadFont(at("fonts/ChakraPetch-SemiBold.ttf"));
const data = (name) => `data:image/webp;base64,${readFileSync(at(`art/velkoz/${name}.webp`)).toString("base64")}`;
const rig = JSON.parse(readFileSync(at("art/velkoz/rig.json"), "utf8")); // head and jointed tentacles, from tools/velkoz-rig.mjs
const DARK = "#0a0516", PALE = "#f3dcff", LILAC = "#c79be8", GLOW = "#ff4fe0";
const f1 = (n) => +n.toFixed(1);
const words = (s, x, y, size, fill, anchor) => `<path fill="${fill}" d="${font.outline(s, x, y, size, anchor)}"/>`;
const HALO = `<radialGradient id="halo"><stop offset="0" stop-color="#ffd9fb"/><stop offset=".25" stop-color="${GLOW}" stop-opacity=".75"/><stop offset="1" stop-color="#a010c0" stop-opacity="0"/></radialGradient>`;
const BLOOM = (r) => `<filter id="bloom" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${r}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
const svg = (w, h, title, defs, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img">
<title>${esc(title)}</title>
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}.beam,.mote{opacity:0}}</style>
<defs>${defs}</defs>
${body}</svg>\n`;
// Vel'Koz on an 800x800 canvas. Each joint carries the rest of its tentacle and
// swings a little later than the one before, so a wave runs out to the tip.
const part = ({ x, y, w, h, src }) => `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/webp;base64,${src}"/>`;
const creature = () => part(rig.head) + rig.arms.map((arm, n) => {
  const secs = [5.2, 6, 6.8][n], swing = [4.6, 4.4, 3.4][n];
  return arm.reduceRight((rest, p, k) => `<g class="joint" style="--a:${f1(swing * (0.55 + (0.75 * k) / arm.length))}deg;transform-origin:${p.at[0]}px ${p.at[1]}px;animation-duration:${secs / 2}s;animation-delay:-${(20 + n * 1.3 - k * secs * 0.085).toFixed(2)}s">${part(p)}${rest}</g>`, "");
}).join("");
const JOINT = ".joint{animation:joint 3s ease-in-out infinite alternate}@keyframes joint{from{transform:rotate(calc(-1*var(--a)))}to{transform:rotate(var(--a))}}";
const motes = (n, w, y0, y1, seed) => {
  const r = rng(seed);
  return Array.from({ length: n }, () => `<circle class="mote" style="animation-delay:-${f1(r() * 14)}s;animation-duration:${f1(9 + r() * 8)}s" cx="${f1(r() * w)}" cy="${f1(y0 + r() * (y1 - y0))}" r="${f1(0.7 + r() * 1.3)}" fill="${r() < 0.5 ? GLOW : LILAC}"/>`).join("");
};
const MOTE = "@keyframes mote{0%{transform:translate(0,0);opacity:0}25%{opacity:.9}100%{transform:translate(14px,-95px);opacity:0}}.mote{animation:mote 12s linear infinite}";

export function draw(weeks) {
  weeks = weeks.slice(-54);
  const W = 960, H = 440, r = rng(31);
  const totals = weeks.map((w) => w.reduce((s, d) => s + d.count, 0));
  const total = totals.reduce((a, b) => a + b, 0);
  const { current, longest } = streaks(weeks.flat().map((d) => d.count));
  const size = 336, ox = 630, oy = 2;
  const eye = [ox + size * 0.5, oy + size * 0.395];

  const { image, strong, towers } = city(weeks, 640);
  // at most 36 blasts, the strongest days first, spread over seven seconds
  const blasts = strong.sort((a, b) => b.count - a.count).slice(0, 36).map((s, i) => boom(s.x, s.y, 1.5, -((i * 3.7 + r()) % 7), 7)).join("");

  const beams = towers.filter((p) => p.n).sort((a, b) => b.n - a.n).slice(0, 3).map((p, i) => {
    const tx = f1(p.x), ty = f1(p.y + 3), d = `M${f1(eye[0])} ${f1(eye[1])}L${tx} ${ty}`;
    return `<g class="beam" style="animation-delay:${i * 4 + 0.8}s"><g fill="none" stroke-linecap="round"><path stroke="#8a12c8" stroke-width="17" opacity=".28" d="${d}"/><path stroke="${GLOW}" stroke-width="9" opacity=".5" d="${d}"/><path stroke="#ff9df2" stroke-width="4.6" d="${d}"/><path stroke="#fff" stroke-width="1.9" d="${d}"/></g><circle cx="${tx}" cy="${ty}" r="27" fill="url(#halo)"/><circle cx="${f1(eye[0])}" cy="${f1(eye[1])}" r="34" fill="url(#halo)"/></g>${boom(p.x, p.y + 6, 3, i * 4 + 0.9, 12)}`;
  }).join("");

  const days = (n) => (n === 1 ? "day" : "days");
  const stat = (n, unit, label, x) => `<g filter="url(#bloom)">${words(String(n), x, 404, 36, PALE)}</g>` + (unit ? words(unit, x + font.width(String(n), 36) + 8, 404, 17, GLOW) : "") + words(label, x, 424, 14.5, LILAC);
  return svg(W, H, `${total} contributions in the last year, current streak ${current} ${days(current)}, longest streak ${longest} ${days(longest)}`,
    `${HALO}${BLOOM(2.4)}${BOOM.defs}<linearGradient id="haze" x2="0" y2="1"><stop offset=".68" stop-color="#fff"/><stop offset=".97" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="fade" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="342"><rect width="${W}" height="342" fill="url(#haze)"/></mask><linearGradient id="floor" x2="0" y2="1"><stop offset="0" stop-color="${DARK}" stop-opacity="0"/><stop offset=".55" stop-color="${DARK}" stop-opacity=".86"/><stop offset="1" stop-color="${DARK}"/></linearGradient><linearGradient id="mist" x2="0" y2="1"><stop offset="0" stop-color="${DARK}" stop-opacity="0"/><stop offset=".55" stop-color="${DARK}" stop-opacity=".95"/><stop offset="1" stop-color="${DARK}" stop-opacity="0"/></linearGradient><linearGradient id="dim"><stop offset="0" stop-color="${DARK}" stop-opacity=".5"/><stop offset=".75" stop-color="${DARK}" stop-opacity=".12"/></linearGradient><clipPath id="card"><rect width="${W}" height="${H}" rx="8"/></clipPath>`, `
.beam{opacity:0;animation:beam 12s linear infinite}@keyframes beam{0%{opacity:0}1%{opacity:1}2%{opacity:.7}3%{opacity:1}5%{opacity:.75}7%{opacity:1}10%{opacity:.85}12%,100%{opacity:0}}
.hover{animation:hover 5s ease-in-out infinite alternate}@keyframes hover{from{transform:translateY(-4px)}to{transform:translateY(4px)}}
.pulse{animation:pulse 4s ease-in-out infinite;animation-delay:.6s}@keyframes pulse{0%,100%{opacity:.75}50%{opacity:.25}}
${MOTE}${JOINT}${BOOM.css}`, `<g clip-path="url(#card)"><image y="-40" width="${W}" height="480" href="${data("void")}"/><rect width="${W}" height="${H}" fill="url(#dim)"/>${motes(22, 640, 150, 330, 5)}<g mask="url(#fade)">${image}</g><rect y="286" width="${W}" height="76" fill="url(#mist)"/>${blasts}
<g class="hover"><g transform="translate(${ox} ${oy}) scale(${size / 800})">${creature()}</g><circle class="pulse" cx="${f1(eye[0])}" cy="${f1(eye[1])}" r="40" fill="url(#halo)" opacity=".4"/></g>${beams}
<rect y="318" width="${W}" height="${H - 318}" fill="url(#floor)"/><g>${stat(total, "", "contributions in the last year", 34)}${stat(current, days(current), "current streak", 440)}${stat(longest, days(longest), "longest streak", 730)}</g></g>`);
}

function button(label, art, i) {
  const w = Math.ceil(font.width(label, 21)) + 60, h = 44, frame = `M9 1.5h${w - 10.5}v${h - 10}l-7.5 7.5h-${w - 10.5}v-${h - 10}z`;
  return svg(w, h, label, `${BLOOM(1.6)}<clipPath id="c"><path d="${frame}"/></clipPath>`, "",
    `<g clip-path="url(#c)"><rect width="${w}" height="${h}" fill="${DARK}"/><image x="${-60 - i * 45}" y="-110" width="560" height="299" opacity=".85" href="${data("nebula")}"/></g><path fill="none" stroke="#b04be0" stroke-width="1.6" d="${frame}"/><g filter="url(#bloom)">${place(art, 15, 11, 22, GLOW)}</g>${words(label, 46, 29, 21, PALE)}`);
}

function shelf(rows) {
  const W = 880, ROW = 88, H = rows.length * ROW + 20, r = rng(14);
  let icons = "", cracks = "";
  rows.forEach((row, j) => {
    const cell = 830 / row.length, y = 10 + ROW * (j + 0.5);
    row.forEach((art, i) => {
      const x = 25 + cell * (i + 0.5);
      icons += `<g class="rune" style="animation-delay:-${f1(r() * 6)}s">${place(art, f1(x - 20), f1(y - 24), 40, "url(#rune)")}</g>`;
      cracks += `<ellipse cx="${f1(x)}" cy="${f1(y + 29)}" rx="24" ry="4.5" fill="url(#halo)" opacity=".5"/>`;
    });
  });
  return svg(W, H, rows.flat().map((a) => a.title).join(", "), `${HALO}${BLOOM(3)}<linearGradient id="rune" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ee9bff"/></linearGradient><clipPath id="c"><rect width="${W}" height="${H}" rx="8"/></clipPath>`,
    ".rune{animation:rune 5s ease-in-out infinite alternate}@keyframes rune{from{transform:translateY(-2.5px)}to{transform:translateY(2.5px)}}",
    `<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="${DARK}"/><image y="-120" width="${W}" height="470" href="${data("nebula")}"/>${cracks}<g filter="url(#bloom)">${icons}</g></g>`);
}

// Replaces the snake: the eye picks off the active days of the contribution
// grid in random order, and each one disintegrates. The grid grows back before the loop restarts.
export function hunt(weeks) {
  weeks = weeks.slice(-54);
  const W = 880, H = 206, size = 206, ox = -6, oy = -4, left = 208;
  const ex = f1(ox + size * 0.5), ey = f1(oy + size * 0.395);
  const pitch = Math.min(13, (W - 16 - left) / Math.max(weeks.length, 1)), cell = f1(pitch - 2.6), top = 48;
  const px = (x) => left + pitch * (x + 0.5), py = (y) => top + pitch * (y + 0.5);
  const tint = (n) => (n < 3 ? "#7a35b8" : n < 7 ? "#d044dc" : "#ffb3f4"), EMPTY = "#1c1030";

  // shuffled, but the same way every time the picture is drawn
  const r = rng(57), targets = weeks.flatMap((week, x) => week.filter((d) => d.count).map((d) => ({ x, y: d.weekday, count: d.count })));
  for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
  const n = targets.length, FROM = 0.05, TO = 0.86, k = (v) => +v.toFixed(5);
  const dur = f1(Math.min(100, 12 + n * 0.3)), when = (i) => FROM + ((TO - FROM) * (i + 1)) / n;
  const anim = (attr, values, times, mode = "linear") => `<animate attributeName="${attr}" calcMode="${mode}" dur="${dur}s" repeatCount="indefinite" values="${values.join(";")}" keyTimes="${times.map(k).join(";")}"/>`;

  const hit = new Map(targets.map((t, i) => [`${t.x},${t.y}`, when(i)]));
  let cells = "";
  weeks.forEach((week, x) => week.forEach(({ weekday, count }) => {
    const t = hit.get(`${x},${weekday}`), c = count ? tint(count) : EMPTY;
    cells += `<rect x="${f1(px(x) - cell / 2)}" y="${f1(py(weekday) - cell / 2)}" width="${cell}" height="${cell}" rx="2" fill="${c}">${t ? anim("fill", [c, "#fff", EMPTY, c], [0, t, t + 0.25 / dur, 0.91 + (0.07 * x) / weeks.length], "discrete") : ""}</rect>`;
  }));

  let beam = "", bar = "";
  if (n) {
    const xs = targets.map((t) => f1(px(t.x))), ys = targets.map((t) => f1(py(t.y)));
    // the beam rests on each day for a moment, then flicks to the next
    const rest = Math.min(((TO - FROM) / n) * 0.6, 0.03), times = [0, ...targets.flatMap((_, i) => [when(i), when(i) + rest]), 1], wrap = (v) => [v[0], ...v.flatMap((q) => [q, q]), v.at(-1)];
    const aimX = wrap(xs), aimY = wrap(ys);
    const line = (color, width, opacity) => `<line x1="${ex}" y1="${ey}" x2="${xs[0]}" y2="${ys[0]}" stroke="${color}" stroke-width="${width}" opacity="${opacity}">${anim("x2", aimX, times)}${anim("y2", aimY, times)}</line>`;
    beam = `<g class="beam" opacity="0" stroke-linecap="round">${anim("opacity", [0, 0, 1, 1, 0, 0], [0, FROM - 0.015, FROM, TO + rest, TO + rest + 0.012, 1])}${line("#8a12c8", 13, 0.3)}${line(GLOW, 6.5, 0.55)}${line("#ffa6f3", 3.2, 1)}${line("#fff", 1.3, 1)}<circle cx="${xs[0]}" cy="${ys[0]}" r="17" fill="url(#halo)">${anim("cx", aimX, times)}${anim("cy", aimY, times)}</circle></g>`;
    const full = f1(pitch * weeks.length);
    bar = `<rect x="${left}" y="162" width="${full}" height="5" rx="2.5" fill="${EMPTY}"/><rect x="${left}" y="162" width="0" height="5" rx="2.5" fill="url(#bar)">${anim("width", [0, 0, full, full, 0], [0, FROM, TO, 0.91, 0.98])}</rect>`.replace(/;0\.98"/, ';1"');
  }
  const eye = n ? anim("opacity", [0.15, 0.95, 0.8, 0.15, 0.15], [0, FROM, TO, TO + 0.03, 1]) : "";
  return svg(W, H, huntAlt, `${HALO}<linearGradient id="bar"><stop offset="0" stop-color="#7a35b8"/><stop offset="1" stop-color="#ff8df0"/></linearGradient><clipPath id="c"><rect width="${W}" height="${H}" rx="8"/></clipPath>`, `
.look{animation:look 6s ease-in-out infinite alternate;transform-origin:${ex}px ${ey}px}@keyframes look{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}${JOINT}`,
  `<g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="${DARK}"/><image x="0" y="-150" width="${W}" height="470" opacity=".7" href="${data("nebula")}"/>${cells}${bar}<g class="look"><g transform="translate(${ox + size} ${oy}) scale(${-size / 800} ${size / 800})">${creature()}</g></g>${beam}<circle cx="${ex}" cy="${ey}" r="24" fill="url(#halo)" opacity=".15">${eye}</circle></g>`);
}

export const huntAlt = "Vel'Koz firing at my contribution grid, disintegrating the active days in random order";
export const bannerAlt = "My last year on GitHub as a pixel city in the Void, one tower per week, watched by Vel'Koz, with my streaks underneath";
export const sceneAlt = "Pixel art of Vel'Koz swimming through a starry void";
export const sceneHeight = 320;
export const note = "vùng hư không phía trên là một năm trên github của mình. mỗi tòa nhà là một tuần, mỗi cụm cửa sổ sáng là một ngày mình có làm gì đó, ngày nào làm nhiều thì nổ. vel'koz chỉ bắn tia phân rã vào những tuần bận rộn nhất.";
export const render = ({ cfg, links, tools }) => ({
  buttons: links.map((l, i) => button(l.label, l.art, i)),
  shelf: shelf(tools),
  scene: pixelScene(cfg.name, sceneAlt),
});
