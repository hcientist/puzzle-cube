// Generates index.html: a self-contained, offline, print-friendly beginner's guide.
// Run: node build.mjs
import { writeFileSync } from 'node:fs';

/* ---------- algorithms ---------- */
// Each move is wrapped with a mini diagram (miniMove, below), shown only when the reader turns it on.
const alg = (s, note = '') =>
  `<span class="alg">${s.split(' ').map(m => `<span class="mv"><kbd>${m}</kbd>${miniMove(m)}</span>`).join('')}${note ? `<span class="rep">${note}</span>` : ''}</span>`;

/* ---------- isometric cube (shows U, F, R) ---------- */
const S = 26; // size of one sticker
// Default view looks from front-right (shows U, F, R); the "left" view looks from front-left (U, L, F).
let view = 'right';
const proj = (x, y, z) => view === 'right'
  ? [(x - z) * 0.866 * S, (x + z) * 0.5 * S - y * S]
  : [(x + z) * 0.866 * S, (z - x) * 0.5 * S - y * S];
const pt = p => p.map(v => v.toFixed(1)).join(',');

// Face geometry: origin corner plus two unit axes (a = "right", b = "down" as you read the face)
const FACES = {
  U: { o: [0, 3, 0], a: [1, 0, 0], b: [0, 0, 1] },
  F: { o: [0, 3, 3], a: [1, 0, 0], b: [0, -1, 0] },
  R: { o: [3, 3, 3], a: [0, 0, -1], b: [0, -1, 0] },
  L: { o: [0, 3, 0], a: [0, 0, 1], b: [0, -1, 0] },
};
const at = (f, u, v) => FACES[f].o.map((o, i) => o + FACES[f].a[i] * u + FACES[f].b[i] * v);

const label = c => ({ W: 'W', Y: 'Y', R: 'R', O: 'O', B: 'B', G: 'G' }[c] || '');
const lblText = (col, x, y, sm = false) =>
  `<text class="lbl lbl-${col}${sm ? ' sm' : ''}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${label(col)}</text>`;
// Picture-cube symbol, drawn in a unit square mapped onto the sticker by an affine matrix.
// `twist` turns this one sticker's symbol clockwise (as seen looking at the face), on top of
// the reader's chosen "right way up" for that symbol, which the page applies to #sym-X itself.
const symUse = (col, m, twist = 0) =>
  `<use class="sym" href="#sym-${col}" transform="matrix(${m.map(v => v.toFixed(2)).join(' ')})${twist ? ` rotate(${twist} .5 .5)` : ''}"/>`;

/* Symbols in a 0..1 square. Strokes use non-scaling-stroke so they stay crisp at any size. */
const tilde = y => `M.2 ${y}C.3 ${y - 0.09} .4 ${y - 0.09} .5 ${y}S.7 ${y + 0.09} .8 ${y}`;
const SYMBOLS = {
  R: '<path d="M.5 .2V.8M.2 .5H.8"/>',
  O: '<circle cx=".5" cy=".5" r=".27"/>',
  G: '<rect x=".25" y=".25" width=".5" height=".5"/>',
  W: '<circle class="dot" cx=".33" cy=".5" r=".085"/><circle class="dot" cx=".67" cy=".5" r=".085"/>',
  Y: '<path d="M.5 .2L.8 .75H.2Z"/>',
  B: `<path d="${tilde(0.3)}${tilde(0.5)}${tilde(0.7)}"/>`,
};
const COLORS = [['W', 'White', '#ffffff'], ['Y', 'Yellow', '#ffd500'], ['R', 'Red', '#c8102e'],
  ['O', 'Orange', '#ff6a13'], ['B', 'Blue', '#0046ad'], ['G', 'Green', '#009b48']];
const legendSwatch = c => `<svg viewBox="0 0 28 28" aria-hidden="true"><rect class="s s-${c}" x="1" y="1" width="26" height="26" rx="3"/>${symUse(c, [26, 0, 0, 26, 1, 1])}</svg>`;
const symbolDefs = Object.entries(SYMBOLS).map(([c, d]) => `<g id="sym-${c}" class="symg ink-${c}">${d}</g>`).join('');

function sticker(f, r, c, col, twist = 0) {
  const g = 0.07;
  const corners = [[c + g, r + g], [c + 1 - g, r + g], [c + 1 - g, r + 1 - g], [c + g, r + 1 - g]];
  const poly = corners.map(([u, v]) => pt(proj(...at(f, u, v)))).join(' ');
  const [tx, ty] = proj(...at(f, c + 0.5, r + 0.5));
  const o = proj(...at(f, c, r)), pu = proj(...at(f, c + 1, r)), pv = proj(...at(f, c, r + 1));
  return `<polygon class="s s-${col}" points="${poly}"/>` +
    (label(col) ? symUse(col, [pu[0] - o[0], pu[1] - o[1], pv[0] - o[0], pv[1] - o[1], o[0], o[1]], twist) + lblText(col, tx, ty + 3.5) : '');
}

// Arrow along a list of 3D points (projected), with arrowhead at the end.
// dbl adds a second arrowhead just behind the first (a half turn).
function arrow3(pts, cls = 'arr', dbl = false) {
  const p2 = pts.map(p => proj(...p));
  return arrow2(p2, cls, false, dbl);
}
function arrow2(p2, cls = 'arr', both = false, dbl = false) {
  const head = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const ux = dx / L, uy = dy / L, h = 9, w = 5;
    return `<polygon class="${cls}-h" points="${pt(b)} ${pt([b[0] - ux * h - uy * w, b[1] - uy * h + ux * w])} ${pt([b[0] - ux * h + uy * w, b[1] - uy * h - ux * w])}"/>`;
  };
  // Point d units back from b, along the direction a -> b.
  const back = (a, b, d) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    return [b[0] - dx / L * d, b[1] - dy / L * d];
  };
  const n = p2.length, a = p2[n - 2], z = p2[n - 1];
  const d = 'M' + p2.map(pt).join(' L');
  return `<path class="${cls}" d="${d}"/>` + head(a, z) + (both ? head(p2[1], p2[0]) : '') +
    (dbl ? head(back(a, z, 20), back(a, z, 8)) : '');
}
// Arc on a face around (cu, cv) in face coords. dir: +1 clockwise as seen looking at the face.
function arc(f, cu, cv, rad, deg, dir = 1, start = 120) {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = ((start + dir * deg * i / 24) * Math.PI) / 180;
    // u right, v down: angle measured clockwise on screen-of-face
    pts.push(at(f, cu + rad * Math.cos(t), cv + rad * Math.sin(t)));
  }
  return pts;
}

/**
 * iso({U, F, R}) — each a 9-char string of sticker codes, read like a page:
 * U from back-left; F from top-left; R from top-left (front edge).
 * Codes: W Y R O B G = colors, x = doesn't matter, n = plain, h = highlighted.
 * twist: {face: degrees} turns that face's center symbol out of line (picture-cube diagrams).
 */
function iso({ U = 'nnnnnnnnn', F = 'nnnnnnnnn', R = 'nnnnnnnnn', L = null, twist = {}, extra = () => '', title = '' }) {
  view = L ? 'left' : 'right';
  let body = '';
  for (const [f, s] of [['U', U], ['F', F], L ? ['L', L] : ['R', R]])
    for (let i = 0; i < 9; i++) body += sticker(f, Math.floor(i / 3), i % 3, s.replace(/\s/g, '')[i], i === 4 ? twist[f] : 0);
  if (typeof extra === 'function') extra = extra();
  const corners = [0, 3].flatMap(x => [0, 3].flatMap(y => [0, 3].map(z => proj(x, y, z))));
  const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]);
  const x0 = Math.min(...xs) - 8, x1 = Math.max(...xs) + 8, y0 = Math.min(...ys) - 8, y1 = Math.max(...ys) + 8;
  view = 'right';
  return `<svg class="cube iso" viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" role="img"${title ? ` aria-label="${title}"` : ''}>${body}${extra}</svg>`;
}

/* ---------- top view (last layer) ---------- */
const C = 30, T = 9, GAP = 3;
/**
 * top({U, B, L, R, F, arrows}) — U is 9 chars from back-left. Side strips are 3 chars:
 * B and F read left-to-right as seen from above; L and R read back-to-front.
 * arrows: [[fromCell, toCell, both?], ...] with cells 0..8 of the U grid.
 */
