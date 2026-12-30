// Pixel-art theme: a city at night seen from a rainy window. The banner is in ../skyline.mjs.
import { C, Pixels, esc, place, plain, rng, textWidth } from "../pixel.mjs";
export { draw } from "../skyline.mjs";

function button(label, art) {
  const w = textWidth(label) + 27, h = 20;
  const p = new Pixels(w, h).rect(1, 0, w - 2, h, C.orange).rect(0, 1, w, h - 2, C.orange).rect(1, 1, w - 2, h - 4, C.desk);
  p.text(label, 21, 6, C.cream);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}" role="img"><title>${esc(label)}</title><g shape-rendering="crispEdges">${p.svg()}</g>${place(art, 6, 4, 11, C.orange)}</svg>\n`;
}

function shelf(rows) {
  const W = 880, ROW = 72, H = rows.length * ROW + 14;
  let body = `<rect width="${W}" height="${H}" rx="8" fill="${C.night}"/>`;
  for (const [r, row] of rows.entries()) {
    const y = r * ROW + 60;
    body += `<path fill="${C.ink}" d="M60 ${y + 8}h8v8h-8zM812 ${y + 8}h8v8h-8z"/><path fill="${C.rust}" d="M20 ${y}h840v8h-840z"/><path fill="${C.orange}" d="M20 ${y}h840v2h-840z"/>`;
    for (const [i, art] of row.entries()) {
      body += place(art, 20 + (840 / row.length) * (i + 0.5) - 17, y - 38, 34, C.cream);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${rows.flat().map((a) => a.title).join(", ")}</title>${body}</svg>\n`;
}

// phone on a desk by a rainy window
function scene(name) {
  const W = 210, H = 195, r = rng(3);
  const wall = (x) => 40 + (x - 78) * 0.34; // slope of the window sill
  const back = new Pixels(W, H).rect(0, 0, W, H, "#0c0919");
  back.poly([[78, 0], [W, 0], [W, wall(W)], [78, 40]], (x, y) => {
    const d = wall(x) - y;
    return d < 10 ? "#74423f" : d < 24 ? "#573443" : d < 40 ? "#3d2741" : "#291c3b";
  });
  const front = new Pixels(W, H);
  front.poly([[78, 0], [W, 0], [W, 47], [78, 2]], (x, y) => ((y - Math.floor((x - 78) * 0.34) + 400) % 5 === 0 ? C.gold : C.cream));
  front.line(78, 2, W, 47, C.rust).line(78, 3, W, 48, C.rust);
  front.poly([[78, 40], [W, wall(W)], [W, wall(W) + 16], [58, 47]], C.desk).line(78, 40, W, wall(W), C.shade);
  front.poly([[0, 108], [40, 84], [W, 142], [W, H], [0, H]], C.desk).line(0, 108, 40, 84, C.shade).line(40, 84, W, 142, C.shade);

  // phone body: long side u, short side v, seen from above
  const O = [24, 145], U = [1.42, -0.52], V = [1.02, 0.62], LU = 78, LV = 44;
  const at = (u, v, z = 0) => [O[0] + u * U[0] + v * V[0], O[1] + u * U[1] + v * V[1] + z];
  const quad = (u0, v0, u1, v1, z = 0) => [at(u0, v0, z), at(u1, v0, z), at(u1, v1, z), at(u0, v1, z)];
  front.poly(quad(-1, 1, LU - 1, LV + 5, 11), "#100b1d"); // shadow
  front.poly([at(0, 0), at(0, LV), at(0, LV, 9), at(0, 0, 9)], C.rust);
  front.poly([at(0, LV), at(LU, LV), at(LU, LV, 9), at(0, LV, 9)], C.orange);
  for (const v of [14, 18, 22, 26, 30]) { const [x, y] = at(0, v, 4); front.rect(Math.round(x), Math.round(y), 2, 2, C.ink); }
  front.poly(quad(0, 0, LU, LV), C.orange).poly(quad(1.2, 1.2, LU - 1.2, LV - 1.2), C.ink);

  const first = plain(name);
  const screen = new Pixels(LU - 12, LV - 6).rect(0, 0, LU - 12, LV - 6, C.cream);
  screen.text("10:00", Math.round((LU - 12 - textWidth("10:00", 2)) / 2), 4, C.ink, 2);
  screen.rect(6, 21, LU - 24, 1, C.orange);
  let label = first;
  while (textWidth(label) > LU - 16) label = label.slice(0, -1).trim();
  screen.text(label, Math.round((LU - 12 - textWidth(label)) / 2), 25, C.rust);
  const det = U[0] * V[1] - U[1] * V[0];
  front.poly(quad(6, 3, LU - 6, LV - 3), (x, y) => {
    const dx = x + 0.5 - O[0], dy = y + 0.5 - O[1];
    return screen.get(Math.floor((dx * V[1] - dy * V[0]) / det - 6), Math.floor((dy * U[0] - dx * U[1]) / det - 3)) ?? C.cream;
  });

  const cord = new Pixels(W, H).rect(101, 0, 1, 66, C.cream).rect(98, 66, 7, 11, C.orange).rect(98, 67, 3, 10, C.rust).rect(99, 65, 5, 1, C.gold);
  let drops = "";
  for (let i = 0; i < 26; i++) {
    const x = 80 + Math.floor(r() * 128), y = Math.floor(r() * 90);
    drops += `M${x} ${y}h1v4h-1zM${x} ${y - 90}h1v4h-1z`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" role="img"><title>A phone on a desk by a rainy window</title>
<style>.rain{animation:fall 1.4s linear infinite}@keyframes fall{to{transform:translateY(90px)}}.cord{transform-origin:101px 0;animation:sway 4s ease-in-out infinite alternate}@keyframes sway{from{transform:rotate(-2.5deg)}to{transform:rotate(2.5deg)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<clipPath id="glass"><path d="M78 0H${W}V${wall(W)}L78 40z"/></clipPath>
<g shape-rendering="crispEdges">${back.svg()}<g clip-path="url(#glass)"><path class="rain" fill="${C.cream}" opacity=".5" d="${drops}"/></g>${front.svg()}<g class="cord">${cord.svg()}</g></g></svg>\n`;
}

export const bannerAlt = "My last year on GitHub as a city at night, one building per week, with my streaks underneath";
export const sceneAlt = "A phone on a desk by a rainy window";
export const note = "thành phố phía trên là một năm trên github của mình. mỗi tòa nhà là một tuần, mỗi ô cửa sáng là một ngày mình có làm gì đó. sét chỉ đánh vào những tuần bận rộn nhất.";
export const render = ({ cfg, links, tools }) => ({
  buttons: links.map((l) => button(l.label, l.art)),
  shelf: shelf(tools),
  scene: scene(cfg.name),
});
