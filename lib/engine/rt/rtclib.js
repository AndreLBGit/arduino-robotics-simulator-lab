// The library RTClib. As in version 2, the years go from 2000 to 2099.
import AS from '../../as.js';

const MONTHS = 'JanFebMarAprMayJunJulAugSepOctNovDec',
  two = n => String(n).padStart(2, '0'),
  ADDRESS = 0x68,
  STATUS = 15,
  { fromBcd } = AS.clock;

AS.addClock = function (R) {
  const DateTime = (R.lib.DateTime = class DateTime {
    constructor(...v) {
      if (typeof v[0] === 'object' && v.length === 1) {
        const t = R.cs(v[0]).slice(0, 19);
        v = (t + '2000-01-01T00:00:00'.slice(t.length)).split(/\D/).map(Number);
      } else if (v.length === 1) {
        v = AS.clock.fields(Math.max(v[0], AS.clock.Y2K));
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
      return AS.clock.weekday(this.unixtime());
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
    // The order of the replacements is the same as in RTClib, so a wrong text gives the same result.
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

  R.lib.RTC_DS3231 = class RTC_DS3231 {
    *talk(bytes, n = 0) {
      yield* R.until(R.us + 100 * (2 + bytes.length + n));
      const d = R.device(ADDRESS);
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
      return new DateTime(
        2000 + fromBcd(r[6]),
        fromBcd(r[5] & 127),
        fromBcd(r[4]),
        fromBcd(r[2]),
        fromBcd(r[1]),
        fromBcd(r[0] & 127)
      );
    }
    *adjust(time) {
      yield* this.talk([0, ...AS.clock.registers(time.v, time.dayOfTheWeek())]);
      const r = yield* this.talk([STATUS], 1);
      if (r) yield* this.talk([STATUS, r[0] & 127]);
    }
    *lostPower() {
      const r = yield* this.talk([STATUS], 1);
      return r && r[0] >> 7 ? 1 : 0;
    }
  };
};
