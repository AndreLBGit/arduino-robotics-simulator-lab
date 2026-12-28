// Shapes that many drawings of parts use.
export const leg = (x, y, len = 8) =>
  `<path d="M${x} ${y}v${-len}" stroke="#9ba4a8" stroke-width="1.8"/><circle cx="${x}" cy="${y}" r="1.7" fill="#7d878b"/>`;
export const txt = (x, y, s, size, fill = '#fff', more = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" ${more}>${s}</text>`;
export const plug = (pins, y0 = 0) =>
  pins
    .map(
      ([x, y, c]) =>
        `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" rx="1.5" fill="#24292c"/><rect x="${x - 1.7}" y="${y - 1.7}" width="3.4" height="3.4" rx=".6" fill="${c || '#c9b06a'}"/>`
    )
    .join('');
export const plugRow = (...columns) => plug(columns.map(c => [c * 10, 0]));
export const labelRow = (names, y, size, fill) =>
  names.map((s, i) => (s ? txt(i * 10, y, s, size, fill) : '')).join('');
export const screwHoles = (left, right, top, bottom, r) =>
  [
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom]
  ]
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#dfe3e2" stroke="#c9a94c"/>`)
    .join('');
