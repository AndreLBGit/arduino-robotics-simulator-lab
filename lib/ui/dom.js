// Small tools to build the page.
import AS from '../as.js';

AS.el = function (tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  AS.add(e, kids);
  return e;
};
// Adds children. Lists and empty values are possible.
AS.add = (e, ...kids) => e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false));
const keyOf = n => n.dataset?.slot ?? n.dataset?.key ?? n.dataset?.body;
/** Makes an element equal to a new one. Equal parts stay in the page, so they keep the focus and get their click. */
AS.patch = (old, next) => {
  if (old.nodeType !== Node.ELEMENT_NODE) {
    if (old.data !== next.data) old.data = next.data;
    return;
  }
  for (const { name } of [...old.attributes]) if (!next.hasAttribute(name)) old.removeAttribute(name);
  for (const { name, value } of next.attributes) if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  const keys = new Set([...old.childNodes].map(keyOf));
  let at = old.firstChild;
  for (const n of [...next.childNodes]) {
    const key = keyOf(n);
    let same = at;
    if (!keys.has(key)) same = null;
    else if (key !== undefined) while (same && keyOf(same) !== key) same = same.nextSibling;
    if (same?.nodeName !== n.nodeName || keyOf(same) !== key) {
      old.insertBefore(n, at);
      continue;
    }
    while (at !== same) {
      const gone = at;
      at = at.nextSibling;
      gone.remove();
    }
    at = same.nextSibling;
    AS.patch(same, n);
  }
  while (at) {
    const gone = at;
    at = at.nextSibling;
    gone.remove();
  }
  if ('value' in old && old.value !== next.value) old.value = next.value;
};
AS.svg = function (tag, attrs) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
  return e;
};
AS.store = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem('as.' + k));
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('as.' + k, JSON.stringify(v));
      AS.sync.push(k);
      return true;
    } catch (e) {
      return false;
    }
  },
  del(k) {
    try {
      localStorage.removeItem('as.' + k);
      AS.sync.drop(k);
    } catch (e) {
      /* no storage */
    }
  }
};

