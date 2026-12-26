// Sends a program to an Arduino Uno through its start program (bootloader). The protocol is STK500 version 1.
// io: { open(baud), close(), signals({ dtr, rts }), write(bytes), read(ms) }. read gives the next bytes, or no bytes after ms.
const PAGE = 128,
  END = 0x20,
  IN_SYNC = 0x14,
  OK = 0x10,
  SIGN = [0x1e, 0x95, 0x0f]; // ATmega328P

export class BoardError extends Error {
  /** @param code no-answer, wrong-chip, write, verify or unplugged */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
const wait = ms => new Promise(r => setTimeout(r, ms));

export class Uploader {
  constructor(io, { pause = wait } = {}) {
    this.io = io;
    this.pause = pause;
    this.buf = [];
  }
  async take(n, ms) {
    const stop = Date.now() + ms;
    while (this.buf.length < n) {
      const left = stop - Date.now();
      if (left <= 0) return null;
      this.buf.push(...(await this.io.read(left)));
    }
    return this.buf.splice(0, n);
  }
  // Sends a command. Returns its n answer bytes, or null if the answer is wrong or late.
  async ask(bytes, n = 0, ms = 1000) {
    await this.io.write(Uint8Array.from([...bytes, END]));
    const r = await this.take(n + 2, ms);
    return r && r[0] === IN_SYNC && r[n + 1] === OK ? r.slice(1, n + 1) : null;
  }
  async reset() {
    await this.io.signals({ dtr: false, rts: false });
    await this.pause(100);
    await this.io.signals({ dtr: true, rts: true });
    await this.pause(100);
  }
  // The start program listens for about one second after a reset. Old text of the sketch can be in the way.
  async sync() {
    for (let i = 0; i < 6; i++) {
      this.buf = [];
      await this.io.write(Uint8Array.from([0x30, END]));
      for (;;) {
        const r = await this.take(1, 120);
        if (!r) break;
        if (r[0] !== IN_SYNC) continue;
        const o = await this.take(1, 120);
        if (o && o[0] === OK) {
          // Late answers of the first tries must not mix with the next command.
          for (;;) {
            this.buf = [];
            if (!(await this.io.read(60)).length) return true;
          }
        }
      }
    }
    return false;
  }
  async connect() {
    // New boards use 115200 baud. Old Nano boards use 57600.
    for (const baud of [115200, 57600, 115200]) {
      await this.io.open(baud);
      await this.reset();
      if (await this.sync()) return baud;
      await this.io.close();
    }
    throw new BoardError('no-answer', 'The board does not answer.');
  }
  /** Writes the program and reads it back. step(name, part): part goes from 0 to 1. */
  async upload(data, step = () => {}) {
    step('connect', 0);
    const baud = await this.connect();
    const sign = await this.ask([0x75], 3);
    if (!sign || sign.some((x, i) => x !== SIGN[i]))
      throw new BoardError('wrong-chip', 'This board does not have the chip of the Uno.');
    if (!(await this.ask([0x50]))) throw new BoardError('no-answer', 'The board does not start the upload.');
    const pages = Math.ceil(data.length / PAGE),
      page = i => {
        const p = new Uint8Array(PAGE).fill(255);
        p.set(data.subarray(i * PAGE, (i + 1) * PAGE));
        return p;
      },
      goto = async i => {
        const a = (i * PAGE) / 2;
        return this.ask([0x55, a & 255, a >> 8]);
      };
    for (let i = 0; i < pages; i++) {
      step('write', i / pages);
      if (!(await goto(i)) || !(await this.ask([0x64, 0, PAGE, 0x46, ...page(i)])))
        throw new BoardError('write', 'The connection stopped during the upload.');
    }
    for (let i = 0; i < pages; i++) {
      step('check', i / pages);
      const r = (await goto(i)) && (await this.ask([0x74, 0, PAGE, 0x46], PAGE)),
        want = page(i);
      if (!r) throw new BoardError('write', 'The connection stopped during the check.');
      if (r.some((x, k) => x !== want[k])) throw new BoardError('verify', 'The program on the board is not correct.');
    }
    await this.ask([0x51]); // The board now starts the sketch.
    step('done', 1);
    return baud;
  }
}
