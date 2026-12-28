// Dates and times for the DS3231 clock, the RTClib library and the panel. All times are UTC seconds since 1970.
import AS from '../as.js';

const Y2K = 946684800,
  toBcd = n => (Math.floor(n / 10) << 4) | (n % 10);

AS.clock = {
  Y2K,
  fromBcd: b => (b >> 4) * 10 + (b & 15),
  read(text) {
    const m = /^(20\d\d)-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(text);
    if (!m) return null;
    const s = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) / 1000;
    // Date.UTC() changes 30 February to 1 or 2 March, so the text must be the same after a round trip.
    return AS.clock.text(s) === text.slice(0, 16) + ':' + (m[6] || '00') ? s : null;
  },
  text: s => new Date(s * 1000).toISOString().slice(0, 19),
  show(s) {
    const d = new Date(s * 1000),
      name = o => d.toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
    return `${name({ weekday: 'long' })} ${name({ day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toISOString().slice(11, 19)}`;
  },
  fields(s) {
    const d = new Date(s * 1000);
    return [
      d.getUTCFullYear(),
      d.getUTCMonth() + 1,
      d.getUTCDate(),
      d.getUTCHours(),
      d.getUTCMinutes(),
      d.getUTCSeconds()
    ];
  },
  weekday: s => new Date(s * 1000).getUTCDay(),
  // Registers 0 to 6 of the DS3231. The chip counts the weekdays from 1 to 7, so Sunday is 7.
  registers: ([year, month, day, hour, minute, second], weekday) =>
    [second, minute, hour, weekday || 7, day, month, year % 100].map(toBcd)
};
