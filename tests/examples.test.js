// Each example must compile and run with no problem. Some have one more check of the result.
export default ({ AS, test, ok, eq, near }) => {
  const more = {
    rainbow: s => ok(s.part('NEO1').st.px.length === 8 && s.part('NEO1').st.px.some(c => c[0] !== c[1]), 'no colors'),
    alarm: s => {
      s.act('PIR1', 'motion');
      s.runFor(500);
      ok(s.part('BZ1').st.f > 500, 'no sound');
    },
    weather: s => {
      const P = s.part('LCD1');
      ok(P.def.row(P, 0).includes('23 C'), P.def.row(P, 0));
      ok(P.def.row(P, 1).includes('48 %'));
    },
    reaction: s => {
      for (let i = 0; i < 100 && s.part('LED1').st.b < 0.3; i++) s.runFor(50);
      s.runFor(200);
      s.press('BTN1', true);
      s.runFor(100);
      s.press('BTN1', false);
      s.runFor(300);
      ok(/Time: 2\d\d ms/.test(s.serial), s.serial);
    },
    charge: s => {
      const v = s.serial.trim().split('\r\n').map(Number);
      ok(v[2] < 1.5 && Math.max(...v) > 4.5, v.slice(0, 5).join());
    },
    scanner: s => ok(s.serial.includes('Device at 0x3F'), s.serial),
    hbridge: s => {
      ok(s.part('M1').st.rpm > 1500, 'rpm ' + s.part('M1').st.rpm);
      s.runFor(3000);
      ok(s.part('M1').st.rpm < -1500, 'rpm back ' + s.part('M1').st.rpm);
    },
    'parking-sensor': s => {
      const buzzer = s.part('BZ1').st;
      const countBeeps = cm => {
        s.setProp('SONAR1', 'cm', cm);
        s.runFor(900);
        const start = buzzer.seg.length;
        s.runFor(2000);
        const beeps = buzzer.seg.slice(start).filter(q => q.f > 0);
        for (const beep of beeps) near(beep.f, 900, 20);
        return beeps.length;
      };
      const far = countBeeps(80),
        medium = countBeeps(40),
        close = countBeeps(10);
      ok(far > 0 && far < medium && medium < close, [far, medium, close].join(', '));
      eq(countBeeps(150), 0, 'outside warning range');
      eq(buzzer.f, 0);
      eq(countBeeps(401), 0, 'echo timeout');
      eq(buzzer.f, 0);
      ok(countBeeps(10) > medium, 'warning resumes when an obstacle returns');
      eq(
        s
          .problems()
          .filter(p => p.severity !== 'info')
          .map(p => p.message),
        [],
        'problems after distance changes'
      );
    },
    joystick: s => {
      near(s.part('SERVO1').st.angle, 90, 2, 'middle');
      s.setProp('JOY1', 'x', 1);
      s.act('JOY1', 'push');
      s.runFor(200);
      ok(s.part('LED1').st.b > 0.5, 'the LED is off');
      s.runFor(800);
      near(s.part('SERVO1').st.angle, 0, 2, 'right');
      ok(s.part('LED1').st.b < 0.1, 'the LED is on');
    },
    'ir-remote': s => {
      const arm = s.part('SERVO1').st,
        tap = (key, ms) => {
          s.press('REMOTE1', true, key);
          s.runFor(ms);
          s.press('REMOTE1', false, key);
          s.runFor(400);
        };
      near(arm.angle, 90, 2, 'start');
      tap('LEFT', 50);
      near(arm.angle, 95, 2, 'one step');
      tap('LEFT', 1100);
      ok(arm.angle > 135, 'a key that stays down moves the arm again and again');
      tap('RIGHT', 4000);
      near(arm.angle, 0, 2, 'the end');
      tap('OK', 1000);
      ok(s.part('LED1').st.b > 0.5, 'the LED is on, one time for a long press');
      tap('OK', 50);
      ok(s.part('LED1').st.b < 0.1, 'the LED is off');
    },
    'relay-fan': s => {
      const fan = s.part('M1').st;
      for (const [temp, on] of [
        [24, false],
        [30, true],
        [27, true],
        [24, false]
      ]) {
        s.setProp('TMP1', 'temp', temp);
        s.runFor(4000);
        eq(fan.rpm > 1000, on, temp + ' degrees');
      }
    },
    clock: s => {
      const lcd = s.part('LCD1');
      eq([lcd.def.row(lcd, 0).trim(), lcd.def.row(lcd, 1).trim()], ['07:29:51', '28.12.2026']);
      eq(s.part('BZ1').st.f, 0, 'too early');
      s.runFor(8600);
      near(s.part('BZ1').st.f, 880, 20, 'alarm');
      s.runFor(10500);
      eq(s.part('BZ1').st.f, 0, 'the alarm does not stop');
    },
    oled: s => {
      const P = s.part('OLED1'),
        point = () => [...Array(44).keys()].map(i => i + 18).find(y => P.def.pixel(P.st, 125, y));
      ok(P.def.text(P.st, 0, 2).startsWith('2.5'), P.def.text(P.st, 0, 2));
      for (const [pos, text, row] of [
        [0, '0.00 V', 62],
        [1, '5.00 V', 18]
      ]) {
        s.setProp('POT1', 'pos', pos);
        s.runFor(300);
        ok(P.def.text(P.st, 0, 2).startsWith(text), P.def.text(P.st, 0, 2));
        ok(P.def.pixel(P.st, 125, row), 'the point is in row ' + point());
      }
    },
    keypad: s => {
      const type = keys => {
        for (const k of keys) {
          s.press('KEYPAD1', true, k);
          s.runFor(100);
          s.press('KEYPAD1', false, k);
          s.runFor(100);
        }
        s.runFor(700);
      };
      type('1234#');
      ok(s.serial.includes('Wrong code'), s.serial);
      near(s.part('SERVO1').st.angle, 0, 2, 'wrong code');
      type('2580#');
      near(s.part('SERVO1').st.angle, 90, 2, 'correct code');
      ok(s.part('LED1').st.b > 0.5, 'the LED is off');
      type('*');
      near(s.part('SERVO1').st.angle, 0, 2, 'closed again');
      ok(s.part('LED1').st.b < 0.1, 'the LED is on');
    },
    stepper: s => {
      const m = s.part('STEP1').st;
      for (const pos of [0.25, 0.75, 0.5, 0, 1]) {
        s.setProp('POT1', 'pos', pos);
        s.runFor(6000);
        near(Math.abs(m.angle), pos * 360, 2, 'knob at ' + pos);
      }
    },
    remote: s => {
      s.serialSend('F');
      s.runFor(1000);
      ok(s.part('BOT1').st.path > 0.1, 'path ' + s.part('BOT1').st.path);
      s.serialSend('S');
      s.runFor(1200);
      near(s.part('BOT1').st.v, 0, 0.01);
    }
  };
  for (const e of AS.examples)
    test(e.title, () => {
      const s = new AS.Sim(e.make());
      ok(
        s.start(),
        'does not start: ' +
          s
            .problems()
            .map(p => p.message)
            .join()
      );
      s.runFor(1900);
      eq(
        s
          .problems()
          .filter(p => p.severity !== 'info')
          .map(p => p.message),
        [],
        'problems'
      );
      if (more[e.id]) more[e.id](s);
    });
};
