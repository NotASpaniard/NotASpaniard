// Small pixel canvas: draw on a grid, then export as compact SVG paths.
export const C = {
  ink: "#05040f", night: "#130e23", desk: "#211a30", shade: "#30254a",
  dusk: "#4a2d43", rust: "#804840", orange: "#f78c5c", gold: "#fcc068", cream: "#fff4b4",
};

// Nine rows per glyph: 0-1 ascender, 2-6 body, 7-8 descender.
const GLYPHS = `
0 ####|#..#|#..#|#..#|#..#|#..#|####
1 .#.|##.|.#.|.#.|.#.|.#.|###
2 ####|...#|...#|####|#...|#...|####
3 ####|...#|...#|.###|...#|...#|####
4 #..#|#..#|#..#|####|...#|...#|...#
5 ####|#...|#...|####|...#|...#|####
6 ####|#...|#...|####|#..#|#..#|####
7 ####|...#|...#|..#.|..#.|.#..|.#..
8 ####|#..#|#..#|####|#..#|#..#|####
9 ####|#..#|#..#|####|...#|...#|####
a ||###.|...#|####|#..#|####
b #...|#...|####|#..#|#..#|#..#|####
c ||####|#...|#...|#...|####
d ...#|...#|####|#..#|#..#|#..#|####
e ||####|#..#|####|#...|####
f .##|.#.|###|.#.|.#.|.#.|.#.
g ||####|#..#|#..#|#..#|####|...#|####
h #...|#...|####|#..#|#..#|#..#|#..#
i #||#|#|#|#|#
j .#||.#|.#|.#|.#|.#|.#|##
k #...|#...|#..#|#.#.|##..|#.#.|#..#
l #.|#.|#.|#.|#.|#.|##
m ||#####|#.#.#|#.#.#|#.#.#|#.#.#
n ||####|#..#|#..#|#..#|#..#
o ||####|#..#|#..#|#..#|####
p ||####|#..#|#..#|#..#|####|#...|#...
q ||####|#..#|#..#|#..#|####|...#|...#
r ||###|#..|#..|#..|#..
s ||####|#...|####|...#|####
t .#.|.#.|###|.#.|.#.|.#.|.##
u ||#..#|#..#|#..#|#..#|####
v ||#..#|#..#|#..#|#.#.|.#..
w ||#.#.#|#.#.#|#.#.#|#.#.#|#####
x ||#..#|#..#|.##.|#..#|#..#
y ||#..#|#..#|#..#|#..#|####|...#|####
z ||####|...#|.##.|#...|####
. ||||||#
, ||||||.#|#.
: ||#||||#
! #|#|#|#|#||#
- ||||###
_ |||||||####
' #|#
/ ...#|...#|..#.|..#.|.#..|#...|#...
@ |####|#..#|#.##|#.##|#...|####
+ |||.#.|###|.#.
# |.#.#|#####|.#.#|#####|.#.#
`;
const FONT = { " ": ["..."] };
for (const line of GLYPHS.trim().split("\n")) FONT[line[0]] = line.slice(2).split("|");

// Pixel text has no accents or capitals: "Đặng Ánh" becomes "dang anh".
export const plain = (s) => {
  const out = s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[đĐ]/g, "d").toLowerCase();
  const bad = [...out].filter((c) => !FONT[c]);
  if (bad.length) throw new Error(`Pixel font cannot draw "${bad.join("")}" in "${s}"`);
  return out;
};
const glyphWidth = (c) => Math.max(...FONT[c].map((r) => r.length));
export const textWidth = (s, k = 1) => [...plain(s)].reduce((w, c) => w + (glyphWidth(c) + 1) * k, -k);

export class Pixels {
  constructor(w, h) { this.w = w; this.h = h; this.grid = new Array(w * h).fill(null); }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.grid[y * this.w + x] = c; }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.grid[y * this.w + x]; }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
  line(x0, y0, x1, y1, c) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c);
    return this;
  }
  // `paint` is a colour, or a function (x, y) => colour
  poly(points, paint) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i], [xj, yj] = points[j], px = x + 0.5, py = y + 0.5;
        if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) this.set(x, y, typeof paint === "function" ? paint(x, y) : paint);
    }
    return this;
  }
  sprite(art, x, y, c, rim) {
    const rows = art.trim().split("\n");
    rows.forEach((row, j) => [...row].forEach((p, i) => {
      if (p === "#") this.set(x + i, y + j, rim && (row[i + 1] ?? ".") === "." ? rim : c);
    }));
    return this;
  }
  text(s, x, y, c, k = 1) {
    for (const ch of plain(s)) {
      FONT[ch].forEach((row, j) => [...row].forEach((p, i) => { if (p === "#") this.rect(x + i * k, y + j * k, k, k, c); }));
      x += (glyphWidth(ch) + 1) * k;
    }
    return this;
  }
  svg() {
    const paths = new Map();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w;) {
      const c = this.grid[y * this.w + x];
      let end = x + 1;
      while (end < this.w && this.grid[y * this.w + end] === c) end++;
      if (c) paths.set(c, (paths.get(c) ?? "") + `M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
    return [...paths].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("");
  }
}

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const place = (i, x, y, size, fill) => `<path fill="${fill}" transform="translate(${x} ${y}) scale(${size / 24})" d="${i.d}"/>`;
