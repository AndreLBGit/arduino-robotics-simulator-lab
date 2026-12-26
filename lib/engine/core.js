// Shared helpers. No DOM access here: Node also runs this file.
import AS from '../as.js';

AS.util = (function () {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // Seeded random numbers. The same seed gives the same run.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Event queue: a binary heap in time order. Equal times keep their insert order.
  class Heap {
    constructor() {
      this.a = [];
      this.seq = 0;
    }
    get size() {
      return this.a.length;
    }
    peekTime() {
      return this.a.length ? this.a[0].t : Infinity;
    }
    push(t, fn) {
      const e = { t, fn, s: this.seq++, dead: false },
        a = this.a;
      let i = a.length;
      a.push(e);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].t < t || (a[p].t === t && a[p].s < e.s)) break;
        a[i] = a[p];
        i = p;
      }
      a[i] = e;
      return e;
    }
    pop() {
      const a = this.a,
        top = a[0],
        x = a.pop(),
        n = a.length;
      if (n) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && (a[c + 1].t < a[c].t || (a[c + 1].t === a[c].t && a[c + 1].s < a[c].s))) c++;
          if (x.t < a[c].t || (x.t === a[c].t && x.s < a[c].s)) break;
          a[i] = a[c];
          i = c;
        }
        a[i] = x;
      }
      return top;
    }
    clear() {
      this.a.length = 0;
    }
  }

  class Emitter {
    constructor() {
      this._h = {};
    }
    on(ev, fn) {
      (this._h[ev] || (this._h[ev] = [])).push(fn);
      return this;
    }
    off(ev, fn) {
      this._h[ev] = (this._h[ev] || []).filter(f => f !== fn);
    }
    emit(ev, ...args) {
      const h = this._h[ev];
      if (h) for (const f of h.slice()) f(...args);
    }
  }

  function trimNum(x) {
    return String(+x.toPrecision(3));
  }

  function ohms(r) {
    if (r >= 1e6) return trimNum(r / 1e6) + ' MΩ';
    if (r >= 1e3) return trimNum(r / 1e3) + ' kΩ';
    return trimNum(r) + ' Ω';
  }
  function farads(c) {
    if (c >= 1e-6) return trimNum(c * 1e6) + ' µF';
    return trimNum(c * 1e9) + ' nF';
  }
  function amps(i) {
    const a = Math.abs(i);
    if (a >= 1) return i.toFixed(2) + ' A';
    if (a >= 1e-4) return (i * 1e3).toFixed(1) + ' mA';
    if (a >= 1e-7) return (i * 1e6).toFixed(0) + ' µA';
    return '0 mA';
  }

  function editDistance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  // JS text <-> UTF-8 byte string. The simulated board works with bytes.
  function toBytes(s) {
    let out = '';
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (c < 0x80) out += ch;
      else if (c < 0x800) out += String.fromCharCode(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out += String.fromCharCode(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else
        out += String.fromCharCode(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function fromBytes(b) {
    let out = '',
      i = 0;
    while (i < b.length) {
      const c = b.charCodeAt(i);
      let n = 0,
        v = c;
      if (c >= 0xc2 && c < 0xe0) {
        n = 1;
        v = c & 31;
      } else if (c >= 0xe0 && c < 0xf0) {
        n = 2;
        v = c & 15;
      } else if (c >= 0xf0 && c < 0xf5) {
        n = 3;
        v = c & 7;
      }
      let ok = i + n < b.length || n === 0;
      for (let k = 1; ok && k <= n; k++) {
        const d = b.charCodeAt(i + k);
        if ((d & 0xc0) !== 0x80) ok = false;
        else v = (v << 6) | (d & 63);
      }
      if (n && ok) {
        out += String.fromCodePoint(v);
        i += n + 1;
      } else {
        out += c < 0x80 ? b[i] : '\ufffd';
        i++;
      }
    }
    return out;
  }

  return { clamp, rng, Heap, Emitter, ohms, farads, amps, editDistance, toBytes, fromBytes, trimNum };
})();
