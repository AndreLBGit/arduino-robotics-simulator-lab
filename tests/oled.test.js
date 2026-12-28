// The OLED display 128x64: each shape, the text, the bus and the memory.
export default ({ AS, test, ok, eq, near }) => {
  const HEAD = '#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n',
    BEGIN = 'display.begin(SSD1306_SWITCHCAPVCC, 0x3C); display.clearDisplay(); display.setTextColor(SSD1306_WHITE);';
  const circuit = (code, { addr = '0x3C', vcc = 'bp24', sda = 'A4', scl = 'A5' } = {}) => {
    const b = AS.mk().power().at('oled', 'OLED1', 42, 24, { addr }).wire('bn24', 'OLED1.GND');
    if (vcc) b.wire(vcc, 'OLED1.VCC');
    return b.wire(sda, 'OLED1.SDA').wire(scl, 'OLED1.SCL').done(code);
  };
  const live = (code, o, ms = 200) => {
    const s = new AS.Sim(circuit(code, o));
    ok(s.start(), (s.problems()[0] || {}).message);
    s.runFor(ms);
    const P = s.part('OLED1');
    return {
      s,
      st: P.st,
      on: (x, y) => P.def.pixel(P.st, x, y),
      count: () => P.def.count(P.st),
      text: (...a) => P.def.text(P.st, ...a),
      codes: () => s.problems().map(p => p.code)
    };
  };
  const sketch = (body, top = '', end = 'display.display();') =>
    `${HEAD}${top}\nAdafruit_SSD1306 display(128, 64, &Wire, -1);\nvoid setup() { Serial.begin(9600); ${BEGIN}\n${body}\n${end} }\nvoid loop() {}`;
  const draw = (body, top) => {
    const r = live(sketch(body, top));
    eq(
      r.s
        .problems()
        .filter(p => p.severity !== 'info')
        .map(p => p.message),
      [],
      'problems'
    );
    return r;
  };
  // The picture as text, for small shapes at the top left corner.
  const art = (r, w, h) =>
    Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (r.on(x, y) ? '#' : '.')).join(''));

  test('OLED: drawPixel sets one pixel, and a pixel outside does nothing', () => {
    const r = draw(
      'display.drawPixel(0, 0, SSD1306_WHITE); display.drawPixel(127, 63, WHITE); display.drawPixel(128, 0, WHITE); display.drawPixel(5, -1, WHITE);'
    );
    eq([r.count(), r.on(0, 0), r.on(127, 63)], [2, true, true]);
  });
  test('OLED: the number of pixels of each shape', () => {
    for (const [code, n] of [
      ['display.drawLine(0, 0, 127, 63, WHITE);', 128],
      ['display.drawLine(10, 60, 12, 1, WHITE);', 60],
      ['display.drawLine(3, 9, 3, 2, WHITE);', 8],
      ['display.drawRect(10, 10, 20, 8, WHITE);', 2 * 20 + 2 * 8 - 4],
      ['display.fillRect(10, 10, 20, 8, WHITE);', 160],
      ['display.fillRect(120, 60, 20, 20, WHITE);', 8 * 4],
      ['display.drawRoundRect(0, 0, 10, 10, 2, WHITE);', 32],
      ['display.fillTriangle(0, 0, 0, 9, 9, 9, WHITE);', 55],
      ['display.fillScreen(WHITE);', 8192],
      ['display.fillRect(0, 0, 10, 10, WHITE); display.fillRect(0, 0, 5, 10, BLACK);', 50],
      ['display.fillRect(0, 0, 10, 10, WHITE); display.fillRect(5, 0, 10, 10, INVERSE);', 100]
    ])
      eq(draw(code).count(), n, code);
  });
  test('OLED: a circle and a filled circle have the correct form', () => {
    eq(art(draw('display.drawCircle(3, 3, 3, WHITE);'), 7, 7), [
      '..###..',
      '.#...#.',
      '#.....#',
      '#.....#',
      '#.....#',
      '.#...#.',
      '..###..'
    ]);
    eq(art(draw('display.fillCircle(3, 3, 3, WHITE);'), 7, 7), [
      '..###..',
      '.#####.',
      '#######',
      '#######',
      '#######',
      '.#####.',
      '..###..'
    ]);
    const line = draw('display.drawCircle(64, 32, 20, WHITE);'),
      full = draw('display.fillCircle(64, 32, 20, WHITE);');
    eq(line.count(), 112, 'circle');
    near(full.count(), Math.PI * 20.5 ** 2, 40, 'filled circle');
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (line.on(x, y)) ok(full.on(x, y), `${x}, ${y}`);
  });
  test('OLED: drawBitmap reads a picture from PROGMEM', () => {
    const top = 'const unsigned char PROGMEM arrow[] = {\n  0b00011000, 0b10000000,\n  0b11111111, 0b10000000\n};';
    const r = draw('display.drawBitmap(0, 0, arrow, 9, 2, SSD1306_WHITE);', top);
    eq(art(r, 10, 3), ['...##...#.', '#########.', '..........']);
    eq(draw('display.drawBitmap(0, 0, arrow, 9, 2, BLACK, WHITE);', top).count(), 18 - 12, 'with a background');
  });
  test('OLED: text in two sizes, at a place and on a new line', () => {
    const r = draw(
      'display.println("Hello, robot!"); display.print(2.5); display.print(F(" V")); display.setTextSize(2); display.setCursor(12, 24); display.print(123); display.setTextSize(1); display.setCursor(0, 48); display.print("20"); display.write(247); display.print("C");'
    );
    eq([r.text(0), r.text(8), r.text(24, 2, 12), r.text(48)], ['Hello, robot!', '2.50 V', '123', '20°C']);
    eq(art(draw('display.print("A");'), 6, 8), [
      '..#...',
      '.#.#..',
      '#...#.',
      '#...#.',
      '#####.',
      '#...#.',
      '#...#.',
      '......'
    ]);
  });
  test('OLED: a long text continues on the next line', () => {
    const r = draw('display.print("1234567890123456789012345");');
    eq([r.text(0), r.text(8)], ['123456789012345678901', '2345']);
    const off = draw('display.setTextWrap(false); display.print("1234567890123456789012345");');
    eq([off.text(0), off.text(8)], ['123456789012345678901', '']);
  });
  test('OLED: text with a background replaces the old text', () => {
    const r = draw(
      'display.setTextColor(WHITE, BLACK); display.print("88"); display.setCursor(0, 0); display.print("11");'
    );
    eq(r.text(0), '11');
  });
  test('OLED: rotation turns the picture', () => {
    const r = draw(
      'display.setRotation(1); display.drawPixel(0, 0, WHITE); Serial.print(display.width()); Serial.print(" "); Serial.print(display.height());'
    );
    eq([r.on(127, 0), r.count(), r.s.serial], [true, 1, '64 128']);
    ok(draw('display.setRotation(2); display.drawPixel(0, 0, WHITE);').on(127, 63), 'half turn');
  });

  test('OLED: a sketch with no display() shows nothing and gives a tip', () => {
    const r = live(sketch('display.fillScreen(WHITE); display.print("Hello");', '', ''));
    eq(r.count(), 0);
    ok(r.codes().includes('P_OLED_DISPLAY'), r.codes().join());
  });
  test('OLED: the old picture stays until the next display()', () => {
    const r = live(
      `${HEAD}Adafruit_SSD1306 display(128, 64, &Wire, -1);
void setup() { ${BEGIN} display.fillRect(0, 0, 10, 10, WHITE); display.display(); delay(200); display.clearDisplay(); delay(200); display.display(); }
void loop() {}`,
      {},
      300
    );
    eq(r.count(), 100, 'after clearDisplay()');
    r.s.runFor(300);
    eq(r.count(), 0, 'after display()');
  });
  test('OLED: text with no setTextColor() does not show and gives a tip', () => {
    const r = live(sketch('display.print("Hi");').replace('display.setTextColor(SSD1306_WHITE);', ''));
    eq(r.count(), 0);
    ok(r.codes().includes('P_OLED_COLOR'), r.codes().join());
  });
  test('OLED: a sketch that draws before begin() gives a tip', () => {
    const r = live(sketch('display.fillScreen(WHITE);').replace(BEGIN, ''));
    eq(r.count(), 0);
    ok(r.codes().includes('P_OLED_BEGIN'), r.codes().join());
  });

  test('OLED: the two addresses, and a wrong address', () => {
    const code = sketch('display.fillScreen(WHITE);');
    eq(live(code.replace('0x3C', '0x3D'), { addr: '0x3D' }).count(), 8192, '0x3D');
    const bad = live(code, { addr: '0x3D' });
    eq(bad.count(), 0, 'wrong address');
    ok(bad.codes().includes('P_I2C_NONE'), bad.codes().join());
  });
  test('OLED: exchanged SDA and SCL wires, or no power, show nothing', () => {
    const code = sketch('display.fillScreen(WHITE);'),
      swap = live(code, { sda: 'A5', scl: 'A4' }),
      dead = live(code, { vcc: null });
    eq([swap.count(), dead.count()], [0, 0]);
    ok(swap.codes().includes('P_I2C_NONE'), 'exchanged wires');
    ok(dead.codes().includes('P_NO_POWER'), dead.codes().join());
  });
  test('OLED: it also works with 3.3 V', () => {
    const r = live(sketch('display.fillScreen(WHITE);'), { vcc: '3V3' });
    eq([r.count(), r.codes()], [8192, []]);
  });
  test('OLED: more pixels need more current', () => {
    const mA = body => live(sketch(body), {}, 600).s.circuit.rails['5V'] * 1000;
    near(mA(''), 4, 1, 'empty');
    near(mA('display.fillScreen(WHITE);'), 22, 4, 'full');
  });
  test('OLED: invertDisplay() exchanges light and dark, and dim() reduces the current', () => {
    const r = live(sketch('display.drawPixel(1, 1, WHITE);', '', 'display.display(); display.invertDisplay(true);'));
    eq([r.count(), r.on(1, 1)], [8191, false]);
    const dim = live(sketch('display.fillScreen(WHITE);', '', 'display.display(); display.dim(true);'));
    ok(dim.st.ma < 10, dim.st.ma + ' mA');
  });
  test('OLED: display() needs approximately 25 ms at 400 kHz', () => {
    const r = live(
      sketch('unsigned long t = micros(); display.display(); Serial.print(micros() - t);', '', ''),
      {},
      300
    );
    near(+r.s.serial, 25000, 2500, 'microseconds');
  });
  test('OLED: the Wire library can control the chip directly', () => {
    const r = live(`#include <Wire.h>
void send(byte control, byte value) { Wire.beginTransmission(0x3C); Wire.write(control); Wire.write(value); Wire.endTransmission(); }
void setup() {
  Wire.begin();
  byte start[] = {0x8D, 0x14, 0xA1, 0xC8, 0x20, 0x00, 0x21, 10, 11, 0x22, 2, 2, 0xAF};
  for (byte i = 0; i < sizeof(start); i++) send(0x00, start[i]);
  send(0x40, 0xFF); send(0x40, 0x01); send(0x40, 0x0F);
}
void loop() {}`);
    // The third byte goes back to the first column, because the window has two columns.
    eq([r.count(), r.on(10, 16), r.on(10, 19), r.on(10, 20), r.on(11, 16)], [5, true, true, false, true]);
  });

  test('OLED: the buffer uses 1024 bytes of RAM', () => {
    const code = n =>
      `${HEAD}Adafruit_SSD1306 display(128, 64, &Wire, -1);
byte data[${n}];
void setup() { Serial.begin(9600); data[0] = 1; Serial.print(display.begin(SSD1306_SWITCHCAPVCC, 0x3C) ? "yes" : "no"); }
void loop() {}`;
    eq(live(code(250)).s.serial, 'yes');
    const r = live(code(500));
    eq(r.s.serial, 'no');
    ok(r.codes().includes('P_OLED_RAM'), r.codes().join());
  });
  test('OLED: a picture in PROGMEM uses no RAM', () => {
    const ram = word =>
      AS.cpp
        .compile(`const byte ${word} logo[600] = {1, 2};\nvoid setup() { Serial.begin(9600); Serial.println(logo[1]); }
void loop() {}`).meta.ramBytes;
    eq(ram('') - ram('PROGMEM'), 600);
  });
  test('OLED: a sketch with no library line gets a clear message', () => {
    const c = AS.cpp.compile('Adafruit_SSD1306 display(128, 64, &Wire, -1);\nvoid setup() {}\nvoid loop() {}');
    ok(!c.ok && c.diagnostics[0].hint.includes('#include <Adafruit_SSD1306.h>'), JSON.stringify(c.diagnostics[0]));
  });
  test('OLED: the wire test finds the display', () => {
    for (const [o, text] of [
      [{}, 'OLED1: OK'],
      [{ addr: '0x3D' }, 'OLED1: OK'],
      [{ vcc: null }, 'OLED1: NO SIGNAL']
    ]) {
      const t = AS.wireTest(circuit('', o));
      eq([t.items, t.skipped], [['OLED1'], []]);
      const r = live(t.code, o, 8000);
      ok(r.s.serial.includes(text), r.s.serial);
    }
    eq(AS.wireTest(circuit('', { sda: 'A5', scl: 'A4' })).skipped, ['OLED1'], 'exchanged wires');
  });
};
