// Reads config.json, then writes README.md, the images in assets/ and preview.html.
//   node scripts/build.mjs
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { C, esc } from "./pixel.mjs";
import { demoWeeks, loadTheme } from "./skyline.mjs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const cfg = JSON.parse(readFileSync("config.json", "utf8"));
const ICONS = "https://cdn.jsdelivr.net/npm/simple-icons@12.4.0/icons"; // CC0
mkdirSync("assets/icons", { recursive: true });
mkdirSync("assets/buttons", { recursive: true });

async function icon(name) {
  if (!/^[a-z0-9]+$/.test(name)) throw new Error(`Bad icon name "${name}", see https://simpleicons.org`);
  const file = `assets/icons/${name}.svg`;
  if (!existsSync(file)) {
    const res = await fetch(`${ICONS}/${name}.svg`);
    const body = await res.text();
    if (!res.ok || !body.startsWith("<svg")) throw new Error(`No icon called "${name}" in simple-icons 12.4.0`);
    writeFileSync(file, body);
  }
  const svg = readFileSync(file, "utf8");
  return { title: svg.match(/<title>(.*?)<\/title>/)[1], d: svg.match(/ d="([^"]+)"/)[1] };
}

// ---- images drawn by the chosen theme
const theme = await loadTheme(cfg.theme);
const links = await Promise.all(cfg.links.map(async (l) => ({ ...l, art: await icon(l.icon) })));
const tools = await Promise.all(cfg.shelf.map((row) => Promise.all(row.map(icon))));
const art = theme.render({ cfg, links, tools });
rmSync("assets/buttons", { recursive: true });
mkdirSync("assets/buttons");
const buttons = links.map((l, i) => ({ ...l, src: `assets/buttons/${i + 1}-${l.icon}.svg` }));
buttons.forEach((l, i) => writeFileSync(l.src, art.buttons[i]));
writeFileSync("assets/shelf.svg", art.shelf);
writeFileSync("assets/scene.svg", art.scene);
const shelfNames = tools.flat().map((t) => t.title);

// ---- README
const raw = `https://raw.githubusercontent.com/${cfg.username}/${cfg.username}/output`;
const badge = new URLSearchParams({ page_id: `${cfg.username}.${cfg.username}`, left_text: cfg.visitorLabel, left_color: C.desk, right_color: C.orange });
const page = (skyline, snake, visitors) => `<img src="${skyline}" width="100%" alt="${theme.bannerAlt}" />

###

<img align="right" height="${theme.sceneHeight ?? 260}" src="./assets/scene.svg" alt="${theme.sceneAlt}" />

<h3 align="left">${esc(cfg.heading)}</h3>

<p align="left">${esc(cfg.intro)}</p>

<p align="left"><sub>${esc(cfg.note ?? theme.note)}</sub></p>

<p align="left">
${buttons.map((b) => `  <a href="${esc(b.url)}"><img src="./${b.src}" height="30" alt="${esc(b.label)}" /></a>`).join("\n")}
</p>

<br clear="both">

###

<img src="./assets/shelf.svg" width="100%" alt="${esc(shelfNames.join(", "))}" />

###

${snake}

<div align="center">
  ${visitors}
</div>
`;
writeFileSync("README.md", page(`${raw}/skyline.svg`, `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="${raw}/snake.svg" />
  <img src="${raw}/snake-light.svg" width="100%" alt="${esc(theme.huntAlt ?? "Snake eating my contributions")}" />
</picture>`, `<img src="https://visitor-badge.laobi.icu/badge?${esc(badge.toString())}" alt="Visitor count" />`));