// One icon set: 20 x 20, round lines of 1.6.
AS.icon = (function () {
  const I = {
    eye: '<path d="M2.500 10S5.200 5 10 5s7.500 5 7.500 5-2.700 5-7.500 5-7.500-5-7.500-5z"/><circle cx="10" cy="10" r="2.300"/>',
    tap: '<path d="M8 10.500V4.200a1.600 1.600 0 0 1 3.200 0v5.300l3.700.800a1.900 1.900 0 0 1 1.500 2.200l-.700 3.300a2.600 2.600 0 0 1-2.600 2H9.700a2.600 2.600 0 0 1-2.100-1.100l-2.900-4.200a1.400 1.400 0 0 1 2.100-1.800z"/>',
    link: '<path d="M8.500 11.500 11.500 8.500M9 6.500l2-2a3.200 3.200 0 0 1 4.500 4.500l-2 2M11 13.500l-2 2A3.200 3.200 0 0 1 4.500 11l2-2"/>',
    file: '<path d="M5 2.800h6.500L15.500 7v10.200H5zM11.300 2.800V7h4.200"/>',
    usb: '<path d="M10 17V4M7.800 6.200 10 3.500l2.200 2.700M10 13.500l-3.800-2.200V8.800M10 11.500l3.800-2V7.500"/><circle cx="10" cy="17" r="1.200" fill="currentColor"/>',
    home: '<path d="M3.500 9.500 10 4l6.500 5.500M5.500 8.500V16h9V8.500"/>',
    run: '<path d="M6 4.2v11.6L15.5 10z" fill="currentColor"/>',
    stop: '<rect x="5" y="5" width="10" height="10" rx="1.5" fill="currentColor"/>',
    pause: '<path d="M7 4.5v11M13 4.5v11" stroke-width="2.6"/>',
    step: '<path d="M3 9a6 6 0 0 1 11-3M14.5 2.5V6.5H10.5"/><circle cx="10" cy="14.5" r="1.8" fill="currentColor"/>',
    into: '<path d="M10 2.5v8M6.8 7.5 10 10.7l3.2-3.2"/><circle cx="10" cy="15.5" r="1.8" fill="currentColor"/>',
    out: '<path d="M10 11V3M6.8 6.2 10 3l3.2 3.2"/><circle cx="10" cy="15.5" r="1.8" fill="currentColor"/>',
    undo: '<path d="M7 4 3.5 7.5 7 11M3.5 7.5H12a4.2 4.2 0 0 1 0 8.5H8"/>',
    redo: '<path d="M13 4l3.5 3.5L13 11M16.5 7.5H8a4.2 4.2 0 0 0 0 8.5h4"/>',
    book: '<path d="M10 5.2C8.4 4 6 3.6 3 3.8v11.4c3-.2 5.4.2 7 1.4 1.6-1.2 4-1.6 7-1.4V3.8c-3-.2-5.4.2-7 1.4zM10 5.2v11.4"/>',
    grid: '<rect x="3" y="3" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="3" width="5.5" height="5.5" rx="1"/><rect x="3" y="11.5" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1"/>',
    save: '<path d="M10 3v9M6.5 8.8 10 12.3l3.5-3.5M3.5 13v3.5h13V13"/>',
    open: '<path d="M10 12.5V3.5M6.5 6.8 10 3.3l3.5 3.5M3.5 13v3.5h13V13"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    value: '<rect x="2.500" y="5.500" width="15" height="9" rx="4.500"/><path d="M7 10h6"/>',
    minus: '<path d="M4 10h12"/>',
    copy: '<rect x="7" y="7" width="9.5" height="9.5" rx="1.5"/><path d="M13 7V5A1.500 1.500 0 0 0 11.500 3.500H5A1.500 1.500 0 0 0 3.500 5v6.500A1.500 1.500 0 0 0 5 13h2"/>',
    frame:
      '<path d="M3.500 6V3.500H6M9 3.500h2M14 3.500h2.500V6M16.500 9v2M16.500 14v2.500H14M11 16.500H9M6 16.500H3.500V14M3.500 11V9"/><path d="m8.500 8.500 5 2-2.200.800-.800 2.200z" fill="currentColor"/>',
    star: '<path d="m10 2.600 2.300 4.700 5.200.700-3.800 3.600.900 5.100L10 14.200l-4.600 2.500.900-5.100L2.500 8l5.200-.700z"/>',
    share:
      '<circle cx="5" cy="10" r="2.200"/><circle cx="14.500" cy="5" r="2.200"/><circle cx="14.500" cy="15" r="2.200"/><path d="m7 9 5.500-3M7 11l5.500 3"/>',
    note: '<path d="M4 3.500h12V12l-4.500 4.500H4zM16 12h-4.500v4.500M7 7.500h6M7 10.500h3"/>',
    fit: '<path d="M3.5 7V3.5H7M13 3.5h3.5V7M16.5 13v3.5H13M7 16.5H3.5V13"/>',
    sun: '<circle cx="10" cy="10" r="3.3"/><path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7 6 6M14 14l1.3 1.3M4.7 15.3 6 14M14 6l1.3-1.3"/>',
    moon: '<path d="M16.5 11.8A7 7 0 0 1 8.2 3.5a7 7 0 1 0 8.3 8.3z"/>',
    sound: '<path d="M3.5 8v4h2.8L10 15.2V4.8L6.3 8zM12.8 7.6a3.4 3.4 0 0 1 0 4.8M15 5.3a6.6 6.6 0 0 1 0 9.4"/>',
    mute: '<path d="M3.5 8v4h2.8L10 15.2V4.8L6.3 8zM13 8l4 4M17 8l-4 4"/>',
    rotate: '<path d="M15.8 8.5A6.2 6.2 0 1 0 16 12M16.3 4.2v4.3H12"/>',
    trash: '<path d="M4 5.8h12M8 5.8V3.8h4v2M5.5 5.8l.7 10.4h7.6l.7-10.4M8.5 8.8v4.5M11.5 8.8v4.5"/>',
    close: '<path d="M5 5l10 10M15 5 5 15"/>',
    check: '<path d="M4.5 10.5 8.3 14.3 15.5 6"/>',
    error:
      '<circle cx="10" cy="10" r="7"/><path d="M10 6.3v4.4"/><circle cx="10" cy="13.4" r=".9" fill="currentColor" stroke="none"/>',
    warn: '<path d="M10 3.2 17.5 16h-15z"/><path d="M10 8v3.6"/><circle cx="10" cy="13.7" r=".85" fill="currentColor" stroke="none"/>',
    info: '<circle cx="10" cy="10" r="7"/><path d="M10 9.4v4.2"/><circle cx="10" cy="6.7" r=".9" fill="currentColor" stroke="none"/>',
    bulb: '<path d="M7.3 13.2A5 5 0 1 1 12.7 13.2v1.5H7.3zM8.2 17h3.6"/>',
    next: '<path d="M7.5 4.5 13 10l-5.5 5.5"/>',
    back: '<path d="M12.5 4.5 7 10l5.5 5.5"/>',
    down: '<path d="M4.5 7.5 10 13l5.5-5.5"/>',
    search: '<circle cx="8.8" cy="8.8" r="5"/><path d="m12.5 12.5 4 4"/>',
    meter: '<path d="M3 14a7 7 0 1 1 14 0M10 14l3.4-5"/><circle cx="10" cy="14" r="1.3" fill="currentColor"/>',
    diagram:
      '<path d="M2.500 10H6M14 10h3.500V4.500M17.500 10v5.500M15.500 15.500h4M2.500 10V4.500"/><rect x="6" y="7.500" width="8" height="5" rx=".5"/>',
    xray: '<circle cx="4.5" cy="5.5" r="1.5"/><circle cx="10" cy="5.5" r="1.5"/><circle cx="15.5" cy="5.5" r="1.5"/><circle cx="4.5" cy="14.5" r="1.5"/><circle cx="10" cy="14.5" r="1.5"/><circle cx="15.5" cy="14.5" r="1.5"/><path d="M6 5.5h2.5M11.5 5.5H14M6 14.5h2.5M11.5 14.5H14"/>',
    wire: '<path d="M4 15.5c0-6 12-4.5 12-11"/><circle cx="4" cy="16" r="1.6" fill="currentColor"/><circle cx="16" cy="4" r="1.6" fill="currentColor"/>',
    tidy: '<path d="M3.5 4.5h13M7 8.2h9.5M7 11.8h9.5M3.5 15.5h13"/>',
    hand: '<path d="M4 9.5 9 4.5a2 2 0 0 1 2.8 0l4 4M4 9.5v6h12v-7M8 15.5v-4h4v4"/>',
    keys: '<rect x="2.5" y="5" width="15" height="10" rx="1.5"/><path d="M5.5 8h.01M8.5 8h.01M11.5 8h.01M14.5 8h.01M6.5 12h7"/>',
    reset: '<path d="M4.2 11.5A6.2 6.2 0 1 0 4 8M3.7 4.2v4.3H8"/>',
    print: '<path d="M6 7V3.5h8V7M6 14H3.5V7h13v7H14M6 11.5h8v5H6z"/>',
    more: '<circle cx="4.5" cy="10" r="1.4" fill="currentColor" stroke="none"/><circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none"/><circle cx="15.5" cy="10" r="1.4" fill="currentColor" stroke="none"/>'
  };
  return name => {
    const s = AS.svg('svg', {
      viewBox: '0 0 20 20',
      width: 20,
      height: 20,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.6,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      class: 'ico'
    });
    s.innerHTML = I[name] || '';
    return s;
  };
})();
// A button with an icon. With only an icon, the label is for the tooltip and for screen readers.
AS.btn = o =>
  AS.el(
    'button',
    {
      type: 'button',
      class: 'btn' + (o.class ? ' ' + o.class : '') + (o.text ? '' : ' icon'),
      title: (o.title || o.label || '') + (o.key ? ` (${o.key})` : ''),
      'aria-label': o.label || null,
      onclick: o.on,
      id: o.id
    },
    o.icon ? AS.icon(o.icon) : null,
    o.text ? AS.el('span', {}, o.text) : null
  );

