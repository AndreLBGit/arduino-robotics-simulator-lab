// A pretend Uno at the USB port of the browser, for the pictures and the browser tests. No real board is necessary.
// window.UNO holds its state: flash, sends, text (the lines that its sketch sends), used, none and slow.
(() => {
  const U = (window.UNO = {
    flash: new Uint8Array(32768).fill(255),
    sends: 0,
    pages: 0,
    text: ['0', '1', '2', '3', '4', '5'],
    open: false
  });
  let ctl,
    boot = false,
    inb = [],
    dtr,
    at = 0,
    timer;
  const out = a => {
    try {
      ctl.enqueue(Uint8Array.from(a));
    } catch {}
  };
  const port = {
    getInfo: () => ({ usbVendorId: 0x2341, usbProductId: 0x43 }),
    async open({ baudRate }) {
      if (U.used) {
        const e = new Error('Failed to open serial port.');
        e.name = 'NetworkError';
        throw e;
      }
      if (U.open) throw new Error('already open');
      U.open = true;
      U.baud = baudRate;
      boot = false;
      inb = [];
      this.readable = new ReadableStream({
        start: c => {
          ctl = c;
        },
        cancel() {}
      });
      this.writable = new WritableStream({
        write: b => {
          U.wrote = (U.wrote || '') + new TextDecoder().decode(b);
          if (boot) {
            inb.push(...b);
            eat();
          }
        }
      });
      clearInterval(timer);
      let i = 0;
      timer = setInterval(() => {
        if (!boot && U.open && U.baud === 9600) out(new TextEncoder().encode(U.text[i++ % U.text.length] + '\r\n'));
      }, 200);
    },
    async close() {
      U.open = false;
      clearInterval(timer);
      try {
        ctl.close();
      } catch {}
      this.readable = this.writable = null;
    },
    async setSignals(s) {
      if (s.dataTerminalReady && dtr === false) {
        boot = U.baud === 115200 && !U.dead;
        inb = [];
      }
      dtr = s.dataTerminalReady;
    }
  };
  function eat() {
    for (;;) {
      const c = inb[0],
        n = { 0x30: 2, 0x75: 2, 0x50: 2, 0x51: 2, 0x55: 4, 0x74: 5, 0x64: 5 + (inb[1] * 256 + inb[2] || 0) }[c];
      if (!n || inb.length < n) return;
      const m = inb.splice(0, n);
      let r = [];
      if (c === 0x75) r = [0x1e, 0x95, 0x0f];
      if (c === 0x55) at = (m[1] + m[2] * 256) * 2;
      if (c === 0x64) {
        U.flash.set(m.slice(4, -1), at);
        U.pages++;
      }
      if (c === 0x74) r = [...U.flash.subarray(at, at + m[1] * 256 + m[2])];
      if (c === 0x51) U.sends++;
      setTimeout(() => out([0x14, ...r, 0x10]), U.slow || 0);
    }
  }
  const s = new EventTarget();
  s.getPorts = async () => (U.known ? [port] : []);
  s.requestPort = async () => {
    if (U.none) {
      const e = new Error('No port selected');
      e.name = 'NotFoundError';
      throw e;
    }
    return port;
  };
  Object.defineProperty(navigator, 'serial', { value: s, configurable: true });
})();