function top({ U, B = 'xxx', L = 'xxx', R = 'xxx', F = 'xxx', arrows = [], marks = [], title = '' }) {
  U = U.replace(/\s/g, '');
  const o = T + GAP; // offset of U grid
  const cell = (x, y, w, h, col) => {
    const sm = w < 15 || h < 15, k = Math.min(w, h) * 1.1;
    return `<rect class="s s-${col}" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>` +
      (label(col) ? symUse(col, [k, 0, 0, k, x + w / 2 - k / 2, y + h / 2 - k / 2]) +
        lblText(col, x + w / 2, y + h / 2 + (sm ? 2.5 : 3.5), sm) : '');
  };
  let b = '';
  for (let i = 0; i < 9; i++) b += cell(o + (i % 3) * C + 1.5, o + Math.floor(i / 3) * C + 1.5, C - 3, C - 3, U[i]);
  for (let i = 0; i < 3; i++) {
    b += cell(o + i * C + 1.5, 0, C - 3, T, B[i]);
    b += cell(o + i * C + 1.5, o + 3 * C + GAP, C - 3, T, F[i]);
    b += cell(0, o + i * C + 1.5, T, C - 3, L[i]);
    b += cell(o + 3 * C + GAP, o + i * C + 1.5, T, C - 3, R[i]);
  }
  const ctr = i => [o + (i % 3) * C + C / 2, o + Math.floor(i / 3) * C + C / 2];
  for (const [a, z, both] of arrows) {
    const p = ctr(a), q = ctr(z), dx = q[0] - p[0], dy = q[1] - p[1], L2 = Math.hypot(dx, dy);
    const sh = 8 / L2;
    b += arrow2([[p[0] + dx * sh, p[1] + dy * sh], [q[0] - dx * sh, q[1] - dy * sh]], 'arr', both);
  }
  for (const i of marks) { const [x, y] = ctr(i); b += `<circle class="mark" cx="${x}" cy="${y}" r="11"/>`; }
  const W = 2 * o + 3 * C;
  return `<svg class="cube top" viewBox="0 0 ${W} ${W}" role="img"${title ? ` aria-label="${title}"` : ''}>${b}</svg>`;
}

/* ---------- notation diagrams ---------- */
const hl = (face, cells) => [...'nnnnnnnnn'].map((c, i) => (cells.includes(i) ? 'h' : c)).join('');
const col = c => [c, c + 3, c + 6], row = r => [r * 3, r * 3 + 1, r * 3 + 2];
const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const MOVES = {
  R: { U: hl('U', col(2)), F: hl('F', col(2)), R: hl('R', ALL), a: [[2.5, 0.35, 3], [2.5, 2.65, 3]], t: 'Right face' },
  L: { U: hl('U', col(0)), F: hl('F', col(0)), a: [[0.5, 2.65, 3], [0.5, 0.35, 3]], t: 'Left face' },
  U: { U: hl('U', ALL), F: hl('F', row(0)), R: hl('R', row(0)), a: [[2.65, 2.5, 3], [0.35, 2.5, 3]], t: 'Up (top) face' },
  D: { F: hl('F', row(2)), R: hl('R', row(2)), a: [[0.35, 0.5, 3], [2.65, 0.5, 3]], t: 'Down (bottom) face' },
  F: { U: hl('U', row(2)), F: hl('F', ALL), R: hl('R', col(0)), a: arc('F', 1.5, 1.5, 1.05, 250, 1, 200), t: 'Front face' },
  B: { U: hl('U', row(0)), R: hl('R', col(2)), a: [[2.65, 3, 0.5], [0.35, 3, 0.5]], t: 'Back face' },
  M: { U: hl('U', col(1)), F: hl('F', col(1)), a: [[1.5, 2.65, 3], [1.5, 0.35, 3]], t: 'Middle slice (turns like L)' },
  E: { F: hl('F', row(1)), R: hl('R', row(1)), a: [[0.35, 1.5, 3], [2.65, 1.5, 3]], t: 'Equator slice (turns like D)' },
  S: { U: hl('U', row(1)), R: hl('R', col(1)), a: [[0.35, 3, 1.5], [2.65, 3, 1.5]], t: 'Standing slice (turns like F)' },
};
const moveFig = m => {
  const d = MOVES[m];
  return `<figure class="move">${iso({ U: d.U, F: d.F, R: d.R, extra: arrow3(d.a), title: `${m}: ${d.t}` })}<figcaption><kbd>${m}</kbd><span>${d.t}</span></figcaption></figure>`;
};

/* ---------- mini move diagrams (under each move in a sequence) ---------- */
// Each distinct move is drawn once as an SVG <symbol>; every occurrence just <use>s it.
const miniDefs = new Map();
function miniMove(m) {
  const d = MOVES[m[0]];
  if (!d) return '';
  const prime = m.includes("'"), half = m.includes('2');
  const id = `mv-${m[0]}${prime ? 'p' : ''}${half ? '2' : ''}`;
  if (!miniDefs.has(id)) {
    const svg = iso({ U: d.U, F: d.F, R: d.R, extra: arrow3(prime ? [...d.a].reverse() : d.a, 'arr mini-arr', half) });
    const [, vb, inner] = svg.match(/^<svg[^>]*viewBox="([^"]*)"[^>]*>([\s\S]*)<\/svg>$/);
    miniDefs.set(id, { vb, sym: `<symbol id="${id}" viewBox="${vb}">${inner}</symbol>` });
  }
  const [, , w, h] = miniDefs.get(id).vb.split(' ');
  return `<svg class="mini" viewBox="0 0 ${w} ${h}" aria-hidden="true"><use href="#${id}"/></svg>`;
}

/* ---------- picture-cube center markers ---------- */
// U face: "clockwise seen from above"; F face: clockwise seen from the front.
const ctrArc = (f, deg, dir) => arrow3(arc(f, 1.5, 1.5, 0.62, deg, dir, dir > 0 ? 200 : 340), 'arr ctr');

