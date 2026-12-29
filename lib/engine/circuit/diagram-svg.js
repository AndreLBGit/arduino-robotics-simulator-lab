// The picture of a circuit diagram as SVG text. All colors are in the picture, so it is correct outside the app.
import AS from '../../as.js';

const FONT = 'Arial, Helvetica, sans-serif',
  INK = '#1c2326',
  GREY = '#6b7478',
  BAD = '#b3261e';
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

const FILL = { label: INK, value: '#46525a', pin: INK, unused: GREY, leg: GREY, note: INK };
const text = (t, fill = FILL[t.role]) =>
  `<text x="${t.x}" y="${t.y}" font-size="${t.size}"${t.anchor === 'start' ? '' : ` text-anchor="${t.anchor}"`}${
    t.bold ? ' font-weight="700"' : ''
  } fill="${fill}">${esc(t.text)}</text>`;

/** A flag that points to the line. */
function flag({ x, y, dir, box: { x: l, y: t, w, h } }) {
  const [r, b] = [l + w, t + h];
  if (dir === 'right') return `M${x} ${y}L${l + 6} ${t}H${r}V${b}H${l + 6}z`;
  if (dir === 'left') return `M${x} ${y}L${r - 6} ${t}H${l}V${b}H${r - 6}z`;
  return `M${l} ${t}H${r}V${b}H${l}z`;
}
function tag(t) {
  const { x, y, box, type, name } = t,
    s = t.dir === 'up' ? -1 : 1,
    words = (tx, ty, bold) =>
      `<text x="${tx}" y="${ty}" font-size="11" text-anchor="middle" fill="${INK}"${bold ? ' font-weight="700"' : ''}>${esc(name)}</text>`;
  if (type === 'open')
    return `<circle cx="${box.x + box.w / 2}" cy="${box.y + box.h / 2}" r="3.5" fill="#fff" stroke="${t.loose ? BAD : GREY}" stroke-width="1.6"/>`;
  if (type === 'gnd')
    return `<path d="M${x} ${y}v${4 * s}M${x - 11} ${y + 4 * s}h22M${x - 7} ${y + 9 * s}h14M${x - 3} ${y + 14 * s}h6" fill="none" stroke="${INK}" stroke-width="1.6"/>`;
  if (type === 'supply')
    return (
      `<path d="M${x} ${y}v${8 * s}M${x - 10} ${y + 8 * s}h20" fill="none" stroke="${INK}" stroke-width="1.6"/>` +
      words(x, s < 0 ? y - 12 : y + 20, true)
    );
  const shift = t.dir === 'right' ? 3 : t.dir === 'left' ? -3 : 0;
  return (
    `<path d="${flag(t)}" fill="#eef4f5" stroke="${INK}" stroke-width="1.2"/>` +
    words(box.x + box.w / 2 + shift, box.y + 12)
  );
}

/** The drawing of one symbol without its texts. state: { light, closed, burned } of the running part, or nothing. */
AS.symbolSvg = (s, state, props = {}) =>
  s.type === 'box'
    ? `<rect x="${s.box.x}" y="${s.box.y}" width="${s.box.w}" height="${s.box.h}" rx="3" fill="#fff"/>`
    : `<g transform="translate(${s.x} ${s.y})${s.rot ? ` rotate(${s.rot})` : ''}" stroke-linecap="round" stroke-linejoin="round" color="${INK}">` +
      AS.symbols[s.kind].draw({ rot: s.rot, swapped: s.swapped, props, ...state }) +
      '</g>';

const wires = list =>
  `<g class="dlines" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="square">${list
    .map(([net, d, turn]) => `<path data-net="${esc(net)}" d="${d}"${turn ? ` transform="${turn}"` : ''}/>`)
    .join('')}</g>`;

/** The lines from the legs to the body of a symbol. They belong to the nets, so a mark on a net includes them. */
function leads(s) {
  if (s.type === 'box') return '';
  const [first, second, third] = s.pins,
    pins = s.swapped ? [first, third, second] : s.pins,
    turn = `translate(${s.x} ${s.y}) rotate(${s.rot})`;
  return wires(AS.symbols[s.kind].leads.map((d, i) => [pins[i].net, d, turn]));
}

/**
 * The picture of a diagram from AS.diagram.
 * o.props(id) gives the settings of a part.
 */
AS.diagramSvg = function (d, o = {}) {
  const part = s =>
    leads(s) +
    `<g class="dsymbol" stroke="${INK}" stroke-width="1.6">${AS.symbolSvg(s, null, o.props?.(s.part))}</g>` +
    s.texts.map(t => text(t)).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.w} ${d.h}" width="${d.w}" height="${d.h}" font-family="${FONT}">` +
    `<rect width="${d.w}" height="${d.h}" fill="#fff"/>` +
    wires(d.lines.map(l => [l.net, `M${l.x1} ${l.y1}L${l.x2} ${l.y2}`])) +
    `<g class="ddots" fill="${INK}">${d.dots.map(q => `<circle data-net="${esc(q.net)}" cx="${q.x}" cy="${q.y}" r="3.2"/>`).join('')}</g>` +
    `<g class="dtags">${d.tags.map(t => `<g data-net="${esc(t.net)}">${tag(t)}</g>`).join('')}</g>` +
    `<g class="dparts">${d.symbols.map(s => `<g data-part="${esc(s.part)}">${part(s)}</g>`).join('')}</g>` +
    d.notes.map(n => text(n, n.bad ? BAD : INK)).join('') +
    '</svg>'
  );
};
