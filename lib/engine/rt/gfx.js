// The libraries Adafruit_GFX and Adafruit_SSD1306: text and shapes for the OLED display.
// Each shape uses the same steps as the real library, so each pixel is at the same place.
import AS from '../../as.js';

// The font of Adafruit_GFX (glcdfont.c, BSD licence). A character has 5 columns. Bit 0 is the top pixel.
// The table has the characters 32 to 126. SIGNS has the other characters of this simulator.
const FONT =
    '0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0008070300 001c224100 0041221c00 ' +
    '2a1c7f1c2a 08083e0808 0080703000 0808080808 0000606000 2010080402 3e5149453e 00427f4000 7249494946 2141494d33 ' +
    '1814127f10 2745454539 3c4a494931 4121110907 3649494936 464949291e 0000140000 0040340000 0008142241 1414141414 ' +
    '0041221408 0201590906 3e415d594e 7c1211127c 7f49494936 3e41414122 7f4141413e 7f49494941 7f09090901 3e41415173 ' +
    '7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f021c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e ' +
    '7f09192946 2649494932 03017f0103 3f4040403f 1f2040201f 3f4038403f 6314081463 0304780403 6159494d43 007f414141 ' +
    '0204081020 004141417f 0402010204 4040404040 0003070800 2054547840 7f28444438 3844444428 384444287f 3854545418 ' +
    '00087e0902 18a4a49c78 7f08040478 00447d4000 2040403d00 7f10284400 00417f4000 7c04780478 7c08040478 3844444438 ' +
    'fc18242418 18242418fc 7c08040408 4854545424 04043f4424 3c4040207c 1c2040201c 3c4030403c 4428102844 4c9090907c ' +
    '4464544c44 0008364100 0000770000 0041360800 0201020402',
  SIGNS = {
    1: '3e5b4f5b3e', // face
    2: '3e6b4f6b3e',
    3: '1c3e7c3e1c', // heart
    4: '183c7e3c18', // diamond
    24: '08047e0408', // arrows: up, down, right, left
    25: '10207e2010',
    26: '08082a1c08',
    27: '081c2a0808',
    248: '0006090906' // degree
  };
const bytes = s => s.match(/../g).map(x => parseInt(x, 16)),
  GLYPH = Array.from({ length: 256 }, () => [0, 0, 0, 0, 0]);
FONT.split(' ').forEach((s, i) => (GLYPH[32 + i] = bytes(s)));
for (const [c, s] of Object.entries(SIGNS)) GLYPH[c] = bytes(s);
AS.GLYPH = GLYPH;