/* ---------- page ---------- */
const fig = (svg, cap) => `<figure>${svg}${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;

/* ---------- print styles ---------- */
// Also applied on screen under html.paginating, so goldfish pages can be placed by measuring the print layout.
const PRINT_CSS = `
  :root,:root[data-theme]{--bg:#fff;--fg:#000;--muted:#333;--rule:#999;--card:#fff;--kbd-bg:#fff;--kbd-bd:#000;--edge:#000;--arrow:#000;
    --x:url(#hatch);--n:#fff;--h:#9a9a9a}
  body:not(.print-color){--W:#fff;--Y:#c4c4c4;--R:#fff;--O:#fff;--B:#fff;--G:#fff;
    --W-ink:#000;--Y-ink:#000;--R-ink:#000;--O-ink:#000;--B-ink:#000;--G-ink:#000}
  body.print-color{print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .symg{stroke-width:1.4}
  body{font-size:10.5pt;line-height:1.4;background:#fff;color:#000}
  main{max-width:none;padding:0}
  p,li{max-width:none}
  p kbd,li kbd,.note kbd{font-size:9.5pt}
  .tools,nav.toc,.screen-only{display:none!important}
  header.top{padding-top:0}
  a{color:#000;text-decoration:none}
  h2{break-after:avoid;margin-top:1.4rem;border-top:1.5px solid #000}
  h3,h4,.goal{break-after:avoid}
  .case,.algbox,figure,.figs,.note,table.cheat tr{break-inside:avoid}
  .lbl{display:inline}
  .s-x{fill:url(#hatch)}
  .case{border-color:#000}
  .algbox{border-color:#000}
  kbd{border-bottom-width:1.5px;font-size:11pt}
  .cube.iso{width:112px}.cube.top{width:110px}.move .cube.iso{width:88px}
  .case.pic .cube.iso{width:150px}
  .mini{width:2.5rem}
  /* The cheat sheet leaves out move diagrams in every print, to keep it to one page. */
  table.cheat .mini{display:none!important}
  body.show-moves table.cheat .alg{gap:.3rem;align-items:center}
  figcaption{color:#000}
  .pagebreak{break-before:page}
  #cheat{break-before:page}
  body.cheat-only main > :not(#cheat){display:none!important}
  body.cheat-only #cheat{break-before:auto}
  body.goldfish-on .goldfish{display:block;break-before:page}
  /* Breaks go before elements only: Firefox doesn't merge a break-after with the next break-before. */
  .gf-break{break-before:page}
  .goldfish .move .cube.iso{width:120px}`;
// Prefix every selector with html.paginating (:root becomes html.paginating itself).
const PAGINATING_CSS = PRINT_CSS.replace(/([^{}]+)\{/g, (m, sel) => sel.split(',').map(x => {
  x = x.trim();
  return x.startsWith(':root') ? 'html.paginating' + x.slice(5) : 'html.paginating ' + x;
}).join(',') + '{') +
  // The printable width of the chosen paper, set by the goldfish script.
  '\nhtml.paginating main{width:var(--gf-width);max-width:none;margin:0;padding:0}';

// Step 3+ orientation: yellow on top, green in front, orange on the right (red on the left)
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Rubik's Cube Beginner's Method</title>
<meta name="description" content="Solve a 3×3 Rubik's Cube layer by layer in seven steps, plus how to fix the centers on a picture cube. Works offline and prints cleanly in black and white.">
<meta name="theme-color" content="#1d2433">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<style>
:root{
  --bg:#fbfaf7; --fg:#1b1f27; --muted:#5b6270; --rule:#d9d6cf; --card:#fff; --accent:#1f5fbf;
  --kbd-bg:#fff; --kbd-bd:#b9bfca;
  --W:#ffffff; --Y:#ffd500; --R:#c8102e; --O:#ff6a13; --B:#0046ad; --G:#009b48;
  --W-ink:#000; --Y-ink:#000; --R-ink:#fff; --O-ink:#000; --B-ink:#fff; --G-ink:#fff;
  --x:#9aa1ab; --n:#e9e7e2; --h:#7aa7e8; --edge:#1b1f27; --arrow:#c2185b;
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    --bg:#14171c; --fg:#e8e6e1; --muted:#a3a9b4; --rule:#2c313a; --card:#1b1f26; --accent:#7fb0ff;
    --kbd-bg:#232832; --kbd-bd:#4a5160; --x:#5c636e; --n:#3a404b; --h:#4f7fd0; --edge:#000; --arrow:#ff6aa8;
  }
}
:root[data-theme="dark"]{
  --bg:#14171c; --fg:#e8e6e1; --muted:#a3a9b4; --rule:#2c313a; --card:#1b1f26; --accent:#7fb0ff;
  --kbd-bg:#232832; --kbd-bd:#4a5160; --x:#5c636e; --n:#3a404b; --h:#4f7fd0; --edge:#000; --arrow:#ff6aa8;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--fg);
  font:17px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
main{max-width:46rem;margin:0 auto;padding:0 16px 4rem}
header.top{padding:2.2rem 0 1rem;border-bottom:2px solid var(--fg);margin-bottom:1.5rem}
h1{font-size:clamp(1.7rem,5vw,2.4rem);line-height:1.15;margin:0 0 .4rem;letter-spacing:-.01em}
.sub{color:var(--muted);margin:0}
h2{font-size:1.45rem;margin:2.6rem 0 .6rem;padding-top:.6rem;border-top:1px solid var(--rule);line-height:1.25}
h2 .n{display:inline-grid;place-items:center;width:1.7em;height:1.7em;border:2px solid currentColor;border-radius:50%;
  font-size:.8em;margin-right:.45em;vertical-align:.1em}
h3{font-size:1.1rem;margin:1.6rem 0 .4rem}
p,li{max-width:40em}
a{color:var(--accent)}
.goal{font-weight:600}
.tools{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0 0}
button{font:inherit;font-size:.92rem;padding:.45rem .9rem;border:1.5px solid var(--fg);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
button:hover{background:var(--fg);color:var(--bg)}
nav.toc{background:var(--card);border:1px solid var(--rule);border-radius:8px;padding:.8rem 1rem;margin:1rem 0}
nav.toc ol{margin:.2rem 0;padding-left:1.4rem;columns:2 14rem;column-gap:2rem}
nav.toc li{break-inside:avoid}
.alg{display:inline-flex;flex-wrap:wrap;gap:.3rem;align-items:center;margin:.15rem 0;vertical-align:middle}
kbd{font:600 1.02rem/1 ui-monospace,"SF Mono",Menlo,Consolas,monospace;min-width:2.1em;text-align:center;
  padding:.35em .45em;border:1.5px solid var(--kbd-bd);border-bottom-width:3px;border-radius:5px;background:var(--kbd-bg);color:var(--fg)}
p kbd,li kbd,.note kbd{font-size:.86em;padding:.12em .35em;border-bottom-width:1.5px;min-width:1.7em}
.mv{display:inline-flex;flex-direction:column;align-items:center;gap:.2rem}
.mini{display:none;width:3.4rem;height:auto}
body.show-moves .mini{display:block}
body.show-moves .alg{gap:.45rem;align-items:flex-start}
body.show-moves .rep{align-self:center}
.arr.mini-arr{stroke-width:4.5}
.rep{font-weight:600;color:var(--muted);margin-left:.2rem}
.algbox{background:var(--card);border:1px solid var(--rule);border-left:4px solid var(--fg);border-radius:6px;padding:.7rem .9rem;margin:.8rem 0}
.algbox .what{display:block;font-size:.9rem;color:var(--muted);margin-bottom:.35rem}
.figs{display:flex;flex-wrap:wrap;gap:1rem 1.4rem;margin:1rem 0;align-items:flex-start}
figure{margin:0;text-align:center}
figcaption{font-size:.86rem;color:var(--muted);max-width:11rem;margin:.3rem auto 0;line-height:1.35}
.cube{display:block;margin:0 auto}
.cube.iso{width:132px;height:auto}
.case.pic .cube.iso{width:190px}
.cube.top{width:124px;height:auto}
.move .cube.iso{width:104px}
.move figcaption{display:flex;flex-direction:column;align-items:center;gap:.25rem}
.notation{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:1.1rem .6rem;margin:1rem 0}
.case{display:grid;grid-template-columns:auto 1fr;gap:.4rem 1.2rem;align-items:center;background:var(--card);
  border:1px solid var(--rule);border-radius:8px;padding:.8rem;margin:.8rem 0}
.case h4{margin:0 0 .2rem;font-size:1rem}
.case p{margin:.2rem 0}
@media (max-width:30rem){.case{grid-template-columns:1fr}.case>figure{justify-self:center}}
.note{border:1.5px dashed var(--rule);border-radius:8px;padding:.6rem .9rem;margin:1rem 0;font-size:.95rem}
.note strong:first-child{margin-right:.2rem}
table.cheat{width:100%;border-collapse:collapse;margin:.6rem 0;font-size:.95rem}
table.cheat th,table.cheat td{border:1px solid var(--rule);padding:.45rem .5rem;text-align:left;vertical-align:top}
table.cheat th{background:var(--card)}
table.cheat td:first-child{white-space:nowrap;font-weight:600}
table.cheat kbd{font-size:.9rem}
.goldfish{display:none}
.goldfish h2{margin-top:0}
.goldfish .notation{grid-template-columns:repeat(4,1fr);gap:1.4rem .6rem;margin:1.2rem 0}
.goldfish .turns{display:flex;justify-content:center;gap:3rem;margin:1.4rem 0}
.goldfish .mini{display:block;width:84px}
footer{margin-top:3rem;padding-top:1rem;border-top:1px solid var(--rule);font-size:.85rem;color:var(--muted)}

/* diagram parts */
.s{stroke:var(--edge);stroke-width:1.3;stroke-linejoin:round}
.s-W{fill:var(--W)}.s-Y{fill:var(--Y)}.s-R{fill:var(--R)}.s-O{fill:var(--O)}.s-B{fill:var(--B)}.s-G{fill:var(--G)}
.s-x{fill:var(--x)}.s-n{fill:var(--n)}.s-h{fill:var(--h)}
.lbl{display:none;font:700 10px/1 system-ui,sans-serif;text-anchor:middle;fill:#000}
.lbl.sm{font-size:7px}
.lbl-W{fill:var(--W-ink)}.lbl-Y{fill:var(--Y-ink)}.lbl-R{fill:var(--R-ink)}.lbl-O{fill:var(--O-ink)}.lbl-B{fill:var(--B-ink)}.lbl-G{fill:var(--G-ink)}
.sym{display:none;pointer-events:none}
body.marks-sym .sym,.legend .sym{display:inline}
body.marks-sym .lbl{display:none!important}
body.marks-none .lbl{display:none!important}
.symg{fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.symg *{vector-effect:non-scaling-stroke}
.ink-W{stroke:var(--W-ink)}.ink-Y{stroke:var(--Y-ink)}.ink-R{stroke:var(--R-ink)}.ink-O{stroke:var(--O-ink)}.ink-B{stroke:var(--B-ink)}.ink-G{stroke:var(--G-ink)}
.symg .dot{stroke:none;fill:var(--W-ink)}
.when-sym,.when-none{display:none}
body.marks-sym .when-sym,body.marks-none .when-none{display:inline}
body.marks-sym ul.when-sym{display:flex}
body.marks-sym p.when-sym{display:block}
.color-only{display:none}
body.print-color .color-only{display:inline}
body.print-color .bw-only{display:none}
body.marks-sym .when-letters,body.marks-none .when-letters{display:none}

/* options panel */
details.options{background:var(--card);border:1px solid var(--rule);border-radius:8px;padding:.6rem 1rem;margin:1rem 0}
details.options summary{cursor:pointer;font-weight:600}
.opt-group{border:0;margin:.8rem 0 0;padding:0}
.opt-group legend{font-weight:600;font-size:.95rem;padding:0;margin-bottom:.4rem}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:.5rem .8rem}
.swatch{display:flex;align-items:center;gap:.45rem}
.swatch input[type=text]{flex:1;min-width:0;font:inherit;font-size:.95rem;padding:.3rem .45rem;border:1px solid var(--rule);border-radius:5px;background:var(--bg);color:var(--fg)}
.swatches input[type=color]{width:2.4rem;height:2rem;padding:0;border:1px solid var(--rule);border-radius:5px;background:none;cursor:pointer}
.radios label,.check{display:flex;align-items:flex-start;gap:.5rem;margin:.3rem 0;font-size:.95rem}
.radios input,.check input{margin-top:.3rem}
.legend{display:flex;flex-wrap:wrap;gap:.7rem 1rem;margin:.5rem 0 0;padding:0;list-style:none;font-size:.9rem}
.legend li{display:flex;align-items:center;gap:.35rem}
.legend svg{width:28px;height:28px}
.legend .rot{font-size:.8rem;padding:.15rem .45rem;margin-left:.1rem;white-space:nowrap}
.hint{font-size:.88rem;color:var(--muted);margin:.4rem 0 .2rem}
.page-opts{display:flex;flex-wrap:wrap;gap:.2rem 1.4rem;margin:.1rem 0 .2rem 1.6rem;font-size:.95rem}
p.page-opts{display:block;margin-top:.2rem}
.page-opts label{white-space:nowrap;margin-left:.4rem}
body:not(.goldfish-on):not(.booklet-on) .page-opts{display:none}
.arr{fill:none;stroke:var(--arrow);stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.arr-h{fill:var(--arrow)}
.arr.ctr{stroke-width:2.6}
.mark{fill:none;stroke:var(--arrow);stroke-width:2.5;stroke-dasharray:3 2.5}

/* ---------- print: black & white ---------- */
@page{margin:14mm 13mm}
@media print{
${PRINT_CSS}
}
/* Built just before printing. Kept off-screen rather than display:none and laid out at once: Firefox
   prints move diagrams (SVG <use>) only if they were laid out before it copied the page. */
#booklet-sheets{position:absolute;top:0;left:-10000px}
@media print{
  body.booklet-print main{display:none!important}
  body.booklet-print #booklet-sheets{position:static}
  .bk-sheet{display:flex;height:var(--bk-h);overflow:hidden;break-after:page}
  .bk-sheet:last-child{break-after:auto}
  .bk-page{flex:none;width:var(--bk-w);height:var(--bk-h);overflow:hidden}
  .bk-page:first-child{padding-right:var(--bk-gutter)}
  .bk-page:last-child{padding-left:var(--bk-gutter)}
  /* Each page is laid out at the full page width, then shrunk to fit its half of the sheet. */
  .bk-body{width:var(--gf-width);zoom:var(--bk-zoom)}
  .bk-body > :first-child,.bk-body > :first-child > :first-child{margin-top:0}
  #booklet-sheets *{break-before:auto!important;break-after:auto!important}
}
${PAGINATING_CSS}
</style>
</head>
<body>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="5" height="5" fill="#fff"/><line x1="0" y1="0" x2="0" y2="5" stroke="#000" stroke-width="1.4"/></pattern>
  ${symbolDefs}
  <!--MINI-MOVE-DEFS-->
</defs></svg>
<main>
<header class="top">
  <h1>Solving the Rubik's Cube: the Beginner's Method</h1>
  <p class="sub">Seven steps, layer by layer, with eight short move sequences. Includes how to fix the centers on a picture cube.</p>
  <div class="tools">
    <button type="button" onclick="window.print()">Print the guide</button>
    <button type="button" id="print-cheat">Print the one-page cheat sheet</button>
  </div>
</header>

<details class="options screen-only" id="options">
  <summary>Options: colors, picture-cube symbols, printing</summary>
  <fieldset class="opt-group"><legend>Sticker colors and names</legend>
    <div class="swatches">${COLORS.map(([c, name, hex]) =>
      `<div class="swatch"><input type="color" data-color="${c}" value="${hex}" aria-label="Color for ${name.toLowerCase()} stickers"><input type="text" data-name="${c}" value="${name}" maxlength="20" autocomplete="off" aria-label="Name for ${name.toLowerCase()} stickers"></div>`).join('')}</div>
    <p style="margin:.5rem 0 0"><button type="button" id="reset-colors">Reset colors and names</button></p>
  </fieldset>
  <fieldset class="opt-group"><legend>Sticker marks</legend>
    <div class="radios">
      <label><input type="radio" name="marks" value="letters" checked> <span><b>Letters on printouts</b>: ${COLORS.map(([c]) => `<span class="ab" data-c="${c}">${c}</span>`).join(', ')}. Plain colors on screen.</span></label>
      <label><input type="radio" name="marks" value="sym"> <span><b>Picture-cube symbols</b>, on screen and in print:</span></label>
    </div>
    <ul class="legend">${COLORS.map(([c, name]) => `<li>${legendSwatch(c)}${name}<button type="button" class="rot" data-rot="${c}" aria-label="Rotate the ${name.toLowerCase()} symbol 90 degrees">↻ <span>0°</span></button></li>`).join('')}</ul>
    <p class="hint">Use ↻ to turn a symbol 90° until it matches your cube's "right way up". Every diagram then uses that orientation.</p>
    <div class="radios"><label><input type="radio" name="marks" value="none"> <span><b>No marks</b>: colors only.</span></label></div>
  </fieldset>
  <fieldset class="opt-group"><legend>Move diagrams</legend>
    <label class="check"><input type="checkbox" id="show-moves"> <span>Show a small diagram under each move in the sequences, like the ones in "Reading the moves". Not shown on the printed cheat sheet, to keep it to one page.</span></label>
  </fieldset>
  <fieldset class="opt-group"><legend>Printing</legend>
    <label class="check"><input type="checkbox" id="goldfish"> <span><b>Goldfish pages</b>: when printing the guide, keep pages 1 to 3 as the guide, then make every even page from page 4 up to the cheat sheet a reminder of what the move letters mean, so it sits on the back of each sheet (double-sided) or facing each page (in a binder). Works with or without move diagrams.</span></label>
    <label class="check"><input type="checkbox" id="booklet"> <span><b>Booklet</b>: shrink each page to about 60% and print two side by side on each landscape sheet, in the order that lets the stack fold in half into a booklet. Print double-sided, flipping on the short edge, then fold. Blank pages are added at the end to make a multiple of 4. With goldfish pages too, each reminder faces a page of the guide.</span></label>
    <div class="page-opts">
      <span>Paper: <label><input type="radio" name="paper" value="letter"> Letter</label> <label><input type="radio" name="paper" value="a4"> A4</label></span>
      <span>Margins: <label><input type="radio" name="margins" value="standard"> Standard (½ inch)</label> <label><input type="radio" name="margins" value="narrow"> Narrow (¼ inch)</label></span>
    </div>
    <p class="hint page-opts">Goldfish pages and booklets are planned for this paper and these margins at 100% scale. The print dialog starts with them; if you change the paper, margins or scale there, change them here too.</p>
    <label class="check"><input type="checkbox" id="print-color"> <span>Print in color. Leave this off for black-and-white printers; yellow then prints as gray.</span></label>
  </fieldset>
</details>

<nav class="toc" aria-label="Contents"><ol>
  <li><a href="#basics">Cube basics</a></li>
  <li><a href="#notation">Reading the moves</a></li>
  <li><a href="#s1">White cross</a></li>
  <li><a href="#s2">White corners</a></li>
  <li><a href="#s3">Middle layer</a></li>
  <li><a href="#s4">Yellow cross</a></li>
  <li><a href="#s5">Yellow edges</a></li>
  <li><a href="#s6">Position yellow corners</a></li>
  <li><a href="#s7">Orient yellow corners</a></li>
  <li><a href="#picture">Picture cube centers</a></li>
  <li><a href="#cheat">Cheat sheet</a></li>
</ol></nav>

<section id="basics">
<h2>Cube basics</h2>
<p>A 3×3 cube has three kinds of pieces:</p>
<ul>
  <li><b>Centers</b> (1 sticker): six of them, and they never move relative to each other. The center tells you the color of its whole face. White is always opposite yellow.</li>
  <li><b>Edges</b> (2 stickers): twelve pieces between the corners.</li>
  <li><b>Corners</b> (3 stickers): eight pieces.</li>
</ul>
<p>An edge or corner can be in the right place but turned the wrong way. Each step below says whether it puts pieces in place, turns them the right way, or both.</p>
<div class="note"><strong>In the printed diagrams</strong> <span class="when-letters">each sticker carries a letter: ${COLORS.map(([c, name]) => `<b class="ab" data-c="${c}">${c}</b> = ${name.toLowerCase()}`).join(', ')}.</span><span class="when-sym">each sticker carries a symbol:</span><span class="when-none">stickers are told apart by color only.</span>
<ul class="legend when-sym">${COLORS.map(([c, name]) => `<li>${legendSwatch(c)}${name}</li>`).join('')}</ul>
<span class="bw-only">Yellow stickers are shaded gray, and </span><span class="color-only">H</span><span class="bw-only">h</span>atched stickers <svg width="14" height="14" style="vertical-align:-2px"><rect x="1" y="1" width="12" height="12" class="s s-x"/></svg> can be any color. Arrows show where pieces go.</div>
</section>

<section id="notation">
<h2>Reading the moves</h2>
<p>Hold the cube with one face toward you. Each letter names a face to turn a quarter turn <b>clockwise, as if you were looking straight at that face</b>.</p>
<div class="notation">${['R', 'L', 'U', 'D', 'F'].map(moveFig).join('')}</div>
<ul>
  <li>A letter with an apostrophe, like <kbd>R'</kbd>, means turn that face a quarter turn <b>counter-clockwise</b>.</li>
  <li>A letter with a 2, like <kbd>U2</kbd>, means turn it twice (a half turn). The direction doesn't matter.</li>
  <li>Keep the cube in the same position for the whole sequence. Only the named face moves.</li>
</ul>
<div class="note"><strong>Tip:</strong> <kbd>L</kbd> and <kbd>R</kbd> turn in opposite directions when you look at the front: <kbd>R</kbd> moves the front stickers up, <kbd>L</kbd> moves them down. The same goes for <kbd>U</kbd> and <kbd>D</kbd>.</div>
</section>

<section id="s1">
<h2><span class="n">1</span>White cross</h2>
<p class="goal">Goal: a white cross on top, with each white edge's other color matching the center below it.</p>
<div class="figs">${fig(iso({ U: 'xWx WWW xWx', F: 'xGx xGx xxx', R: 'xRx xRx xxx' }), 'The finished cross. Each side shows an upside-down T.')}</div>
<p>Hold the cube with the <b>white center on top</b>. Bring the four white edges up one at a time. Most of this step works without memorized moves, so try it on your own first. If an edge won't cooperate, use these cases, holding the cube so the edge's other color matches the <b>front</b> center:</p>
<div class="case">${fig(iso({ U: 'xWx WWW xxx', F: 'xxx xGx xGx', R: 'xRx xRx xxx' }))}
<div><h4>White sticker facing down, edge on the bottom</h4>
<p>Turn the bottom layer until the edge is under its matching center, then turn that face twice:</p>${alg('F2')}</div></div>
<div class="case">${fig(iso({ U: 'xWx WWW xxx', F: 'xxx xGx xWx', R: 'xRx xRx xxx' }))}
<div><h4>White sticker facing out, edge on the bottom</h4>
<p>Turn the bottom layer until the edge is at the front with white facing you and its other color (on the bottom) matching the front center. Then:</p>${alg("D R F' R'")}</div></div>
<div class="case">${fig(iso({ U: 'xWx WWW xGx', F: 'xWx xGx xxx', R: 'xRx xRx xxx' }))}
<div><h4>In the right spot but flipped</h4>
<p>White faces out instead of up:</p>${alg("F U' R U")}</div></div>
<p><b>Edge in the middle layer?</b> Turn the side face it's on so the edge drops into the bottom layer, turn the bottom layer once to move it aside, then turn the side face back. That puts back any white edge you knocked out, and now the edge is one of the bottom-layer cases.</p>
</section>

<section id="s2">
<h2><span class="n">2</span>White corners</h2>
<p class="goal">Goal: the whole white face done, and the top row of every side matching its center.</p>
<div class="figs">${fig(iso({ U: 'WWW WWW WWW', F: 'GGG xGx xxx', R: 'RRR xRx xxx' }), 'First layer solved')}</div>
<div class="note"><strong>Before you start:</strong> the sequence below briefly knocks pieces out of the white layer, so the cube looks messy between repeats. That's expected. Keep going; everything comes back once the corner is in place.</div>
<p>Keep <b>white on top</b>. Find a white corner in the bottom layer. Its three colors tell you where it belongs: between the two side centers of its other colors.</p>
<ol>
  <li>Turn the bottom layer until the corner sits directly <b>below</b> its spot.</li>
  <li>Turn the whole cube so that spot is at the <b>front-right-top</b>, with the corner just under it.</li>
  <li>Repeat this until the corner is in place with white on top. That takes 1, 3 or 5 repeats.</li>
</ol>
<div class="case">${fig(iso({ U: 'WWW WWW WWx', F: 'GGx xGx xxW', R: 'xRR xRx Oxx' }))}
<div><h4>Corner below its spot</h4>${alg("R' D' R D", '× 1, 3 or 5')}</div></div>
<p><b>White corner already on top but in the wrong spot or twisted?</b> Hold it at the front-right-top and do <kbd>R'</kbd><kbd>D'</kbd><kbd>R</kbd><kbd>D</kbd> once. That drops it into the bottom layer, and you can then insert it as above.</p>
</section>

<section id="s3">
<h2><span class="n">3</span>Middle layer</h2>
<p class="goal">Goal: the first two layers solved.</p>
<p><b>Turn the cube over</b> so white is on the bottom and yellow is on top. From now on, yellow stays on top.</p>
<div class="figs">${fig(iso({ U: 'xxx xYx xxx', F: 'GGG GGG GGG', R: 'OOO OOO OOO' }), 'Two layers solved (top layer not yet)')}</div>
<p>Look for an edge in the <b>top layer with no yellow</b> on it. Turn the top layer until its front sticker matches the front center, making an upside-down T. Then check the color on top of that edge:</p>
<div class="case">${fig(iso({ U: 'xxx xYx xOx', F: 'xGx xGx GGG', R: 'xxx xOx OOO' }))}
<div><h4>Top color matches the right center: move it right</h4>${alg("U R U' R' U' F' U F")}</div></div>
<div class="case">${fig(iso({ U: 'xxx xYx xRx', F: 'xGx xGx GGG', R: 'xxx xOx OOO' }))}
<div><h4>Top color matches the left center: move it left</h4>${alg("U' L' U L U F U' F'")}</div></div>
<p><b>No usable edge on top?</b> An edge is stuck in the middle layer, in the wrong slot or flipped. Hold the cube with it at the front-right and do the "move it right" sequence once, using any top edge. That swaps it out to the top layer, and you can insert it properly.</p>
</section>

<section id="s4">
<h2><span class="n">4</span>Yellow cross</h2>
<p class="goal">Goal: a yellow cross on top. The edges don't need to match the sides yet.</p>
<p>Ignore the corners and look only at the yellow <b>edges</b> on top. You will see one of four patterns. Hold the cube exactly as pictured and use:</p>
<div class="algbox"><span class="what">Yellow cross sequence</span>${alg("F R U R' U' F'")}</div>
<div class="figs">
${fig(top({ U: 'xxx xYx xxx' }), '<b>Dot:</b> do it once; you get an L. Then continue as for the L.')}
${fig(top({ U: 'xYx YYx xxx' }), '<b>L:</b> hold the L at the back-left as shown. Do it twice.')}
${fig(top({ U: 'xxx YYY xxx' }), '<b>Line:</b> hold it left-to-right. Do it once.')}
${fig(top({ U: 'xYx YYY xYx' }), '<b>Cross:</b> done; go to step 5.')}
</div>
</section>

<section id="s5">
<h2><span class="n">5</span>Yellow edges</h2>
<p class="goal">Goal: each yellow edge's side color matches the center below it.</p>
<p>Turn the top layer until at least two edges match their side centers. (The corners may still be wrong; ignore them.)</p>
<div class="case">${fig(top({ U: 'xYx YYY xYx', B: 'xBx', R: 'xOx', F: 'xRx', L: 'xGx', arrows: [[7, 3, true]] }))}
<div><h4>Two matching edges next to each other</h4>
<p>Hold the cube so the matching ones are at the <b>back</b> and <b>right</b>. This swaps the front and left edges:</p>${alg("R U R' U R U2 R' U")}</div></div>
<p><b>Two matching edges opposite each other</b> (front and back, or left and right)? Do the sequence once from any side. Then turn the top layer to find two that match next to each other, and use the case above.</p>
</section>

<section id="s6">
<h2><span class="n">6</span>Position the yellow corners</h2>
<p class="goal">Goal: every corner in its correct spot. It can still be twisted.</p>
<p>A corner is in the right spot if its three colors match the three centers it touches, in any orientation. Find one that is.</p>
<div class="case">${fig(top({ U: 'xYx YYY xYx', arrows: [[0, 6], [6, 2], [2, 0]], marks: [8] }))}
<div><h4>One corner correct</h4>
<p>Hold it at the <b>front-right-top</b> (circled) and do this. It cycles the other three corners:</p>${alg("U R U' L' U R' U' L")}
<p>Not done yet? Do it once more.</p></div></div>
<p><b>No corner in the right spot?</b> Do the sequence once from any position. Then one corner will be correct.</p>
</section>

<section id="s7">
<h2><span class="n">7</span>Orient the yellow corners</h2>
<p class="goal">Goal: the solved cube.</p>
<div class="note"><strong>Before you start:</strong> this step makes the cube look worse before it gets better. Partway through, the lower two layers look scrambled and the top layer is turned out of line. That's expected. Everything falls back into place once every corner is done. Always finish each set of four moves, including the last <kbd>D</kbd>, before checking a corner.</div>
<p>Hold the cube with yellow on top. Pick one side to be your <b>front face</b>: a side whose <b>front-right-top</b> corner doesn't have yellow facing up yet. Note the color of its center. <b>That side stays your front face until the cube is solved.</b> Don't turn the whole cube at any point in this step. (If every corner already has yellow on top, skip to the last instruction below.)</p>
<div class="case">${fig(iso({ U: 'xYx YYY xYx', F: 'xxx GGG GGG', R: 'Yxx OOO OOO' }))}
<div><h4>Twisted corner at the front-right-top</h4>
<p>Repeat until yellow faces up on the corner at the front-right-top (2 or 4 times):</p>${alg("R' D' R D", '× 2 or 4')}</div></div>
<ol>
  <li>When that corner is done, turn <b>only the top layer</b> (<kbd>U</kbd>) to bring the next unsolved corner to the front-right-top. Your front face stays the same: don't turn the whole cube.<br>
  Yes, this is unusual: turning just the top layer moves the top pieces onto the wrong sides, so the cube looks even less solved. That's expected and temporary, and the sequence depends on it. It only works if the front face never changes.</li>
  <li>Repeat <kbd>R'</kbd><kbd>D'</kbd><kbd>R</kbd><kbd>D</kbd> on it until yellow faces up.</li>
  <li>When all four are done, turn the top layer until its sides line up with the centers. The cube is solved.</li>
</ol>
</section>

<section id="picture" class="pagebreak">
<h2>Picture cube centers</h2>
<p>On a picture cube (or a cube with logos or text on the centers), the centers have a "right way up". The beginner's method can leave some centers turned. For example, step 5 turns the top center a quarter turn. Solve the cube normally first, then fix the centers with the sequences below.</p>
<p>The quarter-turn fix uses two <b>middle-slice</b> moves. Each turns the middle layer between two faces:</p>
<div class="notation">${['M', 'E'].map(moveFig).join('')}</div>
<p>As before, <kbd>M'</kbd> means the opposite direction. Turn just the middle layer, holding both outer faces still.</p>

<h3>Two centers a quarter turn off</h3>
<p>Quarter-turned centers always come in pairs, one off clockwise and one counter-clockwise. You can't fix one by itself. Turn the whole cube so the two wrong centers are on the <b>left</b> and <b>top</b>.</p>
<p class="when-sym">The diagrams show each center as it looks <b>before</b> the fix. The arrows show which way the sequence turns it. Edge and corner stickers show the "right way up" you chose in Options.</p>
<div class="case pic">${fig(iso({ U: 'YYYYYYYYY', F: 'RRRRRRRRR', L: 'BBBBBBBBB', twist: { U: 90, L: -90 }, extra: () => ctrArc('U', 270, -1) + ctrArc('L', 270, 1) }))}
<div><h4>Left center clockwise, top center counter-clockwise</h4>${alg("M E M' U M E' M' U'")}
<p>"Clockwise" means as you look straight at that face. For the top, look down at it from above.</p></div></div>
<div class="case pic">${fig(iso({ U: 'YYYYYYYYY', F: 'RRRRRRRRR', L: 'BBBBBBBBB', twist: { U: -90, L: 90 }, extra: () => ctrArc('U', 270, 1) + ctrArc('L', 270, -1) }))}
<div><h4>Left center counter-clockwise, top center clockwise</h4>
<p>The same moves, reversed:</p>${alg("U M E M' U' M E' M'")}</div></div>
<p><b>The two off-centers are opposite each other</b>, like top and bottom? Fix them in two goes using any side center as a helper. Fix the first center together with the helper, which knocks the helper out of line. Then fix the helper together with the second center.</p>

<h3>One center upside down (half turn)</h3>
<div class="case pic">${fig(iso({ U: 'YYYYYYYYY', F: 'RRRRRRRRR', R: 'GGGGGGGGG', twist: { U: 180 }, extra: ctrArc('U', 300, 1) }))}
<div><h4>Turn the top center 180°</h4>
<p>Put that center on top. This uses only face turns (<kbd>U2</kbd> is the same as <kbd>U'</kbd><kbd>U'</kbd>):</p>${alg("U R L U2 R' L' U R L U2 R' L'")}
<p>An easy-to-remember alternative (longer):</p>${alg("R U R' U", '× 5')}</div></div>
<p>If several centers are upside down, put each on top in turn and repeat.</p>
<div class="note"><strong>Shape mods:</strong> the same sequences work on cubes like the Fisher, Windmill and Axis cubes, whose centers have a "right way up" too.</div>
</section>

<section id="cheat">
<h2>Cheat sheet</h2>
<p style="margin:.2rem 0 .4rem">Letter = turn that face ¼ clockwise as you look at it. <kbd>'</kbd> = counter-clockwise, <kbd>2</kbd> = half turn.</p>
<table class="cheat">
<tr><th>Step</th><th>Hold</th><th>Do</th></tr>
<tr><td>1 White cross</td><td>White on top</td><td>Mostly intuitive. Edge on bottom, white down: <kbd>F2</kbd>. White facing you on bottom: ${alg("D R F' R'")} Flipped on top: ${alg("F U' R U")}</td></tr>
<tr><td>2 White corners</td><td>White on top; corner below its spot at front-right</td><td>${alg("R' D' R D", '× 1, 3 or 5')}</td></tr>
<tr><td>3 Middle layer</td><td>Yellow on top; edge forms a T at the front</td><td>To the right: ${alg("U R U' R' U' F' U F")}<br>To the left: ${alg("U' L' U L U F U' F'")}</td></tr>
<tr><td>4 Yellow cross</td><td>L at back-left; line left-to-right</td><td>${alg("F R U R' U' F'")} dot 3×, L 2×, line 1×</td></tr>
<tr><td>5 Yellow edges</td><td>Matching edges at back and right</td><td>${alg("R U R' U R U2 R' U")} (swaps front and left)</td></tr>
<tr><td>6 Corner spots</td><td>Correct corner at front-right-top</td><td>${alg("U R U' L' U R' U' L")} once or twice</td></tr>
<tr><td>7 Twist corners</td><td>Unsolved corner at front-right-top; then turn only <kbd>U</kbd></td><td>${alg("R' D' R D", '× 2 or 4')} per corner</td></tr>
<tr><td>Picture: ¼ pair</td><td>Wrong centers on left and top</td><td>Left ↻ top ↺: ${alg("M E M' U M E' M' U'")}<br>Left ↺ top ↻: ${alg("U M E M' U' M E' M'")}</td></tr>
<tr><td>Picture: ½ top</td><td>Wrong center on top</td><td>${alg("U R L U2 R' L' U R L U2 R' L'")}</td></tr>
</table>
<p style="font-size:.85rem;margin:.3rem 0">M = middle slice, turns like L. E = equator slice, turns like D. ↻ = clockwise as you look at that face.</p>
</section>

<template id="goldfish-page"><aside class="goldfish" aria-hidden="true">
<h2>Reading the moves</h2>
<p>Hold the cube with one face toward you. Each letter names a face to turn a quarter turn <b>clockwise, as if you were looking straight at that face</b>.</p>
<div class="notation">${['R', 'L', 'U', 'D', 'F', 'B', 'M', 'E'].map(moveFig).join('')}</div>
<div class="turns">${[['R', 'Clockwise'], ["R'", 'Counter-clockwise'], ['R2', 'Half turn']].map(([m, t]) =>
  `<figure class="move">${miniMove(m)}<figcaption><kbd>${m}</kbd><span>${t}</span></figcaption></figure>`).join('')}</div>
<p>Keep the cube in the same position for the whole sequence. Only the named face moves. <kbd>L</kbd> and <kbd>R</kbd> turn in opposite directions when you look at the front, and so do <kbd>U</kbd> and <kbd>D</kbd>.</p>
</aside></template>

<footer>
<p>Adapted from the beginner's method at <a href="https://ruwix.com/the-rubiks-cube/how-to-solve-the-rubiks-cube-beginners-method/">ruwix.com</a> and the picture-cube guide at <a href="https://www.speedcube.us/blogs/speedcubing-solutions/how-to-rotate-the-centers-on-a-picture-cube">speedcube.us</a>. Every sequence here was checked with a cube simulation that tracks center orientation.</p>
<p class="screen-only">This page works offline: once loaded, it is saved by your browser. On a phone, use "Add to Home Screen" to keep it handy.</p>
</footer>
</main>
<script>
// The cheat sheet prints on the default page, without the paper and margins set for goldfish pages and booklets.
document.getElementById('print-cheat').addEventListener('click', function () {
  document.body.classList.add('cheat-only');
  document.getElementById('page-rule').disabled = true;
  window.print();
});
window.addEventListener('afterprint', function () {
  document.body.classList.remove('cheat-only');
  document.getElementById('page-rule').disabled = false;
});

// Goldfish pages and booklets both lay the guide out on screen as it will print (html.paginating),
// find where each page ends, and force every break there, so pages land where they were measured.
// Goldfish pages: a copy of the move reminder goes at every break so it lands on every even page.
// The first two breaks get none, so pages 1 to 3 are all guide and the reminders start on page 4.
// They stop at the cheat sheet, which already starts on a new page.
// Booklet: the pages are built as half-sheet boxes and put two to a landscape sheet in booklet order
// (last and first, then second and second-to-last, ...), so the printed stack folds into a booklet.
// Paper and margin sizes in mm, shared with the options below, which also set them as the @page rule.
var PAPERS = { letter: [215.9, 279.4], a4: [210, 297] };
var MARGINS = { standard: [14, 13], narrow: [6.35, 6.35] };
(function () {
  var tpl = document.getElementById('goldfish-page');
  var main = document.querySelector('main');
  var shown = function (el) { return getComputedStyle(el).display !== 'none'; };
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var colWidths = new Map();
  function clear() {
    main.querySelectorAll('.goldfish').forEach(function (el) { el.remove(); });
    main.querySelectorAll('.gf-break').forEach(function (el) { el.classList.remove('gf-break'); });
    var bk = document.getElementById('booklet-sheets');
    if (bk) bk.remove();
    document.body.classList.remove('booklet-print');
  }
  // Units that may start a page: the header, each block inside a section, and the footer. "at" is
  // where a reminder goes before it; a section's first block puts it before the section. "tail" marks
  // the cheat sheet and after. A booklet's pages may also break between table rows and list items.
  function collect(fine) {
    var units = [], tail = false;
    Array.prototype.filter.call(main.children, shown).forEach(function (el) {
      if (el.id === 'cheat') tail = true;
      if (el.tagName !== 'SECTION') { units.push({ el: el, at: el, tail: tail }); return; }
      var forced = getComputedStyle(el).breakBefore === 'page';
      Array.prototype.filter.call(el.children, shown).forEach(function (k, i) {
        var parts = !fine ? [k] : k.tagName === 'TABLE' ? k.rows : /^[UO]L$/.test(k.tagName) ? k.children : [k];
        // A table split across pages repeats its header row, so rows after it carry that row's height.
        var thead = k.tagName === 'TABLE' && k.rows[0].querySelector('th') ? k.rows[0] : null;
        if (fine && k.tagName === 'TABLE') colWidths.set(k, Array.prototype.map.call(k.rows[0].cells, function (c) { return c.getBoundingClientRect().width; }));
        each(parts, function (p, r) {
          var head = /^H[2-4]$/.test(p.tagName) || p === thead || p.classList.contains('goal');
          units.push({ el: p, at: i ? k : el, head: head, forced: !i && !r && forced, tail: tail,
            last: r > 0 && r === parts.length - 1,
            lead: thead && p.tagName === 'TR' && p !== thead ? thead.getBoundingClientRect().height : 0 });
        });
      });
    });
    units.forEach(function (u) {
      var r = u.el.getBoundingClientRect();
      u.top = r.top - (parseFloat(getComputedStyle(u.el).marginTop) || 0);
      u.bottom = r.bottom;
    });
    return units;
  }
  // Index of the first unit on each page.
  function plan(units, page) {
    var starts = [0];
    for (var i = 1; i < units.length; i++) {
      var start = starts[starts.length - 1];
      if (!units[i].forced && units[i].bottom - units[start].top + (units[start].lead || 0) <= page) continue;
      var j = i;
      // Keep headings (and table header rows and a step's goal) with what follows them.
      while (!units[i].forced && j - 1 > start && units[j - 1].head) j--;
      // Don't leave the last row or item of a table or list on a page by itself.
      if (j === i && units[i].last && j - 1 > start && !units[j - 1].head) j--;
      starts.push(j);
    }
    return starts;
  }
  // Copy a unit into a page inside copies of its section (and table or list), so it is styled as before.
  // "open" holds the copies already started on this page, outermost first.
  function place(box, open, el) {
    var chain = [];
    for (var a = el.parentNode; a !== main; a = a.parentNode) chain.unshift(a);
    var parent = box;
    chain.forEach(function (a, d) {
      if (!open[d] || open[d].src !== a) {
        var c = a.cloneNode(false);
        c.removeAttribute('id');
        if (a.tagName === 'OL' && el.parentNode === a) c.start = Array.prototype.indexOf.call(a.children, el) + 1;
        // Fixed column widths, as measured on the whole table: a part of a table would size its own.
        if (colWidths.has(a)) {
          c.style.tableLayout = 'fixed';
          var cols = c.appendChild(document.createElement('colgroup'));
          colWidths.get(a).forEach(function (w) { cols.appendChild(document.createElement('col')).style.width = w + 'px'; });
        }
        open.length = d;
        open.push({ src: a, el: parent.appendChild(c) });
        // A table carried over from the page before gets its header row again.
        var head = a.tagName === 'TBODY' && a.parentNode.rows[0];
        if (head && head !== el && head.querySelector('th')) c.appendChild(head.cloneNode(true));
      }
      parent = open[d].el;
    });
    parent.appendChild(el.cloneNode(true));
  }
  function booklet(units, starts, goldfish, size) {
    var pages = starts.map(function (s, n) { return units.slice(s, starts[n + 1]); });
    var seq = [];
    pages.forEach(function (p, n) {
      seq.push(p);
      if (goldfish && n > 1 && pages[n + 1] && !pages[n + 1][0].tail) seq.push(null);
    });
    while (seq.length % 4) seq.push([]);
    var boxes = seq.map(function (p) {
      var box = document.createElement('div'), body = box.appendChild(document.createElement('div')), open = [];
      box.className = 'bk-page';
      body.className = 'bk-body';
      if (!p) body.appendChild(tpl.content.cloneNode(true));
      else p.forEach(function (u) { place(body, open, u.el); });
      return box;
    });
    var bk = document.createElement('div'), n = boxes.length;
    bk.id = 'booklet-sheets';
    bk.style.cssText = '--bk-w:' + size.w + 'mm;--bk-h:' + size.h + 'mm;--bk-gutter:' + size.gutter + 'mm;--bk-zoom:' + size.zoom;
    // Sheet sides, 0-based: (n-1, 0), (1, n-2), (n-3, 2), (3, n-4), ...
    for (var s = 0; s < n / 2; s++) {
      var k = 2 * (s >> 1), sheet = document.createElement('div');
      sheet.className = 'bk-sheet';
      sheet.append.apply(sheet, s % 2 ? [boxes[k + 1], boxes[n - 2 - k]] : [boxes[n - 1 - k], boxes[k]]);
      bk.appendChild(sheet);
    }
    document.body.appendChild(bk);
    document.body.classList.add('booklet-print');
    // Firefox copies the page for printing right after this, without laying it out first.
    bk.getBoundingClientRect();
  }
  window.addEventListener('beforeprint', function () {
    clear();
    var cl = document.body.classList, goldfish = cl.contains('goldfish-on'), bk = cl.contains('booklet-on');
    if (!(goldfish || bk) || cl.contains('cheat-only')) return;
    var root = document.documentElement;
    var paper = PAPERS[document.body.dataset.paper], margin = MARGINS[document.body.dataset.margins];
    // Printable size in mm, less 1mm so rounding never spills onto another page. A booklet page is half
    // of a landscape sheet, with the side margin repeated at the fold. Its content is laid out as wide as
    // a full portrait page and zoomed down to fit (about 60%), so each booklet page holds a little more
    // than a full page would, and a booklet takes about a quarter of the sheets.
    var size = { w: paper[0] - 2 * margin[1], h: paper[1] - 2 * margin[0] };
    if (bk) {
      var half = { w: (paper[1] - 2 * margin[1] - 1) / 2, h: paper[0] - 2 * margin[0] - 1, gutter: margin[1] };
      half.zoom = (half.w - half.gutter) / size.w;
      size = half;
    }
    root.style.setProperty('--gf-width', (bk ? (size.w - size.gutter) / size.zoom : size.w) + 'mm');
    root.classList.add('paginating');
    var units = collect(bk);
    root.classList.remove('paginating');
    if (!bk) units = units.filter(function (u) { return !u.tail; });
    // Page height in CSS px (before a booklet's zoom), with a little slack for measuring on screen.
    var starts = plan(units, 0.98 * size.h / (size.zoom || 1) * 96 / 25.4);
    if (bk) { booklet(units, starts, goldfish, size); return; }
    starts.slice(1).forEach(function (s, n) {
      var at = units[s].at;
      at.classList.add('gf-break');
      if (n > 1) at.parentNode.insertBefore(tpl.content.cloneNode(true), at);
    });
  });
  window.addEventListener('afterprint', clear);
})();

// Options: sticker colors, marks and print color, remembered in this browser.
(function () {
  var KEY = 'cube-guide-options';
  var DEFAULT_COLORS = ${JSON.stringify(Object.fromEntries(COLORS.map(([c, , hex]) => [c, hex])))};
  var DEFAULT_NAMES = ${JSON.stringify(Object.fromEntries(COLORS.map(([c, name]) => [c, name])))};
  var NO_ROT = { W: 0, Y: 0, R: 0, O: 0, B: 0, G: 0 };
  var opts = { colors: Object.assign({}, DEFAULT_COLORS), names: Object.assign({}, DEFAULT_NAMES), rot: Object.assign({}, NO_ROT), marks: 'letters', printColor: false, showMoves: false, goldfish: false, booklet: false, paper: 'letter', margins: 'standard' };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) {
      Object.assign(opts, saved);
      opts.colors = Object.assign({}, DEFAULT_COLORS, saved.colors);
      opts.names = Object.assign({}, DEFAULT_NAMES, saved.names);
      opts.rot = Object.assign({}, NO_ROT, saved.rot);
    }
  } catch (e) {}

  var nameEls = document.querySelectorAll('.cn');
  // Short labels: first letter of each name, or first two letters where first letters clash.
  function abbrevs() {
    var first = {}, out = {};
    Object.keys(opts.names).forEach(function (c) {
      var f = (opts.names[c].trim()[0] || c).toUpperCase();
      first[f] = (first[f] || 0) + 1;
    });
    Object.keys(opts.names).forEach(function (c) {
      var n = opts.names[c].trim() || c, f = n[0].toUpperCase();
      out[c] = first[f] > 1 ? f + n.slice(1, 2).toLowerCase() : f;
    });
    return out;
  }
  function applyNames() {
    nameEls.forEach(function (el) {
      var n = opts.names[el.dataset.c].trim() || DEFAULT_NAMES[el.dataset.c];
      el.textContent = el.dataset.cap ? n.charAt(0).toUpperCase() + n.slice(1) : n.toLowerCase();
    });
    var ab = abbrevs();
    Object.keys(ab).forEach(function (c) {
      document.querySelectorAll('.lbl-' + c + ', .ab[data-c="' + c + '"]').forEach(function (el) { el.textContent = ab[c]; });
    });
  }

  var style = document.createElement('style');
  document.head.appendChild(style);
  var pageRule = document.createElement('style');
  pageRule.id = 'page-rule';
  document.head.appendChild(pageRule);
  // Symbol/letter ink: black on light stickers, white on dark ones.
  function ink(hex) {
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 140 ? '#000' : '#fff';
  }
  function apply() {
    style.textContent = ':root,:root[data-theme]{' + Object.keys(opts.colors).map(function (c) {
      return '--' + c + ':' + opts.colors[c] + ';--' + c + '-ink:' + ink(opts.colors[c]);
    }).join(';') + '}';
    // Goldfish pages and booklets are planned for one paper size and margin, so ask the print dialog for exactly that.
    var m = MARGINS[opts.margins];
    pageRule.textContent = opts.goldfish || opts.booklet
      ? '@page{size:' + opts.paper + (opts.booklet ? ' landscape' : '') + ';margin:' + m[0] + 'mm ' + m[1] + 'mm}' : '';
    document.body.dataset.paper = opts.paper;
    document.body.dataset.margins = opts.margins;
    var cl = document.body.classList;
    cl.remove('marks-letters', 'marks-sym', 'marks-none');
    cl.add('marks-' + opts.marks);
    cl.toggle('print-color', !!opts.printColor);
    cl.toggle('show-moves', !!opts.showMoves);
    cl.toggle('goldfish-on', !!opts.goldfish);
    cl.toggle('booklet-on', !!opts.booklet);
    applyNames();
    // Each symbol's "right way up": rotating the shared definition turns it on every sticker.
    Object.keys(opts.rot).forEach(function (c) {
      var g = document.getElementById('sym-' + c);
      if (g) g.setAttribute('transform', 'rotate(' + opts.rot[c] + ' .5 .5)');
      var b = document.querySelector('.rot[data-rot="' + c + '"] span');
      if (b) b.textContent = opts.rot[c] + '°';
    });
    try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch (e) {}
  }
  var colorInputs = document.querySelectorAll('input[data-color]');
  var nameInputs = document.querySelectorAll('input[data-name]');
  document.querySelectorAll('.rot').forEach(function (el) {
    el.addEventListener('click', function () {
      var c = el.dataset.rot;
      opts.rot[c] = (opts.rot[c] + 90) % 360;
      apply();
    });
  });
  nameInputs.forEach(function (el) {
    el.addEventListener('input', function () { opts.names[el.dataset.name] = el.value; apply(); });
  });
  function syncInputs() {
    colorInputs.forEach(function (el) { el.value = opts.colors[el.dataset.color]; });
    nameInputs.forEach(function (el) { el.value = opts.names[el.dataset.name]; });
    document.querySelectorAll('input[name=marks]').forEach(function (el) { el.checked = el.value === opts.marks; });
    document.getElementById('print-color').checked = !!opts.printColor;
    document.getElementById('show-moves').checked = !!opts.showMoves;
    document.getElementById('goldfish').checked = !!opts.goldfish;
    document.getElementById('booklet').checked = !!opts.booklet;
    ['paper', 'margins'].forEach(function (k) {
      document.querySelectorAll('input[name=' + k + ']').forEach(function (el) { el.checked = el.value === opts[k]; });
    });
  }
  colorInputs.forEach(function (el) {
    el.addEventListener('input', function () { opts.colors[el.dataset.color] = el.value; apply(); });
  });
  document.querySelectorAll('input[name=marks]').forEach(function (el) {
    el.addEventListener('change', function () { opts.marks = el.value; apply(); });
  });
  document.getElementById('print-color').addEventListener('change', function (e) { opts.printColor = e.target.checked; apply(); });
  document.getElementById('show-moves').addEventListener('change', function (e) { opts.showMoves = e.target.checked; apply(); });
  document.getElementById('goldfish').addEventListener('change', function (e) { opts.goldfish = e.target.checked; apply(); });
  document.getElementById('booklet').addEventListener('change', function (e) { opts.booklet = e.target.checked; apply(); });
  ['paper', 'margins'].forEach(function (k) {
    document.querySelectorAll('input[name=' + k + ']').forEach(function (el) {
      el.addEventListener('change', function () { opts[k] = el.value; apply(); });
    });
  });
  document.getElementById('reset-colors').addEventListener('click', function () {
    opts.colors = Object.assign({}, DEFAULT_COLORS);
    opts.names = Object.assign({}, DEFAULT_NAMES);
    syncInputs(); apply();
  });
  syncInputs();
  apply();
})();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(function () {});
}
</script>
</body>
</html>
`;
// Tag every color word in the page text so the options can rename it.
// Skips tags, <style>, <script>, and the default names inside the options inputs (which are attributes).
const CODE = Object.fromEntries(COLORS.map(([c, name]) => [name.toLowerCase(), c]));
const page = html.replace('<!--MINI-MOVE-DEFS-->', [...miniDefs.values()].map(d => d.sym).join('')).replace(/(<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<title>[\s\S]*?<\/title>|<[^>]+>)|([^<]+)/g,
  (m, tag, text) => tag || text.replace(/(?<!black-and-)\b(white|yellow|red|orange|blue|green)\b/gi, w =>
    `<span class="cn" data-c="${CODE[w.toLowerCase()]}"${/^[A-Z]/.test(w) ? ' data-cap="1"' : ''}>${w}</span>`));
writeFileSync(new URL('./index.html', import.meta.url), page);
console.log('wrote index.html', html.length, 'bytes');
