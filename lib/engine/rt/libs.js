// Library classes: Servo, Wire, LiquidCrystal_I2C, Adafruit_NeoPixel, Keypad, Stepper, IRremote, DHT, RTC_DS3231 and EEPROM.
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

  // The same steps as the Arduino library Keypad 3.1.1.
  R.lib.Keypad = class Keypad {
    constructor(map, rows, cols, nr, nc) {
      this.map = map;
      this.rows = rows;
      this.cols = cols;
      this.nr = nr;
      this.nc = nc;
      this.wait = 10;
      this.hold = 500;
      this.from = 0;
      this.holdT = 0;
      this.key = Array.from({ length: 10 }, () => ({ ch: 0, code: -1, state: 0, changed: false }));
    }
    char(r, c) {
      const { o, k } = this.map,
        n = r * this.nc + c;
      return typeof o[0] === 'object' ? o[k + Math.floor(n / o[0].length)][n % o[0].length] : o[k + n];
    }
    begin(map) {
      this.map = map;
    }
    setDebounceTime(ms) {
      this.wait = Math.max(1, ms);
    }
    setHoldTime(ms) {
      this.hold = ms;
    }
    getKeys() {
      const f = R.f,
        key = this.key;
      if ((f.millis() - this.from) >>> 0 <= this.wait) return 0;
      const pin = (p, i) => p.o[R.px(p, i, 'pins')],
        down = [];
      for (let r = 0; r < this.nr; r++) f.pinMode(pin(this.rows, r), 2);
      for (let c = 0; c < this.nc; c++) {
        const p = pin(this.cols, c);
        f.pinMode(p, 1);
        f.digitalWrite(p, 0);
        for (let r = 0; r < this.nr; r++) down[r * this.nc + c] = !f.digitalRead(pin(this.rows, r));
        f.digitalWrite(p, 1);
        f.pinMode(p, 0);
      }
      for (const k of key) if (!k.state) Object.assign(k, { ch: 0, code: -1, changed: false });
      down.forEach((on, code) => {
        let k = key.find(q => q.code === code);
        if (!k && on) {
          k = key.find(q => !q.ch);
          if (k) Object.assign(k, { ch: this.char(Math.floor(code / this.nc), code % this.nc), code, state: 0 });
        }
        if (k) this.next(k, on);
      });
      this.from = f.millis();
      return key.some(k => k.changed) ? 1 : 0;
    }
    // The states of a key: 0 = idle, 1 = pressed, 2 = hold, 3 = released.
    next(k, on) {
      const go = s => {
        k.state = s;
        k.changed = true;
      };
      k.changed = false;
      if (k.state === 0) {
        if (on) {
          go(1);
          this.holdT = R.f.millis();
        }
      } else if (k.state === 1) {
        if (R.f.millis() - this.holdT > this.hold) go(2);
        else if (!on) go(3);
      } else if (k.state === 2) {
        if (!on) go(3);
      } else go(0);
    }
    getKey() {
      const k = this.key[0];
      return this.getKeys() && k.changed && k.state === 1 ? k.ch : 0;
    }
    *waitForKey() {
      for (;;) {
        const k = this.getKey();
        if (k) return k;
        yield* until(R.us + 1000);
      }
    }
    isPressed(ch) {
      return this.key.some(k => k.ch === ch && k.state === 1 && k.changed) ? 1 : 0;
    }
    getState() {
      return this.key[0].state;
    }
    keyStateChanged() {
      return this.key[0].changed ? 1 : 0;
    }
  };

  // The same steps as the Arduino library Stepper 1.1.3.
  const PHASE = {
    2: ['01', '11', '10', '00'],
    4: ['1010', '0110', '0101', '1001']
  };
  R.lib.Stepper = class Stepper {
    constructor(n, ...pins) {
      this.n = n;
      this.pins = pins.filter(p => p >= 0);
      this.pos = 0;
      this.last = 0;
      this.gap = 0;
    }
    ready() {
      if (!this.on) for (const p of this.pins) R.f.pinMode(p, 1);
      this.on = true;
    }
    setSpeed(rpm) {
      this.ready();
      if (rpm <= 0) problem('P_STEP_SPEED', { rpm });
      // As in the real library, 0 or a negative number gives a wait of more than one hour.
      this.gap = rpm ? Math.trunc(Math.trunc(6e7 / this.n) / rpm) >>> 0 : 0xffffffff;
    }
    *step(steps) {
      this.ready();
      const table = PHASE[this.pins.length === 2 ? 2 : 4],
        d = Math.sign(steps);
      for (let left = Math.abs(steps); left > 0; left--) {
        yield* until(Math.max(R.us + 20, this.last + this.gap));
        this.last = R.us;
        this.pos = (this.pos + d + this.n) % this.n;
        const bits = table[this.pos % 4];
        this.pins.forEach((p, i) => R.f.digitalWrite(p, +bits[i]));
      }
    }
    version() {
      return 5;
    }
  };

  // The same steps as the Arduino library IRremote 4: it measures the light and dark times, and waits for a pause of 8 ms.
  const GAP = 8000,
    NEC = 7,
    like = (us, want) => us > want * 0.75 && us < want * 1.25;
  R.lib.IRrecv = class IRrecv {
    constructor(pin) {
      this.pin = pin;
      this.on = false;
      this.state = 'idle'; // idle, busy (a message arrives) or done (the sketch did not call resume)
      this.raw = [];
      this.edge = 0;
      this.last = { protocol: 0, address: 0, command: 0 };
      this.decodedIRData = { protocol: 0, address: 0, command: 0, decodedRawData: 0, numberOfBits: 0, flags: 0 };
    }
    begin(pin, led) {
      if (pin < 0 || pin > 19) {
        problem('P_BAD_PIN', { pin, what: 'begin' });
        return;
      }
      this.pin = pin;
      this.led = led;
      if (led) io.pinMode(13, 1);
      io.pinMode(pin, 0);
      this.state = 'idle';
      this.edge = R.us;
      this.start();
    }
    enableIRIn() {
      this.begin(this.pin, 0);
    }
    start() {
      if (this.pin < 0) return;
      this.on = true;
      this.resume();
      io.irStart(this.pin, (lv, t) => this.level(lv, t));
    }
    stop() {
      this.on = false;
      io.irStart(this.pin, null);
    }
    resume() {
      if (this.state === 'done') this.state = 'idle';
      this.readT = undefined;
    }
    isIdle() {
      return this.state === 'busy' ? 0 : 1;
    }
    // The pin changes. LOW = light.
    level(lv, t) {
      const us = t - this.edge;
      if (this.led) io.digitalWrite(13, lv ? 0 : 1);
      if (!lv && us > GAP) {
        if (this.state === 'busy')
          this.state = 'done'; // The sketch did not read this message.
        else if (this.state === 'done' && this.readT !== undefined && t - this.readT > 2e6) problem('P_IR_RESUME');
        if (this.state === 'idle') {
          this.state = 'busy';
          this.raw = [];
          this.gap = us;
        }
      } else if (this.state === 'busy' && this.raw.length < 100) this.raw.push(us);
      this.edge = t;
      this.dark = lv;
    }
    decode() {
      if (!this.on) {
        if (this.pin < 0) problem('P_IR_BEGIN');
        return 0;
      }
      const bad = io.irState(this.pin);
      if (bad) problem(bad === 'tone' ? 'P_IR_TONE' : 'P_IR_NONE', { pin: this.pin });
      if (this.state === 'busy' && this.dark && R.us - this.edge > GAP) this.state = 'done';
      if (this.state !== 'done') return 0;
      this.readT ??= R.us;
      this.read();
      return 1;
    }
    // Changes the times into an address and a command.
    read() {
      const w = this.raw,
        d = this.decodedIRData;
      Object.assign(d, { protocol: 0, address: 0, command: 0, decodedRawData: 0, numberOfBits: 0, flags: 0 });
      if (!like(w[0], 9000)) return;
      if (w.length === 3 && like(w[1], 2250)) {
        Object.assign(d, this.last, { flags: 1 });
        return;
      }
      if (w.length !== 67 || !like(w[1], 4500)) return;
      let bits = 0;
      for (let i = 0; i < 32; i++) if (w[3 + 2 * i] > 1125) bits += 2 ** i;
      const [a, b, c, e] = [0, 8, 16, 24].map(n => (bits >>> n) & 255);
      if ((c ^ e) !== 255) return;
      this.last = { protocol: NEC, address: (a ^ b) === 255 ? a : a + 256 * b, command: c };
      Object.assign(d, this.last, { decodedRawData: bits, numberOfBits: 32 });
    }
    getProtocolString() {
      return this.decodedIRData.protocol === NEC ? 'NEC' : 'UNKNOWN';
    }
    *printIRResultShort(serial) {
      const d = this.decodedIRData,
        hex = n => '0x' + n.toString(16).toUpperCase(),
        ticks = n => Math.min(65535, Math.round(n / 50)) * 50, // The library counts in steps of 50 microseconds.
        time = this.raw.reduce((sum, n) => sum + ticks(n), 0);
      yield* serial.w$(
        `Protocol=${this.getProtocolString()} ` +
          (d.protocol
            ? `Address=${hex(d.address)}, Command=${hex(d.command)}, ` +
              (d.flags & 1 ? 'Repeat' : `Raw-Data=${hex(d.decodedRawData)}, ${d.numberOfBits} bits, LSB first`) +
              `, Gap=${ticks(this.gap)}us, Duration=${time}us`
            : `${(this.raw.length + 1) >> 1} bits (incl. gap and start) received`) +
          '\r\n'
      );
    }
  };
  R.IRData$clone = d => ({ ...d });
  R.lib.IrReceiver = new R.lib.IRrecv(-1);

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

  // The date and the time of RTClib 2. The years go from 2000 to 2099.
  const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec',
    two = n => String(n).padStart(2, '0');
  const DateTime = (R.lib.DateTime = class DateTime {
    constructor(...v) {
      if (typeof v[0] === 'object' && v.length === 1) {
        // "2026-12-28T07:30:00". A short text gets the rest from 2000-01-01T00:00:00.
        const t = R.cs(v[0]).slice(0, 19);
        v = (t + '2000-01-01T00:00:00'.slice(t.length)).split(/\D/).map(Number);
      } else if (v.length === 1) {
        const d = new Date(Math.max(v[0], 946684800) * 1000);
        v = [
          d.getUTCFullYear(),
          d.getUTCMonth() + 1,
          d.getUTCDate(),
          d.getUTCHours(),
          d.getUTCMinutes(),
          d.getUTCSeconds()
        ];
      } else if (v.length === 2) {
        const [mon, day, year] = R.cs(v[0]).trim().split(/\s+/),
          [h, m, s] = R.cs(v[1]).split(':');
        v = [+year, MONTHS.indexOf(mon) / 3 + 1, +day, +h, +m, +s].map(n => n || 0);
      }
      this.v = v.map(n => n & 255);
      this.v[0] = 2000 + ((v[0] >= 2000 ? v[0] - 2000 : v[0]) & 255);
    }
    year() {
      return this.v[0];
    }
    month() {
      return this.v[1];
    }
    day() {
      return this.v[2];
    }
    hour() {
      return this.v[3];
    }
    minute() {
      return this.v[4];
    }
    second() {
      return this.v[5];
    }
    unixtime() {
      const [y, mo, d, h, mi, s] = this.v;
      return (Date.UTC(y, mo - 1, d, h, mi, s) / 1000) >>> 0;
    }
    dayOfTheWeek() {
      return new Date(this.unixtime() * 1000).getUTCDay();
    }
    twelveHour() {
      return this.v[3] % 12 || 12;
    }
    isPM() {
      return this.v[3] >= 12 ? 1 : 0;
    }
    isValid() {
      return this.v[0] < 2100 && new DateTime(this.unixtime()).v.join() === this.v.join() ? 1 : 0;
    }
    timestamp(part = 0) {
      const [y, ...r] = this.v,
        [mo, d, h, mi, s] = r.map(two),
        date = `${y}-${mo}-${d}`,
        time = `${h}:${mi}:${s}`;
      return part === 1 ? time : part === 2 ? date : date + 'T' + time;
    }
    // Writes the values into the text of the sketch, in the same order as RTClib.
    toString(p) {
      const b = [...R.cs(p)],
        n = b.length,
        [y, mo, d, h, mi, s] = this.v,
        half = /ap|AP/.test(b.join('')),
        put = (i, mark, text) => {
          if (b.slice(i, i + mark.length).join('') !== mark) return false;
          b.splice(i, mark.length, ...text);
          return true;
        };
      for (let i = 0; i < n - 1; i++) {
        put(i, 'hh', two(half ? this.twelveHour() : h));
        put(i, 'mm', two(mi));
        put(i, 'ss', two(s));
        put(i, 'DDD', 'SunMonTueWedThuFriSat'.substr(3 * this.dayOfTheWeek(), 3)) || put(i, 'DD', two(d));
        put(i, 'MMM', MONTHS.substr(3 * (mo - 1), 3).padEnd(3)) || put(i, 'MM', two(mo));
        put(i, 'YYYY', String(y)) || put(i, 'YY', two(y % 100));
        put(i, 'AP', h >= 12 ? 'PM' : 'AM') || put(i, 'ap', h >= 12 ? 'pm' : 'am');
      }
      for (let i = 0; i < n; i++) p.o[p.k + i] = b[i].charCodeAt(0);
      return p;
    }
    show$() {
      return this.timestamp().replace('T', ' ');
    }
  });

  const RTC = 0x68,
    bcd = n => (Math.floor(n / 10) << 4) | (n % 10),
    dec = b => (b >> 4) * 10 + (b & 15);
  R.lib.RTC_DS3231 = class RTC_DS3231 {
    // Sends bytes to the clock and reads n bytes. The first byte is the number of the register.
    *talk(bytes, n = 0) {
      yield* until(R.us + 100 * (2 + bytes.length + n));
      const d = dev(RTC);
      if (!d) return null;
      d.write(bytes, R.us);
      return n ? d.read(n, R.us) : [];
    }
    *begin() {
      return (yield* this.talk([])) ? 1 : 0;
    }
    *now() {
      const r = yield* this.talk([0], 7);
      if (!r) return new DateTime(2000, 1, 1, 0, 0, 0);
      return new DateTime(2000 + dec(r[6]), dec(r[5] & 127), dec(r[4]), dec(r[2]), dec(r[1]), dec(r[0] & 127));
    }
    *adjust(time) {
      const [y, mo, d, h, mi, s] = time.v;
      yield* this.talk([0, bcd(s), bcd(mi), bcd(h), time.dayOfTheWeek() || 7, bcd(d), bcd(mo), bcd(y % 100)]);
      const r = yield* this.talk([15], 1);
      if (r) yield* this.talk([15, r[0] & 127]);
    }
    *lostPower() {
      const r = yield* this.talk([15], 1);
      return r && r[0] >> 7 ? 1 : 0;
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
