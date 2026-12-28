// The OLED display 128x64 with the chip SSD1306 and an I2C bus. lib/ui/views.js draws it.
import AS from '../../as.js';

(function () {
  const W = 128,
    PAGES = 8;
  // The number of bytes that follow a command. The other commands have none.
  const ARGS = {
    0x20: 1,
    0x21: 2,
    0x22: 2,
    0x26: 6,
    0x27: 6,
    0x29: 5,
    0x2a: 5,
    0x81: 1,
    0x8d: 1,
    0xa3: 2,
    0xa8: 1,
    0xd3: 1,
    0xd5: 1,
    0xd9: 1,
    0xda: 1,
    0xdb: 1
  };
  // The state after power on. The chip shows nothing until a sketch turns it on.
  const fresh = () => ({
    ram: new Uint8Array(W * PAGES),
    on: false, // display on
    pump: false, // the supply of the pixels
    inv: false,
    all: false,
    contrast: 127,
    rows: 64,
    start: 0,
    shift: 0,
    mirX: true,
    mirY: true,
    mode: 2,
    c0: 0,
    c1: W - 1,
    p0: 0,
    p1: PAGES - 1,
    c: 0,
    p: 0,
    cmd: null
  });

  // The chip forgets all when it has no power.
  function power(P, api) {
    const s = P.st,
      pow = api.powered('VCC', 'GND', 3);
    if (pow !== s.pow) {
      Object.assign(s, fresh(), { pow });
      s.ver++;
    }
    return s;
  }
  function command(s, b) {
    if (s.cmd) {
      s.cmd.push(b);
      if (s.cmd.length <= ARGS[s.cmd[0]]) return;
    } else if (ARGS[b]) {
      s.cmd = [b];
      return;
    }
    const [k, x, y] = s.cmd || [b];
    s.cmd = null;
    if (k < 0x10) s.c = (s.c & 0x70) | k;
    else if (k < 0x20) s.c = ((k & 7) << 4) | (s.c & 15);
    else if (k === 0x20) s.mode = x & 3;
    else if (k === 0x21) {
      s.c = s.c0 = x & 127;
      s.c1 = y & 127;
    } else if (k === 0x22) {
      s.p = s.p0 = x & 7;
      s.p1 = y & 7;
    } else if (k >= 0x40 && k < 0x80) s.start = k & 63;
    else if (k === 0x81) s.contrast = x;
    else if (k === 0x8d) s.pump = !!(x & 4);
    else if (k === 0xa0 || k === 0xa1) s.mirX = k === 0xa0;
    else if (k === 0xa4 || k === 0xa5) s.all = k === 0xa5;
    else if (k === 0xa6 || k === 0xa7) s.inv = k === 0xa7;
    else if (k === 0xa8) s.rows = (x & 63) + 1;
    else if (k === 0xae || k === 0xaf) s.on = k === 0xaf;
    else if (k >= 0xb0 && k < 0xb8) s.p = k & 7;
    else if (k === 0xc0 || k === 0xc8) s.mirY = k === 0xc0;
    else if (k === 0xd3) s.shift = x & 63;
  }
  // One data byte is a column of 8 pixels. Then the chip goes to the next place.
  function data(s, b) {
    s.ram[s.p * W + s.c] = b;
    if (s.mode === 1) {
      if (s.p !== s.p1) s.p = (s.p + 1) & 7;
      else {
        s.p = s.p0;
        s.c = s.c === s.c1 ? s.c0 : (s.c + 1) & 127;
      }
    } else if (s.mode === 2) s.c = (s.c + 1) & 127;
    else if (s.c !== s.c1) s.c = (s.c + 1) & 127;
    else {
      s.c = s.c0;
      s.p = s.p === s.p1 ? s.p0 : (s.p + 1) & 7;
    }
  }

  AS.parts.define({
    kind: 'oled',
    name: 'OLED display 128x64',
    category: 'Output',
    prefix: 'OLED',
    free: true,
    pins: [
      { name: 'GND', x: 0, y: 0 },
      { name: 'VCC', x: 1, y: 0 },
      { name: 'SCL', x: 2, y: 0, label: 'SCL (to A5)' },
      { name: 'SDA', x: 3, y: 0, label: 'SDA (to A4)' }
    ],
    body: { x: -5.5, y: -1, w: 14, h: 10.6 },
    props: { addr: { type: 'enum', values: ['0x3C', '0x3D'], def: '0x3C', label: 'I2C address' } },
    about: 'A small screen with 128 x 64 pixels. It shows text and shapes. Use the Adafruit_SSD1306 library.',
    init: () => ({ ...fresh(), pow: false, ver: 0, lit: 0, ma: 1 }),
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 5000 },
      { id: 'u1', t: 'R', a: 'SDA', b: 'VCC', r: 4700 },
      { id: 'u2', t: 'R', a: 'SCL', b: 'VCC', r: 4700 }
    ],
    i2c: {
      addr: p => parseInt(p.addr, 16),
      min: 3, // The module also works with 3.3 V.
      write(P, list) {
        const s = power(P, P.api);
        for (let i = 0; i < list.length;) {
          const control = list[i++],
            put = control & 0x40 ? data : command;
          if (control & 0x80) {
            if (i < list.length) put(s, list[i++]); // One byte, then a new control byte.
          } else while (i < list.length) put(s, list[i++]);
        }
        s.ver++;
      },
      read: P => [P.st.on ? 0 : 0x40]
    },
    // True if the display makes light at this place. (0, 0) is the top left corner.
    pixel(s, x, y) {
      if (!s.pow || !s.on || !s.pump || x < 0 || x >= W || y < 0 || y >= 64) return false;
      const row = s.mirY ? 63 - y : y;
      if (row >= s.rows) return false;
      if (s.all) return true;
      const r = (row + s.start + s.shift) & 63,
        c = s.mirX ? W - 1 - x : x;
      return !!((s.ram[(r >> 3) * W + c] >> (r & 7)) & 1) !== s.inv;
    },
    // The number of pixels that are on.
    count(s) {
      let n = 0;
      for (let y = 0; y < 64; y++) for (let x = 0; x < W; x++) if (this.pixel(s, x, y)) n++;
      return n;
    },
    // Reads a line of text. y is the top pixel of the line. size is the value of setTextSize().
    text(s, y = 0, size = 1, x0 = 0) {
      const seen = new Map(AS.GLYPH.map((g, i) => [g.join(), i]).reverse());
      let out = '';
      for (let x = x0; x + 5 * size <= W; x += 6 * size) {
        const g = [0, 1, 2, 3, 4].map(i =>
          [0, 1, 2, 3, 4, 5, 6, 7].reduce((v, j) => v | (this.pixel(s, x + i * size, y + j * size) << j), 0)
        );
        const c = seen.get(g.join());
        out += c === undefined ? '?' : c === 248 ? '°' : c ? String.fromCharCode(c) : ' ';
      }
      return out.trimEnd();
    },
    observe(P, api, t) {
      const s = power(P, api);
      if (s.seen === s.ver) return;
      s.seen = s.ver;
      s.lit = P.def.count(s);
      // The chip needs approximately 1 mA. All pixels with full contrast need approximately 25 mA more.
      const ma = Math.round(1 + (s.on && s.pump ? 3 + ((s.lit / 8192) * 22 * (s.contrast + 50)) / 305 : 0));
      if (ma !== s.ma) {
        s.ma = ma;
        api.change('l', { r: Math.round(5000 / ma) }, t);
      }
    },
    bom: { text: 'OLED display, 0.96 inch, 128x64, I2C, SSD1306' },
    real: [
      'Compare the order of the legs with your display. Some displays start with VCC.',
      'Most displays have the address 0x3C. The number 0x78 on the back is the same address in a different form.',
      'Call clearDisplay() before you draw. If you do not, a real display shows the logo of the library.',
      'The picture here is larger than the real display. The real display is 27 mm wide.'
    ]
  });
})();
