// The upload to a real Uno, tested with a pretend board that has the same start program.
import { readHex, FLASH } from '../lib/board/hex.js';
import { Uploader } from '../lib/board/upload.js';

// A board with the start program "optiboot". It answers only for a short time after a reset.
class FakeUno {
  constructor(o = {}) {
    Object.assign(
      this,
      { baud: 115200, sign: [0x1e, 0x95, 0x0f], text: '', flash: new Uint8Array(32768).fill(255) },
      o
    );
    this.out = [];
    this.in = [];
    this.starts = 0;
  }
  async open(baud) {
    this.now = baud;
    this.boot = false;
  }
  async close() {
    this.now = 0;
  }
  async signals({ dtr }) {
    if (dtr && this.dtr === false) {
      this.boot = this.now === this.baud && !this.dead;
      this.in = [];
      this.out.push(...Buffer.from(this.text)); // Text of the old sketch is still in the cable.
    }
    this.dtr = dtr;
  }
  async read() {
    return Uint8Array.from(this.out.splice(0, 20)); // USB gives the bytes in small groups.
  }
  async write(bytes) {
    if (!this.boot) return;
    this.in.push(...bytes);
    for (;;) {
      const c = this.in[0],
        n = { 0x30: 2, 0x75: 2, 0x50: 2, 0x51: 2, 0x55: 4, 0x74: 5, 0x64: 5 + (this.in[1] * 256 + this.in[2] || 0) }[c];
      if (!n || this.in.length < n) return;
      const m = this.in.splice(0, n);
      if (m.at(-1) !== 0x20) throw new Error('no end byte');
      let r = [];
      if (c === 0x75) r = this.sign;
      if (c === 0x55) this.at = (m[1] + m[2] * 256) * 2;
      if (c === 0x64) {
        if (this.at >= this.stopAt) {
          this.boot = false;
          return;
        }
        this.flash.set(m.slice(4, -1), this.at);
        if (this.damage === this.at) this.flash[this.at + 3] ^= 1;
      }
      if (c === 0x74) r = [...this.flash.subarray(this.at, this.at + m[1] * 256 + m[2])];
      if (c === 0x51) this.starts++;
      this.out.push(0x14, ...r, 0x10);
    }
  }
}
const line = (at, type, data) => {
  const b = [data.length, at >> 8, at & 255, type, ...data],
    sum = -b.reduce((s, x) => s + x, 0) & 255;
  return (
    ':' +
    [...b, sum]
      .map(x => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
};
const toHex = d => {
  const L = [];
  for (let i = 0; i < d.length; i += 16) L.push(line(i, 0, [...d.subarray(i, i + 16)]));
  return [...L, line(0, 1, []), ''].join('\n');
};

export default ({ test, ok, eq }) => {
  const program = Uint8Array.from({ length: 1000 }, (_, i) => (i * 37 + 11) & 255),
    fast = { pause: async () => {} };
  const fails = async (board, data = program) => {
    try {
      await new Uploader(board, fast).upload(data);
    } catch (e) {
      return e.code;
    }
    return 'no error';
  };

  test('HEX: the bytes come back', () => {
    eq([...readHex(toHex(program))], [...program]);
    eq([...readHex(line(4, 0, [1, 2]) + '\r\n' + line(0, 1, []))], [255, 255, 255, 255, 1, 2], 'a gap');
  });
  test('HEX: a damaged file gives an error', () => {
    const h = toHex(program);
    for (const bad of [
      '',
      'hello',
      h.replace('0B', '0C'),
      h.split('\n').slice(0, 3).join('\n'),
      h + ':00',
      line(FLASH, 0, [1]) + '\n' + line(0, 1, [])
    ]) {
      let e = null;
      try {
        readHex(bad);
      } catch (x) {
        e = x;
      }
      ok(e, 'no error for ' + bad.slice(0, 20));
    }
  });
  test('Upload: the program is on the board and starts', async () => {
    const b = new FakeUno({ text: 'Hello 0123 \x14 text of the old sketch\r\n' }),
      steps = [];
    eq(await new Uploader(b, fast).upload(program, n => steps.at(-1) !== n && steps.push(n)), 115200);
    eq([...b.flash.subarray(0, program.length)], [...program]);
    eq(b.starts, 1);
    eq(steps, ['connect', 'write', 'check', 'done']);
  });
  test('Upload: an old board uses a slower connection', async () => {
    eq(await new Uploader(new FakeUno({ baud: 57600 }), fast).upload(program), 57600);
  });
  test('Upload: each fault has its own message', async () => {
    eq(await fails(new FakeUno({ dead: true })), 'no-answer');
    eq(await fails(new FakeUno({ sign: [0x1e, 0x98, 0x01] })), 'wrong-chip');
    eq(await fails(new FakeUno({ damage: 256 })), 'verify');
    eq(await fails(new FakeUno({ stopAt: 512 })), 'write');
  });
};
