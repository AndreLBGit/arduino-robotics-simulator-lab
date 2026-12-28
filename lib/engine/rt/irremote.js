// The library IRremote. As version 4, it measures the light and dark times and waits for a pause of 8 ms.
import AS from '../../as.js';

const IDLE = 'idle',
  RECEIVING = 'receiving',
  COMPLETE = 'complete',
  GAP = 8000,
  NEC = 7,
  like = (us, want) => us > want * 0.75 && us < want * 1.25;

AS.addInfrared = function (R, io, problem) {
  R.lib.IRrecv = class IRrecv {
    constructor(pin) {
      this.pin = pin;
      this.on = false;
      this.state = IDLE;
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
      this.state = IDLE;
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
      io.irStart(this.pin, (lv, t) => this.pinChanges(lv, t));
    }
    stop() {
      this.on = false;
      io.irStart(this.pin, null);
    }
    resume() {
      if (this.state === COMPLETE) this.state = IDLE;
      this.firstReadAt = undefined;
    }
    isIdle() {
      return this.state === RECEIVING ? 0 : 1;
    }
    pinChanges(lv, t) {
      const us = t - this.edge;
      if (this.led) io.digitalWrite(13, lv ? 0 : 1);
      if (!lv && us > GAP) {
        if (this.state === RECEIVING) this.state = COMPLETE;
        else if (this.state === COMPLETE && this.firstReadAt !== undefined && t - this.firstReadAt > 2e6)
          problem('P_IR_RESUME');
        if (this.state === IDLE) {
          this.state = RECEIVING;
          this.raw = [];
          this.gap = us;
        }
      } else if (this.state === RECEIVING && this.raw.length < 100) this.raw.push(us);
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
      if (this.state === RECEIVING && this.dark && R.us - this.edge > GAP) this.state = COMPLETE;
      if (this.state !== COMPLETE) return 0;
      this.firstReadAt ??= R.us;
      this.readMessage();
      return 1;
    }
    readMessage() {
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
};
