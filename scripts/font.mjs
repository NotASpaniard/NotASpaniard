// Reads a TrueType font and turns text into SVG outlines, so images need no web font.
import { readFileSync } from "node:fs";

export function loadFont(path) {
  const b = readFileSync(path), tables = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const o = 12 + i * 16;
    tables[b.toString("latin1", o, o + 4)] = b.readUInt32BE(o + 8);
  }
  const { head, hhea, hmtx, loca, glyf, cmap } = tables;
  const em = b.readUInt16BE(head + 18), longLoca = b.readInt16BE(head + 50), metrics = b.readUInt16BE(hhea + 34);
  const offset = (g) => glyf + (longLoca ? b.readUInt32BE(loca + g * 4) : b.readUInt16BE(loca + g * 2) * 2);

  let sub;
  for (let i = 0; i < b.readUInt16BE(cmap + 2); i++) {
    const o = cmap + b.readUInt32BE(cmap + 8 + i * 8);
    if (b.readUInt16BE(o) === 4) sub = o;
  }
  if (!sub) throw new Error("Unsupported font: no format 4 character map");
  const glyphOf = (code) => {
    const n = b.readUInt16BE(sub + 6);
    for (let i = 0; i < n; i += 2) {
      if (code > b.readUInt16BE(sub + 14 + i)) continue;
      const start = b.readUInt16BE(sub + 16 + n + i);
      if (code < start) return 0;
      const delta = b.readUInt16BE(sub + 16 + n * 2 + i), at = sub + 16 + n * 3 + i, range = b.readUInt16BE(at);
      if (!range) return (code + delta) & 0xffff;
      const g = b.readUInt16BE(at + range + (code - start) * 2);
      return g ? (g + delta) & 0xffff : 0;
    }
    return 0;
  };
  const advance = (g) => b.readUInt16BE(hmtx + Math.min(g, metrics - 1) * 4);

  // -> list of contours, each a list of { x, y, on }
  function contours(g) {
    let o = offset(g);
    if (o === offset(g + 1)) return [];
    const count = b.readInt16BE(o);
    o += 10;
    if (count < 0) {
      const out = [];
      for (let flags = 0x20; flags & 0x20;) {
        flags = b.readUInt16BE(o);
        const child = b.readUInt16BE(o + 2);
        o += 4;
        let dx, dy, m = [1, 0, 0, 1];
        if (flags & 1) { dx = b.readInt16BE(o); dy = b.readInt16BE(o + 2); o += 4; } else { dx = b.readInt8(o); dy = b.readInt8(o + 1); o += 2; }
        const f = () => { o += 2; return b.readInt16BE(o - 2) / 16384; };
        if (flags & 8) { const s = f(); m = [s, 0, 0, s]; } else if (flags & 0x40) m = [f(), 0, 0, f()]; else if (flags & 0x80) m = [f(), f(), f(), f()];
        for (const c of contours(child)) out.push(c.map((p) => ({ x: p.x * m[0] + p.y * m[2] + dx, y: p.x * m[1] + p.y * m[3] + dy, on: p.on })));
      }
      return out;
    }
    const ends = Array.from({ length: count }, (_, i) => b.readUInt16BE(o + i * 2));
    o += count * 2;
    o += 2 + b.readUInt16BE(o);
    const total = ends.at(-1) + 1, flags = [];
    while (flags.length < total) {
      const f = b[o++];
      flags.push(f);
      if (f & 8) for (let r = b[o++]; r > 0; r--) flags.push(f);
    }
    const axis = (short, same) => {
      let v = 0;
      return flags.map((f) => {
        if (f & short) v += f & same ? b[o++] : -b[o++];
        else if (!(f & same)) { v += b.readInt16BE(o); o += 2; }
        return v;
      });
    };
    const xs = axis(2, 16), ys = axis(4, 32);
    return ends.map((end, i) => {
      const from = i ? ends[i - 1] + 1 : 0;
      return flags.slice(from, end + 1).map((f, j) => ({ x: xs[from + j], y: ys[from + j], on: !!(f & 1) }));
    });
  }

  const glyphs = (s) => [...s.normalize("NFC")].map((ch) => {
    const g = glyphOf(ch.codePointAt(0));
    if (!g) throw new Error(`The font has no "${ch}" (in "${s}")`);
    return g;
  });
  const width = (s, size) => glyphs(s).reduce((w, g) => w + advance(g), 0) * (size / em);
  function outline(s, x, y, size, anchor = "start") {
    const k = size / em;
    if (anchor !== "start") x -= width(s, size) / (anchor === "middle" ? 2 : 1);
    let d = "";
    for (const g of glyphs(s)) {
      const X = (p) => `${+(x + p.x * k).toFixed(2)} ${+(y - p.y * k).toFixed(2)}`;
      const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      for (const c of contours(g)) {
        const n = c.length, s0 = c.findIndex((p) => p.on);
        const start = s0 < 0 ? mid(c[n - 1], c[0]) : c[s0];
        d += `M${X(start)}`;
        for (let i = s0 < 0 ? 0 : 1; i <= (s0 < 0 ? n - 1 : n); i++) {
          const p = c[(Math.max(s0, 0) + i) % n], q = c[(Math.max(s0, 0) + i + 1) % n];
          if (p.on) d += `L${X(p)}`;
          else { d += `Q${X(p)} ${X(q.on ? q : mid(p, q))}`; if (q.on) i++; }
        }
        d += "z";
      }
      x += advance(g) * k;
    }
    return d;
  }
  return { width, outline };
}
