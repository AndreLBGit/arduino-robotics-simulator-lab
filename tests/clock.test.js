// The clock DS3231: the part, its registers, its battery and the library RTClib.
export default ({ AS, test, ok, eq, near, print }) => {
  const LIB = '#include <RTClib.h>\nRTC_DS3231 rtc;\n',
    SHOW = `${LIB}void setup() { Serial.begin(9600); rtc.begin(); }
void loop() { Serial.println(rtc.now().timestamp()); delay(100); }`;
  const bench = (code, props = {}, skip = '') => {
    const b = AS.mk().power().at('ds3231', 'RTC1', 44, 36, props);
    for (const [hole, leg] of [
      ['bn24', 'GND'],
      ['bp24', 'VCC'],
      ['A4', 'SDA'],
      ['A5', 'SCL']
    ])
      if (leg !== skip) b.wire(hole, 'RTC1.' + leg);
    return b.done(code);
  };
  const live = (p, ms = 50) => {
    const s = new AS.Sim(p);
    ok(s.start(), 'does not start: ' + (s.problems()[0] || {}).message);
    s.runFor(ms);
    return s;
  };
  const lines = s => s.serial.split('\r\n').slice(0, -1),
    last = s => lines(s).at(-1),
    time = s => AS.clock.text(s.part('RTC1').def.now(s.part('RTC1'), s.us));
  const errors = s =>
    s
      .problems()
      .filter(p => p.severity !== 'info')
      .map(p => p.message);

  test('Clock: it runs with the time of the simulator', () => {
    const s = live(bench(SHOW, { time: '2026-12-28T07:29:50' }), 200);
    eq(last(s), '2026-12-28T07:29:50');
    s.runFor(15000);
    eq(last(s), '2026-12-28T07:30:05');
    eq(errors(s), [], 'problems');
  });
  test('Clock: midnight, 29 February and the end of a year', () => {
    for (const [from, to] of [
      ['2026-05-14T23:59:58', '2026-05-15T00:00:01'],
      ['2028-02-28T23:59:58', '2028-02-29T00:00:01'],
      ['2028-02-29T23:59:58', '2028-03-01T00:00:01'],
      ['2027-02-28T23:59:58', '2027-03-01T00:00:01'],
      ['2026-12-31T23:59:58', '2027-01-01T00:00:01'],
      ['2099-12-31T23:59:58', '2000-01-01T00:00:01']
    ])
      eq(last(live(bench(SHOW, { time: from }), 3500)), to, from);
  });
  test('Clock: adjust() sets the time, and it continues from there', () => {
    const s = live(
      bench(`${LIB}void setup() { Serial.begin(9600); rtc.begin(); delay(700);
  rtc.adjust(DateTime(2028, 2, 29, 23, 59, 57)); }
void loop() { Serial.println(rtc.now().timestamp()); delay(100); }`),
      1000
    );
    eq(last(s), '2028-02-29T23:59:57');
    s.runFor(3000);
    eq(last(s), '2028-03-01T00:00:00');
  });
  test('Clock: a new time in the panel sets the clock during a run', () => {
    const s = live(bench(SHOW), 500);
    s.setProp('RTC1', 'time', '2030-06-01T10:20:30');
    s.runFor(2150);
    eq(last(s), '2030-06-01T10:20:32');
    s.setProp('RTC1', 'time', 'wrong');
    s.runFor(1000);
    eq(last(s), '2030-06-01T10:20:33', 'a wrong text changes nothing');
  });
  test('Clock: a change of the circuit does not change the time', () => {
    const p = bench(SHOW, { time: '2026-01-01T00:00:00' }),
      s = live(p, 5000);
    p.parts.push({ id: 'LED9', kind: 'led', x: 60, y: 30, rot: 0, props: AS.parts.defaults('led') });
    s.update(p);
    s.runFor(1000);
    eq(last(s), '2026-01-01T00:00:05');
  });

  const POWER = `${LIB}void setup() { Serial.begin(9600); rtc.begin(); Serial.println(rtc.lostPower());
  if (rtc.lostPower()) rtc.adjust(DateTime(2026, 3, 4, 5, 6, 7)); Serial.println(rtc.lostPower()); }
void loop() { Serial.println(rtc.now().timestamp()); delay(100); }`;
  test('Clock: the battery keeps the time after a reset', () => {
    const s = live(
      bench(SHOW.replace('rtc.begin();', 'rtc.begin(); rtc.adjust(DateTime(2026, 3, 4, 5, 6, 7));')),
      4500
    );
    eq(last(s), '2026-03-04T05:06:11');
    s.stop();
    s.project.code = SHOW;
    ok(s.start());
    s.runFor(2000);
    eq(last(s), '2026-03-04T05:06:13');
    s.stop();
    s.setProp('RTC1', 'time', '2031-01-01T00:00:00');
    ok(s.start());
    s.runFor(1050);
    eq(last(s), '2031-01-01T00:00:01', 'a new time in the panel');
  });
  test('Clock: lostPower() is true only when the clock has no battery', () => {
    eq(lines(live(bench(POWER), 100)).slice(0, 2), ['0', '0'], 'with battery');
    const s = live(bench(POWER, { battery: false }), 1500);
    eq(lines(s).slice(0, 3), ['1', '0', '2026-03-04T05:06:07'], 'no battery');
    ok(s.start());
    s.runFor(100);
    eq(lines(s)[0], '1', 'after a reset');
  });
  test('Clock: with no battery, it starts at 1 January 2000 again after a power cut', () => {
    for (const [battery, want] of [
      [true, '2026-05-05T05:05:09'],
      [false, '2000-01-01T00:00:01']
    ]) {
      const p = bench(SHOW, { battery }),
        s = live(p, 500),
        wire = p.wires.find(w => w.b.pin === 'VCC');
      s.setProp('RTC1', 'time', '2026-05-05T05:05:05');
      s.runFor(1000);
      p.wires = p.wires.filter(w => w !== wire);
      s.update(p);
      s.runFor(2000);
      p.wires.push(wire);
      s.update(p);
      s.runFor(1500);
      eq(time(s), want, 'battery ' + battery);
    }
  });

  test('Clock: begin() is false and a problem shows when a wire is missing', () => {
    const code = `${LIB}void setup() { Serial.begin(9600); Serial.println(rtc.begin()); } void loop() {}`;
    eq(last(live(bench(code), 100)), '1');
    for (const leg of ['GND', 'VCC', 'SDA', 'SCL']) {
      const s = live(bench(code, {}, leg), 100);
      eq(last(s), '0', leg);
      ok(
        errors(s).some(m => m.includes('0x68')),
        leg + ': no problem text'
      );
    }
  });
  test('Clock: it also works with 3.3 V', () => {
    const p = bench(SHOW, { time: '2026-01-01T00:00:00' }, 'VCC');
    p.wires.push({
      id: 'w99',
      a: { part: 'uno', pin: '3V3' },
      b: { part: 'RTC1', pin: 'VCC' },
      color: '#d5342b',
      via: []
    });
    eq(last(live(p, 1050)), '2026-01-01T00:00:01');
  });
  test('Clock: the registers with Wire', () => {
    const s = live(
      bench(
        `#include <Wire.h>
void setup() { Serial.begin(9600); Wire.begin();
  Wire.beginTransmission(0x68); Wire.write(0); Wire.write(0x58); Wire.write(0x59); Wire.write(0x23); Wire.endTransmission();
  delay(3000);
  Wire.beginTransmission(0x68); Wire.write(0); Wire.endTransmission();
  Wire.requestFrom(0x68, 7);
  while (Wire.available()) { Serial.print(Wire.read(), HEX); Serial.print(" "); }
} void loop() {}`,
        { time: '2028-02-28T10:00:00' }
      ),
      3200
    );
    eq(s.serial.trim(), '1 0 0 2 29 2 28');
  });

  test('DateTime: the values and the constructors', () => {
    const top = '#include <RTClib.h>';
    eq(
      print(
        `DateTime t(2028, 2, 29, 13, 5, 9);
Serial.println(t.year()); Serial.println(t.month()); Serial.println(t.day()); Serial.println(t.hour());
Serial.println(t.minute()); Serial.println(t.second()); Serial.println(t.dayOfTheWeek()); Serial.println(t.twelveHour());
Serial.println(t.isPM()); Serial.println(t.isValid()); Serial.println(t.unixtime());`,
        top
      ),
      ['2028', '2', '29', '13', '5', '9', '2', '1', '1', '1', '1835442309']
    );
    eq(
      print(
        `DateTime later(DateTime(2027, 2, 28, 23, 59, 59).unixtime() + 1);
Serial.println(later.timestamp());
Serial.println(DateTime("Feb  9 2026", "07:08:09").timestamp());
Serial.println(DateTime(2027, 2, 29).isValid());
DateTime copy = later; later = DateTime(2030, 1, 1);
Serial.println(copy.year()); Serial.println(later.year());`,
        top
      ),
      ['2027-03-01T00:00:00', '2026-02-09T07:08:09', '0', '2027', '2030']
    );
  });
  test('DateTime: a copy, the ISO text, timestamp() and toString()', () => {
    eq(
      print(
        `DateTime a("2026-01-02T15:04:05"); DateTime b(a); DateTime c(later());
Serial.println(b.timestamp()); Serial.println(c.year());
Serial.println(DateTime("2027-05").timestamp());
Serial.println(a.timestamp(DateTime::TIMESTAMP_TIME)); Serial.println(a.timestamp(DateTime::TIMESTAMP_DATE));
char t[] = "DDD DD.MM.YYYY hh:mm:ss"; Serial.println(a.toString(t));
char u[] = "MMM D, YY hh:mm ap"; a.toString(u); Serial.println(u);`,
        LIB + 'DateTime later() { return DateTime(2031, 1, 1); }'
      ),
      [
        '2026-01-02T15:04:05',
        '2031',
        '2027-05-01T00:00:00',
        '15:04:05',
        '2026-01-02',
        'Fri 02.01.2026 15:04:05',
        'Jan D, 26 03:04 pm'
      ]
    );
  });
  test('DateTime: a function can return it, also with no parameters', () => {
    const s = live(
      bench(
        `${LIB}DateTime readClock();
DateTime later() { return DateTime(rtc.now().unixtime() + 60); }
void setup() { Serial.begin(9600); rtc.begin(&Wire); DateTime copy(rtc.now()); Serial.println(copy.timestamp());
  Serial.println(readClock().timestamp()); Serial.println(later().timestamp()); }
void loop() {}
DateTime readClock() { return rtc.now(); }`,
        { time: '2026-05-05T05:05:05' }
      ),
      200
    );
    eq(lines(s), ['2026-05-05T05:05:05', '2026-05-05T05:05:05', '2026-05-05T05:06:05']);
  });
  test('DateTime: __DATE__ and __TIME__ give the time of this computer', () => {
    const [t] = print('Serial.println(DateTime(F(__DATE__), F(__TIME__)).unixtime());', '#include <RTClib.h>'),
      now = new Date();
    near(+t, now / 1000 - now.getTimezoneOffset() * 60, 60);
  });
  test('DateTime: a clear message for a wrong use', () => {
    const first = (body, top = LIB) =>
      AS.cpp.compile(`${top}void setup() { ${body} } void loop() {}`).diagnostics.find(d => d.severity === 'error');
    ok(first('if (rtc.now() > rtc.now()) {}').hint.includes('unixtime'), 'compare');
    ok(first('DateTime t(2026, 1);'), 'two numbers');
    ok(first('DateTime t(1, 2, 3, 4, 5, 6, 7);').hint.includes('year, month, day'), 'too many values');
    ok(first('rtc.adjust(5);'), 'a number');
    ok(first('DateTime t;', '').hint.includes('#include <RTClib.h>'), 'no include');
  });

  test('Clock: a project file keeps a correct time only', () => {
    const load = time => AS.cleanProject(bench(SHOW, { time })).parts.find(p => p.id === 'RTC1').props.time,
      dflt = AS.parts.defaults('ds3231').time;
    eq(load('2028-02-29T23:59:58'), '2028-02-29T23:59:58');
    for (const bad of ['2027-02-29T00:00:00', '1999-01-01T00:00:00', '<b>', 5, null]) eq(load(bad), dflt, String(bad));
  });
  test('Clock: the panel can set the same time again', () => {
    const s = live(bench(SHOW, { time: '2026-12-28T07:29:50' }), 5050);
    s.setProp('RTC1', 'time', '2026-12-28T07:29:50');
    s.runFor(1100);
    eq(last(s), '2026-12-28T07:29:51', 'during a run');
    s.stop();
    s.setProp('RTC1', 'time', '2026-12-28T07:29:50');
    ok(s.start());
    s.runFor(1050);
    eq(last(s), '2026-12-28T07:29:51', 'before a run');
  });
  test('Clock: after Stop, the bench shows the time of the next run', () => {
    const s = live(bench(SHOW, { time: '2026-12-28T07:29:50' }), 5050),
      part = s.project.parts.find(p => p.id === 'RTC1'),
      shown = () => AS.clock.text(s.part('RTC1').def.shown(part, s.part('RTC1'), s.state !== 'idle').s);
    eq(shown(), '2026-12-28T07:29:55', 'during the run');
    s.stop();
    eq(shown(), '2026-12-28T07:29:55', 'after Stop');
    s.setProp('RTC1', 'time', '2026-12-28T07:29:50');
    eq(shown(), '2026-12-28T07:29:50', 'a new time');
    s.setProp('RTC1', 'battery', false);
    eq(shown(), '2000-01-01T00:00:00', 'no battery');
  });
  test('Clock: the bench can draw it with no run', () => {
    const d = AS.parts.get('ds3231');
    eq(AS.clock.text(d.now({ st: d.init(AS.parts.defaults('ds3231')) }, 0)), AS.parts.defaults('ds3231').time);
  });
  test('Wire test: the clock', () => {
    for (const [skip, text] of [
      ['', 'RTC1: OK'],
      ['GND', 'RTC1: NO SIGNAL'],
      ['SDA', 'RTC1: The test cannot check this part']
    ]) {
      const p = bench('', {}, skip),
        t = AS.wireTest(p),
        s = live({ ...p, code: t.code }, 6000);
      ok(s.serial.includes(text), skip + ': ' + s.serial);
    }
  });
};
