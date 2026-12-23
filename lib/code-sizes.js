// How big every code is drawn. All the sizing rules live here.

const NEAR = { barcode: [0, 320, 300, 210], qr: [0, 320, 300, 210, 164], height: 180, extra: 74, letter: 9.4 };
const FAR = { barcode: [0, 460, 460, 330], qr: [0, 460, 460, 330, 250], height: 260, extra: 70, letter: 12 };
const MIN_RATIO = 2.2; // a barcode is always at least this much wider than tall

// Bars and squares land on whole screen pixels, which keeps their edges sharp for a scanner.
// Sizes here are at 100%. `scale` is the site's size, and `out` turns one into real pixels.
export function drawSize(n, isQr, room, height, { dpr, scale }, share = 1) {
  const dots = dpr * scale;
  const fit = Math.floor((room / n) * share * dots + 1e-6);
  const w = (n * Math.max(1, fit)) / dots;
  return { w, h: isQr ? w : Math.min(height, Math.floor(w / MIN_RATIO)), tooSmall: fit < 1 };
}

function out(art, scale) {
  const w = art.w * scale;
  return { ...art, w, h: art.h === art.w ? w : Math.round(art.h * scale) };
}

export function singleSize(code, { isQr, box, size, phone }) {
  const { n } = code.shape;
  const { scale } = box;
  const room = Math.max(180, box.width / scale - (phone ? 20 : 40));
  if (isQr) return out(drawSize(n, true, Math.min([230, 320, 420][size], phone ? 300 : 420, room), 0, box), scale);
  const width = Math.min(900, room);
  return out(drawSize(n, false, width, Math.min([150, 210, 280][size], Math.round(width * [0.2, 0.28, 0.37][size])), box, [0.45, 0.72, 1][size]), scale);
}

export function fullSize(code, { isQr, box }) {
  const { scale } = box;
  const room = Math.max(200, box.width / scale - 40), tall = box.height / scale - 120;
  return out(drawSize(code.shape.n, isQr, isQr ? Math.min(640, room, Math.max(220, tall)) : Math.min(1240, room), Math.min(420, Math.round(room * 0.37), Math.max(120, tall)), box), scale);
}

export function rowChoices(isQr, phone) {
  if (phone) return [1, 2];
  return isQr ? [2, 3, 4] : [1, 2, 3];
}

// Every working code in the block between two, the way a spreadsheet selects cells.
export function linesBetween(cards, from, to) {
  const a = cards.find((card) => card.code.line === from);
  const b = cards.find((card) => card.code.line === to);
  if (!a || !b) return [];
  const top = Math.min(a.row, b.row), bottom = Math.max(a.row, b.row);
  const left = Math.min(a.column, b.column), right = Math.max(a.column + a.span, b.column + b.span);
  return cards
    .filter((card) => card.code.shape && card.row >= top && card.row <= bottom && card.column < right && card.column + card.span > left)
    .map((card) => card.code.line);
}

// Places a list of codes in rows. `box` is the measured size of the grid.
export function arrangeCodes(codes, { isQr, box, wanted, phone, full }) {
  const { scale } = box;
  const total = (box.width || 1000) / scale;
  const gap = phone ? 16 : full ? 40 : 12; // the same as in the styles
  const { height, extra, letter, ...caps } = full ? FAR : NEAR;
  const cap = caps[isQr ? "qr" : "barcode"];
  const pad = phone ? (isQr ? 34 : 20) : full ? 32 : 40;
  const smallest = (isQr ? (phone ? 4 : 5) : phone ? 1 : 2) / scale; // real pixels, so scanning never gets harder
  const room = (columns, span) => ((total - gap * (columns - 1)) / columns) * span + gap * (span - 1) - pad;

  // Fewer codes in a row when most of them would get too small.
  const needs = codes.filter((code) => code.shape).map((code) => code.shape.n * smallest).sort((a, b) => a - b);
  const need = needs[Math.floor((needs.length - 1) * 0.8)] || 100;
  let max = Math.max(...rowChoices(isQr, phone));
  while (!phone && max > 1 && room(max, 1) < need) max--;
  const columns = Math.min(wanted, max);
  const high = Math.min(height, Math.round(room(columns, 1) * 0.37));

  const cards = codes.map((code) => {
    const n = code.shape?.n || 0;
    let span = 1;
    while (span < columns && room(columns, span) < n * smallest) span++;
    const width = room(columns, span);
    const art = code.shape && drawSize(n, isQr, isQr ? Math.min(width, cap[columns]) : Math.min(width, Math.max(n * smallest, high * 3)), high, box);
    const fits = Math.max(6, Math.floor(width / letter));
    const label = code.label.length > fits ? `…${code.label.slice(-(fits - 1)).replace(/^[.\-_/]+/, "")}` : code.label;
    return { code, span, art, label };
  });

  // One height for the whole set, so every row lines up.
  if (!isQr) {
    const drawn = cards.filter((card) => card.art).map((card) => card.art);
    if (drawn.length) {
      const heights = drawn.map((art) => art.h);
      const even = Math.min(Math.max(Math.round(Math.max(...heights) * 0.8), Math.min(...heights)), Math.floor(Math.min(...drawn.map((art) => art.w)) / MIN_RATIO));
      drawn.forEach((art) => { art.h = even; });
    }
  }

  // A long code starts a new row, so the one before it stretches to fill the gap.
  let at = 0;
  cards.forEach((card, i) => {
    if (at + card.span > columns) { cards[i - 1].span += columns - at; at = 0; }
    at = (at + card.span) % columns;
  });

  // Where each one sits, for picking a whole row, column or block.
  let row = 0, column = 0;
  for (const card of cards) {
    Object.assign(card, { row, column });
    column += card.span;
    if (column >= columns) { row += 1; column = 0; }
  }

  cards.forEach((card) => { if (card.art) card.art = out(card.art, scale); });

  return { columns, max, cards, minHeight: (extra + (isQr ? Math.min(room(columns, 1), cap[columns]) : high)) * scale };
}
