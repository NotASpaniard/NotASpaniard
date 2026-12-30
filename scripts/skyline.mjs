// Fetches contributions and draws the banner in the theme named in config.json.
// The night-city banner itself is also here.
//   GITHUB_TOKEN=... node scripts/skyline.mjs <user> <out.svg>
//   node scripts/skyline.mjs --demo <out.svg>     (made-up numbers)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { C, Pixels, rng, textWidth } from "./pixel.mjs";

const W = 480, TOP = 17, SILL = 116, DESK = 140, H = 174, LOT = 8;

const CAT = `
.#....#......
.##..##......
.######......
########.....
########.....
########.....
.######......
..######.....
.########....
.#########...
##########...
###########..
###########..
###########..
###########..
.#########...`;
const TAIL = ["......##\n.......#\n.......#\n......##\n#######.", "........\n.....###\n.......#\n......##\n#######."];
const MUG = `
#########..
##########.
#########.#
#########.#
##########.
#########..
.#######...`;

export async function fetchWeeks(user, token) {
  const query = `query($user:String!){user(login:$user){contributionsCollection{contributionCalendar{
    weeks{contributionDays{contributionCount weekday}}}}}}`;
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { user } }),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}: ${await res.text()}`);
  const reply = await res.json();
  if (reply.errors) throw new Error(JSON.stringify(reply.errors));
  return reply.data.user.contributionsCollection.contributionCalendar.weeks
    .map((w) => w.contributionDays.map((d) => ({ weekday: d.weekday, count: d.contributionCount })));
}

export function demoWeeks() {
  const r = rng(11);
  return Array.from({ length: 53 }, (_, w) => {
    const busy = 0.15 + 0.75 * Math.max(0, Math.sin(w / 4.3)) ** 2;
    return Array.from({ length: w === 52 ? 4 : 7 }, (_, weekday) => ({
      weekday, count: w > 50 || r() < busy ? 1 + Math.floor(r() * 11 * busy) : 0,
    }));
  });
}

export function streaks(counts) {
  let longest = 0, run = 0;
  for (const n of counts) longest = Math.max(longest, (run = n ? run + 1 : 0));
  let current = 0, i = counts.length - 1;
  if (counts[i] === 0) i--; // today is not over yet
  for (; i >= 0 && counts[i]; i--) current++;
  return { current, longest };
}

export function draw(weeks) {
  weeks = weeks.slice(-54);
  const r = rng(5);
  const totals = weeks.map((w) => w.reduce((s, d) => s + d.count, 0));
  const max = Math.max(...totals, 1);
  const total = totals.reduce((a, b) => a + b, 0);
  const { current, longest } = streaks(weeks.flat().map((d) => d.count));
  const left = Math.floor((W - weeks.length * LOT) / 2);

  // sky: stepped dusk bands with a dithered seam, plus a moon
  const sky = new Pixels(W, H);
  const bands = [[TOP, "#1a1330"], [44, "#291c3b"], [64, "#3d2741"], [82, "#573443"], [98, "#74423f"]];
  bands.forEach(([y, c], i) => {
    sky.rect(0, y, W, SILL - y, c);
    if (i) for (let x = 0; x < W; x++) { if (x % 2) sky.set(x, y - 1, c); if (x % 4 === 0) sky.set(x, y - 2, c); }
  });
  for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++)
    if (x * x + y * y < 66 && (x - 4) ** 2 + (y + 3) ** 2 > 52) sky.set(392 + x, 36 + y, C.cream);

  // far, unlit rooftops
  const city = new Pixels(W, H);
  for (let x = 0; x < W;) {
    const w = 9 + Math.floor(r() * 12), h = 16 + Math.floor(r() * 20);
    city.rect(x, SILL - h, w, h, "#38243c");
    x += w;
  }
  // one building per week, one window per day
  const roofs = weeks.map((week, i) => {
    const h = 17 + Math.round(62 * Math.sqrt(totals[i] / max)), x = left + i * LOT, y = SILL - h;
    if (!totals[i]) { city.rect(x, SILL - 17, LOT, 17, "#1b142b"); } else {
      city.rect(x, y, LOT, h, C.night).rect(x, y, LOT, 1, C.shade).rect(x + LOT - 1, y, 1, h, C.ink);
      if (h > 60) city.rect(x + 3, y - 5, 1, 5, C.night);
    }
    for (const { weekday, count } of week) {
      const lit = count === 0 ? "#30254a" : count < 3 ? C.orange : count < 7 ? C.gold : C.cream;
      city.rect(x + 1 + (weekday % 2) * 3, (totals[i] ? y : SILL - 17) + 3 + Math.floor(weekday / 2) * 3, 2, 2, lit);
    }
    return { x: x + 3, y, n: totals[i] };
  });

  const bolts = roofs.filter((b) => b.n).sort((a, b) => b.n - a.n).slice(0, 3).map((b, i) => {
    const p = new Pixels(W, H);
    let x = b.x + 10 - i * 9, y = TOP;
    while (y < b.y - 5) {
      const ny = Math.min(b.y - 5, y + 5 + Math.floor(r() * 5)), left = b.y - 5 - ny;
      const nx = left ? b.x + Math.round((r() - 0.5) * Math.min(18, left)) : b.x;
      p.line(x, y, nx, ny, C.cream).line(x + 1, y, nx + 1, ny, C.gold);
      x = nx; y = ny;
    }
    return `<g class="bolt" style="animation-delay:${i * 3.1 + 1}s">${p.svg()}</g>`;
  }).join("");

  const SPAN = 100; // rain pattern repeats at this height so the loop is seamless
  const rain = [0, 1].map((g) => {
    let d = "";
    for (let i = 0; i < 34; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * SPAN) + TOP;
      d += `M${x} ${y}h1v3h-1zM${x} ${y - SPAN}h1v3h-1z`;
    }
    return `<path class="rain r${g}" fill="${C.cream}" opacity="${g ? 0.45 : 0.25}" d="${d}"/>`;
  }).join("");

  // room: blinds, window sill, desk edge, stats
  const room = new Pixels(W, H);
  for (let y = 0; y < TOP - 3; y++) room.rect(0, y, W, 1, y % 4 === 3 ? C.gold : C.cream);
  room.rect(0, TOP - 3, W, 3, C.rust);
  room.rect(0, SILL, W, DESK - SILL, C.desk).rect(0, SILL, W, 1, C.shade);
  room.rect(0, DESK, W, 1, C.orange).rect(0, DESK + 1, W, H - DESK - 1, C.night);
  room.sprite(CAT, 414, 119, C.ink, C.orange);
  room.sprite(MUG, 374, 127, C.rust, C.orange);
  const stat = (n, unit, label, x) => {
    room.text(String(n), x, 145, C.cream, 2);
    if (unit) room.text(unit, x + textWidth(String(n), 2) + 5, 152, C.orange);
    room.text(label, x, 163, C.orange);
  };
  const days = (n) => (n === 1 ? "day" : "days");
  stat(total, "", "contributions in the last year", 16);
  stat(current, days(current), "current streak", 226);
  stat(longest, days(longest), "longest streak", 356);

  const cord = new Pixels(W, H).rect(36, TOP, 1, 40, C.cream).rect(35, TOP + 40, 4, 6, C.orange).rect(35, TOP + 41, 1, 5, C.rust);
  const steam = [0, 1].map((f) => `<g class="f${f}">${new Pixels(W, H).sprite(f ? "#..#\n.#..\n#..#" : ".#..\n#..#\n.#..", 376, 121, "#a08a86").svg()}</g>`).join("");
  const tail = TAIL.map((t, f) => `<g class="t${f}">${new Pixels(W, H).sprite(t, 423, 130, C.ink).svg()}</g>`).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" role="img">
<title>${total} contributions in the last year, current streak ${current} ${days(current)}, longest streak ${longest} ${days(longest)}</title>
<style>
.rain{animation:fall 1.5s linear infinite}.r0{animation-duration:2.3s}
@keyframes fall{to{transform:translateY(${SPAN}px)}}
.bolt{opacity:0;animation:strike 9.3s step-end infinite}
@keyframes strike{0%{opacity:1}1.5%{opacity:.2}3%{opacity:.9}5%,100%{opacity:0}}
.f0,.f1{animation:flip 1.4s step-end infinite}.f1{animation-delay:-.7s}
.t0,.t1{animation:flip 3s step-end infinite}.t1{animation-delay:-1.5s}
@keyframes flip{0%{opacity:1}50%,100%{opacity:0}}
.cord{transform-origin:36px ${TOP}px;animation:sway 5s ease-in-out infinite alternate}
@keyframes sway{from{transform:rotate(-2deg)}to{transform:rotate(2deg)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.f1,.t1{opacity:0}}
</style>
<clipPath id="card"><rect width="${W}" height="${H}" rx="4"/></clipPath>
<clipPath id="glass"><rect y="${TOP}" width="${W}" height="${SILL - TOP}"/></clipPath>
<g clip-path="url(#card)" shape-rendering="crispEdges">${sky.svg()}${bolts}<g clip-path="url(#glass)">${rain}</g>${city.svg()}${room.svg()}${steam}${tail}<g class="cord">${cord.svg()}</g></g></svg>\n`;
}

export function loadTheme(name) {
  if (!["velkoz", "lotus", "dong-ho", "night-city"].includes(name)) throw new Error(`Unknown theme "${name}" in config.json: use "velkoz", "lotus", "dong-ho" or "night-city"`);
  return import(`./themes/${name}.mjs`);
}

async function main() {
  const [user, out] = process.argv.slice(2);
  if (!user || !out) throw new Error("usage: node scripts/skyline.mjs <user|--demo> <out.svg>");
  if (user !== "--demo" && !process.env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is not set");
  const weeks = user === "--demo" ? demoWeeks() : await fetchWeeks(user, process.env.GITHUB_TOKEN);
  const cfg = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
  const theme = await loadTheme(cfg.theme);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, theme.draw(weeks));
  // a theme may bring its own animation for the contribution grid instead of the snake
  if (theme.hunt) for (const name of ["snake.svg", "snake-light.svg"]) writeFileSync(join(dirname(out), name), theme.hunt(weeks));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