// True if a text of a step is only lines of code.
AS.isCode = t => /[;{}]\s*(\/\/.*)?(\n|$)/.test(t) && !/^[A-Z][^;{}]* [^;{}]* [^;{}]*:/.test(t) && !/\. [A-Z]/.test(t);

// Gives the person a file.
AS.download = (name, text, type) => {
  const u = URL.createObjectURL(new Blob([text], { type })),
    a = AS.el('a', { href: u, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 5000);
};

// True on a small screen: one view at a time.
AS.small = () => matchMedia('(max-width: 900px)').matches;
// True if the device has no mouse. Then the texts use the words for a finger.
AS.coarse = () => matchMedia('(hover: none)').matches;
AS.touch = t =>
  AS.coarse()
    ? t
        .replace(/\bDrag the ([^.]*?) to the yellow mark[^.]*\./g, 'Tap the $1. Then tap the yellow mark.')
        .replace(
          'Press on the first hole. Drag to the second hole. Then release.',
          'Tap the first hole. Then tap the second hole.'
        )
        .replace(/\bPoint at (a|the) /g, 'Tap Explain. Then tap $1 ')
        .replace('Hold the Shift key and click a button to keep it down.', 'Tap a button two times to keep it down.')
        .replace('with the mouse', 'with your finger')
        .replace('Click it, then press Delete.', 'Tap it, then tap Delete.')
        .replace(/\bClick\b/g, 'Tap')
        .replace(/\bclick\b/g, 'tap')
    : t;

// True if the user prefers less movement.
AS.calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

AS.toast = (function () {
  let box, timer;
  return (text, kind) => {
    if (!box) {
      box = AS.el('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
      document.body.append(box);
    }
    box.textContent = text;
    box.className = 'toast show' + (kind ? ' ' + kind : '');
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        box.className = 'toast';
      },
      2600 + text.length * 35
    );
  };
})();