// ---- local preview, with stand-ins for what GitHub generates later
mkdirSync("preview", { recursive: true });
const weeks = demoWeeks();
writeFileSync("preview/skyline.svg", theme.draw(weeks));
{
  // The snake walks to the nearest remaining dot; every dot it reaches disappears.
  const LEN = 4, STEP = 0.09, key = (x, y) => `${x},${y}`, px = (n) => n * 16 + 24;
  const color = (n) => (n < 3 ? C.rust : n < 7 ? C.orange : C.cream);
  const food = new Map();
  weeks.forEach((week, x) => week.forEach(({ weekday, count }) => count && food.set(key(x, weekday), [x, weekday])));
  const all = food.size, eaten = new Map(), route = [];
  for (let x = -LEN - 1; x < 0; x++) route.push([x, 0]);
  let [x, y] = route.at(-1);
  const walk = (tx, ty) => {
    while (x !== tx || y !== ty) {
      if (x !== tx) x += Math.sign(tx - x); else y += Math.sign(ty - y);
      route.push([x, y]);
      if (food.delete(key(x, y))) eaten.set(key(x, y), route.length - LEN);
    }
  };
  while (food.size) {
    const dist = ([a, b]) => Math.abs(a - x) * 1.2 + Math.abs(b - y) + a * 0.05; // prefer finishing the left side first
    walk(...[...food.values()].reduce((best, c) => (dist(c) < dist(best) ? c : best)));
}
  walk(weeks.length + LEN + 1, y);
  const steps = route.length - LEN, time = (steps * STEP).toFixed(2);
  const at = (k) => (k / steps).toFixed(5);
  let cells = "";
  weeks.forEach((week, cx) => week.forEach(({ weekday, count }) => {
    const k = eaten.get(key(cx, weekday));
    cells += `<rect x="${px(cx) - 6}" y="${px(weekday) - 6}" width="12" height="12" rx="2" fill="${count ? color(count) : C.desk}">${
      k ? `<animate attributeName="fill" calcMode="discrete" dur="${time}s" repeatCount="indefinite" values="${color(count)};${C.desk}" keyTimes="0;${at(k)}"/>` : ""}</rect>`;
  }));
  const body = Array.from({ length: LEN }, (_, i) => {
    const part = route.slice(LEN - 1 - i, route.length - i), size = 14 - i * 1.5;
    return `<rect x="${-size / 2}" y="${-size / 2}" width="${size}" height="${size}" rx="4" fill="${C.orange}"><animateMotion dur="${time}s" repeatCount="indefinite" path="M${part.map(([a, b]) => `${px(a)} ${px(b)}`).join("L")}"/></rect>`;
  }).reverse().join("");
  const full = weeks.length * 16 - 4, times = [...eaten.values()];
  const bar = `<rect x="18" y="146" width="0" height="10" fill="${C.rust}"><animate attributeName="width" calcMode="discrete" dur="${time}s" repeatCount="indefinite" values="${[0, ...times.map((_, i) => (((i + 1) / all) * full).toFixed(1))].join(";")}" keyTimes="${[0, ...times.map(at)].join(";")}"/></rect>`;
  writeFileSync("preview/snake.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 880 164">${cells}${body}${bar}</svg>\n`);
}
if (theme.hunt) writeFileSync("preview/snake.svg", theme.hunt(weeks));
const html = page("./preview/skyline.svg", `<img src="./preview/snake.svg" width="100%" alt="" />`, `<span class="badge"><span>${esc(cfg.visitorLabel)}</span><b>0</b></span>`)
  .replace(/^###$/gm, "<h3></h3>");
writeFileSync("preview.html", `<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>README preview</title>
<style>body{background:#0d1117;color:#f0f6fc;font:16px/1.5 "Segoe UI",sans-serif;max-width:900px;margin:32px auto;padding:0 24px}img{max-width:100%}h3{font-size:20px;margin:24px 0 16px}p{margin:0 0 16px}p img{vertical-align:middle}sub{font-size:12px;vertical-align:baseline}.demo{color:#9198a1;font-size:13px}.badge{font:12px Verdana;border-radius:3px;overflow:hidden;display:inline-flex}.badge>*{padding:3px 6px;background:#211a30;font-weight:400}.badge b{background:#f78c5c}</style>
<p class="demo">Bản xem trước. Số liệu, hoạt cảnh ô contribution và bộ đếm là minh họa.</p>
${html}</html>\n`);
if (cfg.username === "your-username") console.warn("Note: config.json still has the placeholder username.");
console.log("Wrote README.md, assets/ and preview.html");
