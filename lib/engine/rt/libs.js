// Library classes: Servo, Wire, LiquidCrystal_I2C, Adafruit_NeoPixel, DHT and EEPROM.
import AS from '../../as.js';

AS.addLibraries = function (R, io, problem) {
  const clamp = AS.util.clamp,
    until = R.until;

  R.lib.Servo = class Servo {
    constructor() {
      this.pin = -1;
      this.us = 1500;
      this.min = 544;
      this.max = 2400;
    }
    attach(pin, min, max) {
      if (pin < 0 || pin > 19) {
        problem('P_BAD_PIN', { pin, what: 'attach' });
        return 0;
      }
      this.pin = pin;
      this.min = min;
      this.max = max;
      io.servo(pin, this.us);
      return 1;
    }
    write(v) {
      if (v < 544) v = this.min + (clamp(v, 0, 180) * (this.max - this.min)) / 180;
      this.writeMicroseconds(v);
    }
    writeMicroseconds(us) {
      this.us = clamp(Math.round(us), this.min, this.max);
      if (this.pin >= 0) io.servo(this.pin, this.us);
      else problem('P_SERVO_NOT_ATTACHED');
    }
    read() {
      return Math.round(((this.us - this.min) * 180) / (this.max - this.min));
    }
    readMicroseconds() {
      return this.us;
    }
    attached() {
      return this.pin >= 0 ? 1 : 0;
    }
    detach() {
      if (this.pin >= 0) io.servo(this.pin, 0);
      this.pin = -1;
    }
  };

  // Finds an I2C device. Reports a problem one time when no device answers.
  function dev(addr) {
    const d = io.i2c(addr);
    if (!d) problem('P_I2C_NONE', { addr });
    return d;
  }
  R.device = dev;

  R.lib.LiquidCrystal_I2C = class LiquidCrystal_I2C {
    constructor(a, c, r) {
      this.a = a;
      this.cols = c;
      this.rows = r;
    }
    *cmd(name, a, b, us = 1000) {
      const d = dev(this.a);
      if (d && d.lcd) d.lcd(name, a, b, R.us);
      yield* until(R.us + us);
    }
    *init() {
      yield* this.cmd('init', this.cols, this.rows, 50000);
    }
    *begin() {
      yield* this.init();
    }
    *clear() {
      yield* this.cmd('clear', 0, 0, 3000);
    }
    *home() {
      yield* this.cmd('home', 0, 0, 3000);
    }
    *setCursor(c, r) {
      yield* this.cmd('cursor', c, r);
    }
    *w$(s) {
      for (let i = 0; i < s.length; i++) yield* this.cmd('char', s.charCodeAt(i));
      return s.length;
    }
    *backlight() {
      yield* this.cmd('light', 1, 0, 200);
    }
    *noBacklight() {
      yield* this.cmd('light', 0, 0, 200);
    }
    *cursor() {
      yield* this.cmd('line', 1);
    }
    *noCursor() {
      yield* this.cmd('line', 0);
    }
    *blink() {
      yield* this.cmd('blink', 1);
    }
    *noBlink() {
      yield* this.cmd('blink', 0);
    }
    *display() {
      yield* this.cmd('on', 1);
    }
    *noDisplay() {
      yield* this.cmd('on', 0);
    }
    *scrollDisplayLeft() {
      yield* this.cmd('scroll', 1);
    }
    *scrollDisplayRight() {
      yield* this.cmd('scroll', -1);
    }
    *createChar(n, p) {
      const b = [];
      for (let i = 0; i < 8; i++) b.push(p.o[R.px(p, i, 'pattern')] & 31);
      yield* this.cmd('glyph', n & 7, b, 9000);
    }
  };

  const wire = { a: 0, tx: [], rx: [] };
  R.lib.Wire = {
    begin() {},
    setClock() {},
    beginTransmission(a) {
      wire.a = a;
      wire.tx = [];
    },
    *w$(s) {
      for (let i = 0; i < s.length; i++) wire.tx.push(s.charCodeAt(i));
      return s.length;
    },
    *endTransmission() {
      yield* until(R.us + 100 * (1 + wire.tx.length));
      const d = io.i2c(wire.a);
      if (!d) return 2;
      d.write(wire.tx, R.us);
      return 0;
    },
    *requestFrom(a, n) {
      yield* until(R.us + 100 * (1 + n));
      const d = io.i2c(a);
      wire.rx = d ? d.read(n, R.us).slice(0, n) : [];
      return wire.rx.length;
    },
    available: () => wire.rx.length,
    read: () => (wire.rx.length ? wire.rx.shift() : -1)
  };

  const Neo = (R.lib.Adafruit_NeoPixel = class Adafruit_NeoPixel {
    constructor(n, pin, type) {
      this.n = Math.max(0, n);
      this.pin = pin;
      this.type = type;
      this.b = 255;
      this.px = new Uint32Array(this.n);
    }
    begin() {
      if (this.pin >= 0 && this.pin < 20) {
        io.pinMode(this.pin, 1);
        io.digitalWrite(this.pin, 0);
        this.on = true;
      }
    }
    *show() {
      yield* until(R.us + 30 * this.n + 300);
      if (!this.on) {
        problem('P_NEO_BEGIN');
        return;
      }
      const s = (this.b + 1) / 256,
        out = [];
      for (const c of this.px)
        out.push([(((c >>> 16) & 255) * s) | 0, (((c >>> 8) & 255) * s) | 0, ((c & 255) * s) | 0]);
      if (!io.neopixel(this.pin, out, R.us)) problem('P_NEO_NONE', { pin: this.pin });
    }
    setPixelColor(i, c, g, b) {
      if (i < 0 || i >= this.n) return;
      this.px[i] = g < 0 ? c : ((c & 255) << 16) | ((g & 255) << 8) | (b & 255);
    }
    getPixelColor(i) {
      return i >= 0 && i < this.n ? this.px[i] : 0;
    }
    static Color(r, g, b) {
      return ((r << 16) | (g << 8) | b) >>> 0;
    }
    Color(r, g, b) {
      return Neo.Color(r, g, b);
    }
    static ColorHSV(h, s, v) {
      const x = ((h & 65535) / 65536) * 6,
        i = Math.floor(x),
        q = Math.round((x - i) * 255);
      let r, g, b;
      [r, g, b] = [
        [255, q, 0],
        [255 - q, 255, 0],
        [0, 255, q],
        [0, 255 - q, 255],
        [q, 0, 255],
        [255, 0, 255 - q]
      ][i % 6];
      const f = c => Math.floor(((((c * (s + 1)) >> 8) + 255 - s) * (v + 1)) / 256);
      return Neo.Color(f(r), f(g), f(b));
    }
    ColorHSV(h, s, v) {
      return Neo.ColorHSV(h, s, v);
    }
    setBrightness(v) {
      this.b = v;
    }
    clear() {
      this.px.fill(0);
    }
    numPixels() {
      return this.n;
    }
    fill(c, a, n) {
      const e = n ? Math.min(this.n, a + n) : this.n;
      for (let i = Math.max(0, a); i < e; i++) this.px[i] = c;
    }
    gamma32(c) {
      const g = x => Math.round(Math.pow(x / 255, 2.6) * 255);
      return Neo.Color(g((c >>> 16) & 255), g((c >>> 8) & 255), g(c & 255));
    }
  });

  R.lib.DHT = class DHT {
    constructor(pin, type) {
      this.pin = pin;
      this.type = type;
      this.last = -1e12;
      this.v = null;
      this.on = false;
    }
    begin() {
      this.on = true;
      io.pinMode(this.pin, 2);
    }
    *get() {
      if (R.us - this.last >= 1e6 || !this.v) {
        yield* until(R.us + 24000);
        this.v = this.on ? io.dht(this.pin, this.type) : null;
        this.last = R.us;
      }
      if (!this.v) problem('P_DHT_NONE', { pin: this.pin });
      return this.v;
    }
    *readTemperature(fahr) {
      const v = yield* this.get();
      return v ? Math.fround(fahr ? v.t * 1.8 + 32 : v.t) : NaN;
    }
    *readHumidity() {
      const v = yield* this.get();
      return v ? Math.fround(v.h) : NaN;
    }
  };

  const mem = io.eeprom || new Uint8Array(1024).fill(255);
  R.lib.EEPROM = {
    read: a => mem[R.ix(a, 1024, 'EEPROM')],
    length: () => 1024,
    *write(a, v) {
      mem[R.ix(a, 1024, 'EEPROM')] = v;
      yield* until(R.us + 3300);
    },
    *update(a, v) {
      if (mem[R.ix(a, 1024, 'EEPROM')] !== v) yield* R.lib.EEPROM.write(a, v);
    }
  };
};
