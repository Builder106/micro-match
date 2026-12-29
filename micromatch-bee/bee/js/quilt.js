// Traditional quilt block patterns, taken from MicroMatch's community quilt. Each block is
// pieced from squares and triangles in a 100-unit cell. `fabric` is 0 for the main color,
// 1 for the second and 2 for the light background.

const S = 100;
const rect = (x, y, w, h, fabric) => ({ points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fabric });
const tri = (a, b, c, fabric) => ({ points: [a, b, c], fabric });

// A square split on a diagonal. `dir` picks which one.
function hst(x, y, s, dir, a, b) {
  const tl = [x, y];
  const tr = [x + s, y];
  const br = [x + s, y + s];
  const bl = [x, y + s];
  if (dir === 0) return [tri(tl, tr, bl, a), tri(tr, br, bl, b)];
  if (dir === 1) return [tri(tl, tr, br, a), tri(tl, br, bl, b)];
  if (dir === 2) return [tri(tr, br, bl, a), tri(tl, tr, bl, b)];
  return [tri(tl, br, bl, a), tri(tl, tr, br, b)];
}

// Four triangles meeting in the middle of a square.
function qst(x, y, s, ab, lr) {
  const c = [x + s / 2, y + s / 2];
  return [
    tri([x, y], [x + s, y], c, ab),
    tri([x + s, y], [x + s, y + s], c, lr),
    tri([x + s, y + s], [x, y + s], c, ab),
    tri([x, y + s], [x, y], c, lr),
  ];
}

function ninePatch() {
  const t = S / 3;
  const out = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) out.push(rect(c * t, r * t, t, t, (r + c) % 2 === 0 ? 0 : 2));
  return out;
}

function pinwheel() {
  const h = S / 2;
  const c = [h, h];
  return [
    tri([0, 0], [h, 0], c, 0),
    tri([0, 0], c, [0, h], 2),
    tri([S, 0], [S, h], c, 1),
    tri([h, 0], [S, 0], c, 2),
    tri([S, S], [h, S], c, 0),
    tri([S, h], [S, S], c, 2),
    tri([0, S], [0, h], c, 1),
    tri([h, S], [0, S], c, 2),
  ];
}

function churnDash() {
  const t = S / 3;
  return [
    ...hst(0, 0, t, 0, 0, 2),
    ...hst(2 * t, 0, t, 1, 0, 2),
    ...hst(0, 2 * t, t, 3, 0, 2),
    ...hst(2 * t, 2 * t, t, 2, 0, 2),
    rect(t, 0, t, t / 2, 0),
    rect(t, t / 2, t, t / 2, 2),
    rect(t, 2.5 * t, t, t / 2, 0),
    rect(t, 2 * t, t, t / 2, 2),
    rect(0, t, t / 2, t, 0),
    rect(t / 2, t, t / 2, t, 2),
    rect(2.5 * t, t, t / 2, t, 0),
    rect(2 * t, t, t / 2, t, 2),
    rect(t, t, t, t, 1),
  ];
}

function friendshipStar() {
  const t = S / 3;
  return [
    rect(0, 0, t, t, 2),
    rect(2 * t, 0, t, t, 2),
    rect(0, 2 * t, t, t, 2),
    rect(2 * t, 2 * t, t, t, 2),
    ...hst(t, 0, t, 0, 2, 0),
    ...hst(2 * t, t, t, 1, 2, 0),
    ...hst(t, 2 * t, t, 2, 2, 0),
    ...hst(0, t, t, 3, 2, 0),
    rect(t, t, t, t, 1),
  ];
}

function ohioStar() {
  const t = S / 3;
  return [
    rect(0, 0, t, t, 2),
    rect(2 * t, 0, t, t, 2),
    rect(0, 2 * t, t, t, 2),
    rect(2 * t, 2 * t, t, t, 2),
    ...qst(t, 0, t, 2, 0),
    ...qst(t, 2 * t, t, 2, 0),
    ...qst(0, t, t, 0, 2),
    ...qst(2 * t, t, t, 0, 2),
    rect(t, t, t, t, 1),
  ];
}

function courthouse() {
  const out = [];
  const steps = 3;
  const t = S / (2 * steps + 1);
  for (let i = 0; i < steps; i++) {
    const o = i * t;
    const span = S - 2 * o;
    out.push(rect(o, o, span, t, i % 2 === 0 ? 0 : 2));
    out.push(rect(o, S - o - t, span, t, i % 2 === 0 ? 0 : 2));
    out.push(rect(o, o + t, t, span - 2 * t, 1));
    out.push(rect(S - o - t, o + t, t, span - 2 * t, 1));
  }
  out.push(rect(steps * t, steps * t, t, t, 0));
  return out;
}

function hourglass() {
  const h = S / 2;
  return [
    ...qst(0, 0, h, 0, 2),
    ...qst(h, 0, h, 2, 1),
    ...qst(0, h, h, 2, 1),
    ...qst(h, h, h, 0, 2),
  ];
}

const PATTERNS = [friendshipStar, churnDash, ohioStar, pinwheel, hourglass, ninePatch, courthouse];
const CLOTH = [
  ["#E8484F", "#1C1F3B"],
  ["#3B4A8C", "#FF6B6B"],
  ["#2F7FB0", "#1C1F3B"],
  ["#5E7D4F", "#1C1F3B"],
  ["#7A4E7E", "#F4A6B8"],
  ["#1C1F3B", "#E8484F"],
  ["#C2563A", "#3B4A8C"],
];

const path = (piece) => `M${piece.points.map(([x, y]) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`).join("L")}Z`;

/** One repeat of a piece's pattern as a CSS image: pieced cloth, or its chalk outline. */
export function patchImage(index, chalk) {
  const [main, second] = CLOTH[index % CLOTH.length];
  const fabric = [main, second, "#FFFFFF"];
  const shapes = PATTERNS[index % PATTERNS.length]().map((piece) => (chalk
    ? `<path d="${path(piece)}"/>`
    : `<path d="${path(piece)}" fill="${fabric[piece.fabric]}" stroke="${fabric[piece.fabric]}" stroke-width=".4"/>`)).join("");
  const attributes = chalk ? ' fill="none" stroke="#1C1F3B" stroke-opacity=".55" stroke-width="1.2" stroke-dasharray="5 4" stroke-linecap="round"' : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" preserveAspectRatio="none"><g${attributes}>${shapes}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
