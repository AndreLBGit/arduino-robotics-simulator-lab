// The library Keypad. It uses the same steps as version 3.1.1.
import AS from '../../as.js';

const IDLE = 0,
  PRESSED = 1,
  HOLD = 2,
  RELEASED = 3;

AS.addKeypad = function (R) {
  R.lib.Keypad = class Keypad {
    constructor(map, rows, cols, nr, nc) {
      this.map = map;
      this.rows = rows;
      this.cols = cols;
      this.nr = nr;
      this.nc = nc;
      this.debounce = 10;
      this.holdTime = 500;
      this.scannedAt = 0;
      this.pressedAt = 0;
      this.slots = Array.from({ length: 10 }, () => ({ ch: 0, code: -1, state: IDLE, changed: false }));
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
      this.debounce = Math.max(1, ms);
    }
    setHoldTime(ms) {
      this.holdTime = ms;
    }
    getKeys() {
      const f = R.f,
        slots = this.slots;
      if ((f.millis() - this.scannedAt) >>> 0 <= this.debounce) return 0;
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
      for (const k of slots) if (!k.state) Object.assign(k, { ch: 0, code: -1, changed: false });
      down.forEach((on, code) => {
        let k = slots.find(q => q.code === code);
        if (!k && on) {
          k = slots.find(q => !q.ch);
          if (k) Object.assign(k, { ch: this.char(Math.floor(code / this.nc), code % this.nc), code, state: IDLE });
        }
        if (k) this.updateKey(k, on);
      });
      this.scannedAt = f.millis();
      return slots.some(k => k.changed) ? 1 : 0;
    }
    updateKey(k, on) {
      const go = state => {
        k.state = state;
        k.changed = true;
      };
      k.changed = false;
      if (k.state === IDLE) {
        if (on) {
          go(PRESSED);
          this.pressedAt = R.f.millis();
        }
      } else if (k.state === PRESSED) {
        if (R.f.millis() - this.pressedAt > this.holdTime) go(HOLD);
        else if (!on) go(RELEASED);
      } else if (k.state === HOLD) {
        if (!on) go(RELEASED);
      } else go(IDLE);
    }
    getKey() {
      const k = this.slots[0];
      return this.getKeys() && k.changed && k.state === PRESSED ? k.ch : 0;
    }
    *waitForKey() {
      for (;;) {
        const k = this.getKey();
        if (k) return k;
        yield* R.until(R.us + 1000);
      }
    }
    isPressed(ch) {
      return this.slots.some(k => k.ch === ch && k.state === PRESSED && k.changed) ? 1 : 0;
    }
    getState() {
      return this.slots[0].state;
    }
    keyStateChanged() {
      return this.slots[0].changed ? 1 : 0;
    }
  };
};