AS.addScreen = function (R, io, problem) {
  const until = R.until,
    int = Math.trunc,
    { abs, min, max } = Math;

  R.lib.Adafruit_GFX = class Adafruit_GFX {
    constructor(w, h) {
      this.W = this.w = w;
      this.H = this.h = h;
      this.rot = this.x = this.y = 0;
      this.sx = this.sy = 1;
      this.fg = this.bg = 0xffff; // The display does not know this color, so a sketch must call setTextColor().
      this.wrap = true;
      this.cp = false;
    }
    // px() of the display sets one pixel. n is the approximate time in microseconds for each pixel.
    dot(x, y, c, n = 6) {
      R.us += n;
      this.px(x, y, c);
    }
    drawPixel(x, y, c) {
      this.dot(x, y, c);
    }
    drawFastHLine(x, y, w, c) {
      for (let i = max(x, 0), e = min(x + w, this.w); i < e; i++) this.dot(i, y, c, 0.5);
    }
    drawFastVLine(x, y, h, c) {
      for (let i = max(y, 0), e = min(y + h, this.h); i < e; i++) this.dot(x, i, c, 0.5);
    }
    drawLine(x0, y0, x1, y1, c) {
      if (x0 === x1) return this.drawFastVLine(x0, min(y0, y1), abs(y1 - y0) + 1, c);
      if (y0 === y1) return this.drawFastHLine(min(x0, x1), y0, abs(x1 - x0) + 1, c);
      const steep = abs(y1 - y0) > abs(x1 - x0);
      if (steep) [x0, y0, x1, y1] = [y0, x0, y1, x1];
      if (x0 > x1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
      const dx = x1 - x0,
        dy = abs(y1 - y0),
        step = y0 < y1 ? 1 : -1;
      for (let err = int(dx / 2); x0 <= x1; x0++) {
        if (steep) this.dot(y0, x0, c);
        else this.dot(x0, y0, c);
        err -= dy;
        if (err < 0) {
          y0 += step;
          err += dx;
        }
      }
    }
    drawRect(x, y, w, h, c) {
      this.drawFastHLine(x, y, w, c);
      this.drawFastHLine(x, y + h - 1, w, c);
      this.drawFastVLine(x, y, h, c);
      this.drawFastVLine(x + w - 1, y, h, c);
    }
    fillRect(x, y, w, h, c) {
      for (let i = max(x, 0), e = min(x + w, this.w); i < e; i++) this.drawFastVLine(i, y, h, c);
    }
    fillScreen(c) {
      this.fillRect(0, 0, this.w, this.h, c);
    }
    // The points of an eighth of a circle. each(x, y) gets them from the top to the middle.
    arc(r, each) {
      let f = 1 - r,
        dx = 1,
        dy = -2 * r,
        x = 0,
        y = r;
      while (x < y) {
        if (f >= 0) {
          y--;
          dy += 2;
          f += dy;
        }
        x++;
        dx += 2;
        f += dx;
        each(x, y);
      }
    }
    // Quarters of a circle. The bits of "part": 1 = top left, 2 = top right, 4 = bottom right, 8 = bottom left.
    quarters(cx, cy, r, part, c) {
      this.arc(r, (x, y) => {
        for (const [bit, sx, sy] of [
          [4, 1, 1],
          [2, 1, -1],
          [8, -1, 1],
          [1, -1, -1]
        ])
          if (part & bit) {
            this.dot(cx + sx * x, cy + sy * y, c);
            this.dot(cx + sx * y, cy + sy * x, c);
          }
      });
    }
    // The filled right half (1) and left half (2) of a circle. "more" makes the halves longer.
    halves(cx, cy, r, part, more, c) {
      let px = 0,
        py = r;
      const col = (d, up) => {
        if (part & 1) this.drawFastVLine(cx + d, cy - up, 2 * up + more + 1, c);
        if (part & 2) this.drawFastVLine(cx - d, cy - up, 2 * up + more + 1, c);
      };
      this.arc(r, (x, y) => {
        if (x < y + 1) col(x, y);
        if (y !== py) {
          col(py, px);
          py = y;
        }
        px = x;
      });
    }
    drawCircle(x, y, r, c) {
      this.dot(x, y + r, c);
      this.dot(x, y - r, c);
      this.dot(x + r, y, c);
      this.dot(x - r, y, c);
      this.quarters(x, y, r, 15, c);
    }
    fillCircle(x, y, r, c) {
      this.drawFastVLine(x, y - r, 2 * r + 1, c);
      this.halves(x, y, r, 3, 0, c);
    }
    drawRoundRect(x, y, w, h, r, c) {
      r = min(r, int(min(w, h) / 2));
      this.drawFastHLine(x + r, y, w - 2 * r, c);
      this.drawFastHLine(x + r, y + h - 1, w - 2 * r, c);
      this.drawFastVLine(x, y + r, h - 2 * r, c);
      this.drawFastVLine(x + w - 1, y + r, h - 2 * r, c);
      this.quarters(x + r, y + r, r, 1, c);
      this.quarters(x + w - r - 1, y + r, r, 2, c);
      this.quarters(x + w - r - 1, y + h - r - 1, r, 4, c);
      this.quarters(x + r, y + h - r - 1, r, 8, c);
    }
    fillRoundRect(x, y, w, h, r, c) {
      r = min(r, int(min(w, h) / 2));
      this.fillRect(x + r, y, w - 2 * r, h, c);
      this.halves(x + w - r - 1, y + r, r, 1, h - 2 * r - 1, c);
      this.halves(x + r, y + r, r, 2, h - 2 * r - 1, c);
    }
    drawTriangle(x0, y0, x1, y1, x2, y2, c) {
      this.drawLine(x0, y0, x1, y1, c);
      this.drawLine(x1, y1, x2, y2, c);
      this.drawLine(x2, y2, x0, y0, c);
    }
    fillTriangle(x0, y0, x1, y1, x2, y2, c) {
      [[x0, y0], [x1, y1], [x2, y2]] = [
        [x0, y0],
        [x1, y1],
        [x2, y2]
      ].sort((p, q) => p[1] - q[1]);
      if (y0 === y2) {
        const a = min(x0, x1, x2);
        this.drawFastHLine(a, y0, max(x0, x1, x2) - a + 1, c);
        return;
      }
      const row = (y, a, b) => this.drawFastHLine(min(a, b), y, abs(a - b) + 1, c),
        long = y => x0 + int(((x2 - x0) * (y - y0)) / (y2 - y0)),
        last = y1 === y2 ? y1 : y1 - 1;
      let y = y0;
      for (; y <= last; y++) row(y, x0 + int(((x1 - x0) * (y - y0)) / (y1 - y0)), long(y));
      for (; y <= y2; y++) row(y, x1 + int(((x2 - x1) * (y - y1)) / (y2 - y1)), long(y));
    }
    drawBitmap(x, y, map, w, h, c, bg) {
      const line = int((w + 7) / 8);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const b = map.o[R.px(map, j * line + (i >> 3), 'bitmap')];
          if (b & (128 >> (i & 7))) this.dot(x + i, y + j, c);
          else if (bg >= 0) this.dot(x + i, y + j, bg);
        }
    }

    // --- Text ---
    drawChar(x, y, ch, c, bg, sx, sy = 0) {
      sy = sy || sx;
      if (x >= this.w || y >= this.h || x + 6 * sx - 1 < 0 || y + 8 * sy - 1 < 0) return;
      let code = ch & 255;
      if (!this.cp && code >= 176) code++; // The real library keeps this old error, except after cp437(true).
      const box = (i, j, h, col) => {
        if (sx === 1 && sy === 1 && h === 1) this.dot(x + i, y + j, col);
        else this.fillRect(x + i * sx, y + j * sy, sx, h * sy, col);
      };
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 8; j++)
          if ((GLYPH[code & 255][i] >> j) & 1) box(i, j, 1, c);
          else if (bg !== c) box(i, j, 1, bg);
      if (bg !== c) box(5, 0, 8, bg);
    }
    *w$(s) {
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (c === 10) {
          this.x = 0;
          this.y += 8 * this.sy;
        } else if (c !== 13) {
          if (this.wrap && this.x + 6 * this.sx > this.w) {
            this.x = 0;
            this.y += 8 * this.sy;
          }
          this.drawChar(this.x, this.y, c, this.fg, this.bg, this.sx, this.sy);
          this.x += 6 * this.sx;
        }
      }
      return s.length;
    }
    setCursor(x, y) {
      this.x = x;
      this.y = y;
    }
    getCursorX() {
      return this.x;
    }
    getCursorY() {
      return this.y;
    }
    setTextSize(x, y) {
      this.sx = max(1, x);
      this.sy = max(1, y || x);
    }
    // With one color, the text has no background.
    setTextColor(c, bg) {
      this.fg = c;
      this.bg = bg < 0 ? c : bg;
    }
    setTextWrap(on) {
      this.wrap = !!on;
    }
    cp437(on) {
      this.cp = !!on;
    }
    setRotation(n) {
      this.rot = n & 3;
      [this.w, this.h] = n & 1 ? [this.H, this.W] : [this.W, this.H];
    }
    getRotation() {
      return this.rot;
    }
    width() {
      return this.w;
    }
    height() {
      return this.h;
    }
  };

  R.lib.Adafruit_SSD1306 = class Adafruit_SSD1306 extends R.lib.Adafruit_GFX {
    constructor(w, h, wire, reset) {
      super(w, h);
      this.reset = reset;
      this.buf = null; // begin() takes the memory for it.
    }
    ready() {
      if (!this.buf) problem('P_OLED_BEGIN');
      return !!this.buf;
    }
    // Sends one message on the I2C bus. At 400 kHz, one byte needs 22.5 microseconds.
    *send(list) {
      const d = io.i2c(this.a);
      if (!d) problem('P_I2C_NONE', { addr: this.a });
      yield* until(R.us + 22.5 * (list.length + 1));
      if (d) d.write(list, R.us);
    }
    *begin(vcc, addr) {
      if (!this.buf) {
        const need = (this.W * ((this.H + 7) >> 3)) | 0;
        // malloc() needs 2 bytes more, and it keeps 128 bytes free for the functions.
        if (R.ram - R.sp < need + 130) {
          problem('P_OLED_RAM', { need });
          return 0;
        }
        R.ram -= need + 2;
        this.buf = new Uint8Array(need);
      }
      this.clearDisplay();
      this.a = addr || (this.H === 32 ? 0x3c : 0x3d);
      if (this.reset >= 0) {
        io.pinMode(this.reset, 1);
        for (const [level, ms] of [
          [1, 1],
          [0, 10],
          [1, 0]
        ]) {
          io.digitalWrite(this.reset, level);
          yield* until(R.us + 1000 * ms);
        }
      }
      const pump = vcc !== 1;
      yield* this.send([0, 0xae, 0xd5, 0x80, 0xa8, this.H - 1]);
      yield* this.send([0, 0xd3, 0, 0x40, 0x8d, pump ? 0x14 : 0x10]);
      yield* this.send([0, 0x20, 0, 0xa1, 0xc8]);
      yield* this.send([0, 0xda, this.H === 32 ? 2 : 0x12, 0x81, this.H === 32 ? 0x8f : pump ? 0xcf : 0x9f]);
      yield* this.send([0, 0xd9, pump ? 0xf1 : 0x22, 0xdb, 0x40, 0xa4, 0xa6, 0x2e, 0xaf]);
      return 1;
    }
    *display() {
      if (!this.ready()) return;
      yield* this.send([0, 0x22, 0, 0xff, 0x21, 0, this.W - 1]);
      // The Wire library sends 32 bytes at a time. The first byte says that data follow.
      for (let i = 0; i < this.buf.length; i += 31) yield* this.send([0x40, ...this.buf.subarray(i, i + 31)]);
    }
    clearDisplay() {
      if (!this.ready()) return;
      R.us += this.buf.length / 4;
      this.buf.fill(0);
    }
    *invertDisplay(on) {
      yield* this.send([0, on ? 0xa7 : 0xa6]);
    }
    *dim(on) {
      yield* this.send([0, 0x81, on ? 0 : 0xcf]);
    }
    *ssd1306_command(c) {
      yield* this.send([0, c]);
    }
    // The place of a pixel in the memory, or -1. The rotation changes it.
    at(x, y) {
      if (!this.buf || x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
      if (this.rot === 1) [x, y] = [this.W - 1 - y, x];
      else if (this.rot === 2) [x, y] = [this.W - 1 - x, this.H - 1 - y];
      else if (this.rot === 3) [x, y] = [y, this.H - 1 - x];
      this.bit = 1 << (y & 7);
      return x + (y >> 3) * this.W;
    }
    px(x, y, c) {
      if (!this.ready()) return;
      const i = this.at(x, y);
      if (i < 0) return;
      if (c === 1) this.buf[i] |= this.bit;
      else if (c === 0) this.buf[i] &= ~this.bit;
      else if (c === 2) this.buf[i] ^= this.bit;
    }
    getPixel(x, y) {
      const i = this.at(x, y);
      return i >= 0 && this.buf[i] & this.bit ? 1 : 0;
    }
  };
};
