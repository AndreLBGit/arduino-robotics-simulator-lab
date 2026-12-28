// The texts of the hover cards: what each port, board area and part leg is, and what it does.
import AS from '../../as.js';

AS.info = (function () {
  const LIMIT = 'A pin supplies 20 mA safely. 40 mA is the absolute limit.';
  const gnd = {
    title: 'GND (ground)',
    tags: ['Power'],
    lines: [
      'This is 0 V. The current of each circuit comes back here.',
      'All GND ports of the board are one connection.'
    ]
  };
  const sda = 'SDA is the data line of the I2C bus. An LCD or OLED module uses it.',
    scl = 'SCL is the clock line of the I2C bus. An LCD or OLED module uses it.';

  // ---------- Ports of the Uno ----------
  const PORTS = {
    IOREF: {
      title: 'IOREF',
      tags: ['Power'],
      lines: ['Tells an add-on board that the Uno uses 5 V.', 'You do not need it for a circuit on a breadboard.']
    },
    RESET: {
      title: 'RESET',
      tags: ['Control'],
      lines: [
        'Connect it to GND for a moment to start the sketch again.',
        'The RESET button on the board does the same.'
      ]
    },
    '3V3': {
      title: '3.3V',
      tags: ['Power'],
      lines: ['Supplies 3.3 V for small modules.', 'It gives 50 mA at most.'],
      warn: 'Do not connect it to 5V.'
    },
    '5V': {
      title: '5V',
      tags: ['Power'],
      lines: [
        'Supplies 5 V for sensors, displays and small parts.',
        'All parts together can use about 400 mA from USB.'
      ],
      warn: 'Do not connect it directly to GND. This is a short circuit.'
    },
    GND1: gnd,
    GND2: gnd,
    GND3: gnd,
    VIN: {
      title: 'Vin',
      tags: ['Power'],
      lines: ['Has the voltage of the power jack.', 'You can also supply the board here with 7 to 12 V.'],
      warn: 'Do not connect 5 V parts to it when the power jack is in use.'
    },
    AREF: {
      title: 'AREF',
      tags: ['Analog'],
      lines: ['Sets the highest voltage that analogRead() measures.', 'Leave it open. The Uno then uses 5 V.']
    },
    SDA: { title: 'SDA', tags: ['I2C'], lines: [sda, 'It is the same connection as A4.'] },
    SCL: { title: 'SCL', tags: ['I2C'], lines: [scl, 'It is the same connection as A5.'] }
  };
  const PWM = new Set([3, 5, 6, 9, 10, 11]);
  const MORE = {
    0: ['RX receives data from the USB connection.'],
    1: ['TX sends data to the USB connection. Serial.print() uses it.'],
    2: ['attachInterrupt() works on this pin.'],
    3: ['attachInterrupt() works on this pin.'],
    10: ['It is also SS of the SPI bus.'],
    11: ['It is also MOSI of the SPI bus.'],
    12: ['It is also MISO of the SPI bus.'],
    13: ['The LED with the name L on the board shows this pin.', 'It is also SCK of the SPI bus.']
  };
  function port(name) {
    if (PORTS[name]) return PORTS[name];
    if (name[0] === 'A') {
      const n = +name[1];
      return {
        title: 'Analog pin ' + name,
        tags: n < 4 ? ['Analog', 'Digital'] : ['Analog', 'Digital', 'I2C'],
        lines: [
          `analogRead(${name}) measures 0 to 5 V. It gives a number from 0 to 1023.`,
          n === 4 ? sda : n === 5 ? scl : 'You can also use it as a digital pin.'
        ]
      };
    }
    const n = +name,
      tags = ['Digital'];
    if (PWM.has(n)) tags.push('PWM');
    if (n === 2 || n === 3) tags.push('Interrupt');
    if (n < 2) tags.push('Serial');
    if (n > 9) tags.push('SPI');
    const lines = ['As an output it gives 5 V (HIGH) or 0 V (LOW). As an input it reads HIGH or LOW.'];
    if (PWM.has(n)) lines.push(`analogWrite(${n}, 0 to 255) controls brightness or speed.`);
    lines.push(...(MORE[n] || []));
    return {
      title: `Digital pin ${n}${n === 0 ? ' (RX)' : n === 1 ? ' (TX)' : ''}`,
      tags,
      lines,
      warn: n < 2 ? 'Keep this pin free if your sketch uses Serial.' : LIMIT
    };
  }

  // ---------- Areas of the Uno: x, y, width and height in holes ----------
  const AREAS = [
    {
      id: 'usb',
      box: [-2.4, 3.2, 6.6, 4.6],
      title: 'USB port',
      lines: ['Connects the board to your computer. It supplies 5 V, uploads the sketch and carries the Serial text.']
    },
    {
      id: 'jack',
      box: [-0.9, 13.8, 5, 4],
      title: 'Power jack',
      lines: ['Supplies the board without a computer. Use an adapter with 7 to 12 V.']
    },
    {
      id: 'reset',
      box: [0.8, 1, 5.4, 1.6],
      title: 'RESET button',
      lines: ['Starts the sketch again from setup(). The sketch stays in the memory.']
    },
    {
      id: 'chip',
      box: [10.8, 11.9, 13.8, 4.6],
      title: 'ATmega328P',
      lines: [
        'This chip runs your sketch. It does 16 million clock steps each second.',
        'It has 32 kB for the sketch, 2 kB for variables and 1 kB of EEPROM.'
      ]
    },
    {
      id: 'crystal',
      box: [6, 11.2, 2.6, 1.1],
      title: 'Crystal',
      lines: ['Gives an exact beat of 16 million pulses each second. The board uses it to keep the time.']
    },
    {
      id: 'capacitors',
      box: [5.3, 14.1, 4, 1.8],
      title: 'Capacitors',
      lines: ['Keep the supply voltage smooth when a part suddenly needs more current.']
    },
    {
      id: 'icsp',
      box: [24.4, 8.6, 1.6, 2.5],
      title: 'ICSP pins',
      lines: [
        'A programmer tool connects here. It writes to the chip without USB.',
        'You do not need it for the lessons.'
      ]
    },
    {
      id: 'ledL',
      box: [6.6, 4.2, 2.6, 1],
      title: 'LED L',
      lines: ['Shows the state of pin 13. It is on when pin 13 is HIGH.']
    },
    {
      id: 'ledTX',
      box: [6.6, 6, 2.6, 1],
      title: 'LED TX',
      lines: ['Blinks when the board sends data to the computer.']
    },
    {
      id: 'ledRX',
      box: [6.6, 7.1, 2.6, 1],
      title: 'LED RX',
      lines: ['Blinks when the board receives data from the computer.']
    },
    {
      id: 'ledON',
      box: [21.4, 6.1, 2.6, 1.1],
      title: 'LED ON',
      lines: ['Is on when the board has power.']
    }
  ];

  // ---------- Legs of the parts ----------
  const vcc = 'Supplies the part. Connect it to 5V.',
    ground = 'Connect it to GND.',
    seg = n => `Turns segment ${n} on. Connect it to a pin through a 220 Ω resistor.`,
    out595 = n => `Output ${n}. It shows bit ${n} of the byte.`;
  const LEGS = {
    resistor: { A: 'One end. A resistor has no direction.', B: 'One end. A resistor has no direction.' },
    capacitor: {
      P: 'The positive side. Connect it to the higher voltage.',
      N: 'The negative side with the stripe. Connect it to the lower voltage.'
    },
    diode: { A: 'Current goes in here.', K: 'Current comes out here. The stripe marks this side.' },
    npn: {
      E: 'The current leaves here. Connect it to GND.',
      B: 'The control leg. Connect it to a pin through a 1 kΩ resistor.',
      C: 'The load current goes in here. Connect the motor or lamp to it.'
    },
    led: {
      A: 'The long leg. Current goes in here. Connect it to the side with the higher voltage.',
      K: 'The short leg. Current comes out here. Connect it to the GND side.'
    },
    rgb: {
      R: 'Red light. Connect it to a PWM pin through a 220 Ω resistor.',
      G: 'Green light. Connect it to a PWM pin through a 220 Ω resistor.',
      B: 'Blue light. Connect it to a PWM pin through a 220 Ω resistor.',
      COM: 'The common leg of the three colors. Connect it to GND.'
    },
    seg7: {
      a: seg('a'),
      b: seg('b'),
      c: seg('c'),
      d: seg('d'),
      e: seg('e'),
      f: seg('f'),
      g: seg('g'),
      dp: 'Turns the decimal point on. Connect it to a pin through a 220 Ω resistor.',
      COM1: 'The common side of all segments. Connect it to GND.',
      COM2: 'The common side of all segments. It is the same connection as the other COM leg.'
    },
    button: {
      '1a': 'Left side. It always connects to the other left leg.',
      '1b': 'Left side. It always connects to the other left leg.',
      '2a': 'Right side. It always connects to the other right leg.',
      '2b': 'Right side. It always connects to the other right leg.'
    },
    switch: {
      1: 'Connects to the center pin when the slider is on this side.',
      C: 'The common pin. The slider connects it to one of the two sides.',
      2: 'Connects to the center pin when the slider is on this side.'
    },
    pot: {
      1: 'One end of the resistor track. Connect it to GND.',
      W: 'The signal. Its voltage follows the knob. Connect it to an analog pin.',
      3: 'One end of the resistor track. Connect it to 5V.'
    },
    joystick: {
      GND: ground,
      VCC: vcc,
      VRX: 'The signal for left and right. The middle gives about 2.5 V. Connect it to an analog pin.',
      VRY: 'The signal for up and down. The middle gives about 2.5 V. Connect it to an analog pin.',
      SW: 'The switch. It connects to GND when you push the stick. Use INPUT_PULLUP for its pin.'
    },
    keypad: Object.fromEntries(
      [1, 2, 3, 4].flatMap(n => [
        ['R' + n, `Row ${n} of the keys. Connect it to a digital pin and write this pin in rowPins.`],
        ['C' + n, `Column ${n} of the keys. Connect it to a digital pin and write this pin in colPins.`]
      ])
    ),
    stepper: {
      IN1: 'Turns on coil 1. Connect it to a digital pin.',
      IN2: 'Turns on coil 2. It is the third pin in the sketch.',
      IN3: 'Turns on coil 3. It is the second pin in the sketch.',
      IN4: 'Turns on coil 4. Connect it to a digital pin.',
      GND: ground,
      VCC: vcc
    },
    'ir-receiver': {
      OUT: 'The signal. It is LOW while light from the remote control arrives. Connect it to a digital pin.',
      GND: ground,
      VCC: vcc
    },
    'relay-module': {
      VCC: vcc,
      GND: ground,
      IN: 'The signal. HIGH turns the relay on. Connect it to a digital pin.',
      NC: 'Connects to COM while the relay is off.',
      COM: 'The common side of the switch. Connect it to the + side of the battery.',
      NO: 'Connects to COM while the relay is on. Connect your motor or lamp here.'
    },
    ldr: {
      A: 'One end. This sensor has no direction.',
      B: 'One end. Connect it to the 10 kΩ resistor and to an analog pin.'
    },
    tmp36: { VCC: vcc, OUT: 'The signal. Connect it to an analog pin.', GND: ground },
    lm35: { VCC: vcc, OUT: 'The signal. Connect it to an analog pin.', GND: ground },
    soil: {
      GND: ground,
      VCC: vcc,
      OUT: 'The signal. It goes down when the soil gets wet. Connect it to an analog pin.'
    },
    pir: { VCC: vcc, OUT: 'HIGH when the sensor sees motion. Connect it to a digital pin.', GND: ground },
    dht11: { OUT: 'The data line. Connect it to a digital pin.', VCC: vcc, GND: ground },
    sonar: {
      VCC: vcc,
      TRIG: 'Starts a measurement. Give it a HIGH pulse of 10 microseconds.',
      ECHO: 'HIGH while the sound travels. Measure this time with pulseIn().',
      GND: ground
    },
    buzzer: { P: 'The signal side. Connect it to the pin that uses tone().', N: ground },
    servo: {
      GND: 'Brown wire. Connect it to GND.',
      VCC: 'Red wire. Connect it to 5V.',
      SIG: 'Orange wire. The pulse on this wire sets the angle.'
    },
    motor: {
      A: 'One side of the motor. Exchange the two wires to change the direction.',
      B: 'One side of the motor. Exchange the two wires to change the direction.'
    },
    battery: {
      P: 'The positive side. Connect it to the motor supply.',
      N: 'The negative side. Connect it to GND of the Uno.'
    },
    '74hc595': {
      VCC: vcc,
      GND: ground,
      SER: 'The data input. The chip reads one bit here at each clock pulse.',
      SRCLK: 'The clock input. Each pulse moves the bits by one place.',
      RCLK: 'The latch input. A pulse copies all bits to the outputs.',
      OE: 'LOW turns the outputs on. Connect it to GND.',
      MR: 'LOW erases all bits. Connect it to 5V.',
      Q7S: 'Sends the bits to a second shift register. Leave it open if you have one chip.',
      Q0: out595(0),
      Q1: out595(1),
      Q2: out595(2),
      Q3: out595(3),
      Q4: out595(4),
      Q5: out595(5),
      Q6: out595(6),
      Q7: out595(7)
    },
    l293d: {
      VCC: 'Supplies the logic of the chip. Connect it to 5V.',
      VS: 'Supplies the motors. Connect it to the + side of the battery.',
      GND: ground,
      GND2: ground,
      GND3: ground,
      GND4: ground,
      EN12: 'Turns motor 1 on. Use a PWM pin to control the speed.',
      EN34: 'Turns motor 2 on. Use a PWM pin to control the speed.',
      IN1: 'Sets the first side of motor 1.',
      IN2: 'Sets the second side of motor 1.',
      IN3: 'Sets the first side of motor 2.',
      IN4: 'Sets the second side of motor 2.',
      OUT1: 'The first wire of motor 1.',
      OUT2: 'The second wire of motor 1.',
      OUT3: 'The first wire of motor 2.',
      OUT4: 'The second wire of motor 2.'
    },
    lcd: {
      GND: ground,
      VCC: vcc,
      SDA: 'The data line of the I2C bus. Connect it to A4.',
      SCL: 'The clock line of the I2C bus. Connect it to A5.'
    },
    ds3231: {
      GND: ground,
      VCC: vcc,
      SDA: 'The data line of the I2C bus. Connect it to A4.',
      SCL: 'The clock line of the I2C bus. Connect it to A5.'
    },
    oled: {
      GND: ground,
      VCC: vcc,
      SCL: 'The clock line of the I2C bus. Connect it to A5.',
      SDA: 'The data line of the I2C bus. Connect it to A4.'
    },
    neopixel: {
      GND: ground,
      DIN: 'The data input. Connect it to a digital pin.',
      VCC: 'Supplies the pixels. Connect it to 5V. Each pixel can use 60 mA.'
    },
    robot: {
      '5V': 'Supplies the sensors. Connect it to 5V.',
      GND: ground,
      ENA: 'Controls the speed of the left motor. Connect it to a PWM pin.',
      IN1: 'HIGH turns the left motor forward.',
      IN2: 'HIGH turns the left motor back.',
      IN3: 'HIGH turns the right motor forward.',
      IN4: 'HIGH turns the right motor back.',
      ENB: 'Controls the speed of the right motor. Connect it to a PWM pin.',
      TRIG: 'Starts a distance measurement. Give it a HIGH pulse of 10 microseconds.',
      ECHO: 'HIGH while the sound travels. Measure this time with pulseIn().',
      LEFT: 'HIGH when the left sensor sees the black line.',
      MID: 'HIGH when the middle sensor sees the black line.',
      RIGHT: 'HIGH when the right sensor sees the black line.',
      ENCL: 'Changes after each 5 mm that the left wheel turns. Count the changes to measure the path.',
      ENCR: 'Changes after each 5 mm that the right wheel turns. Count the changes to measure the path.'
    }
  };

  function hole(name, title) {
    if (/^[tb][pn]/.test(name)) {
      const plus = name[1] === 'p';
      return {
        title,
        tags: ['Breadboard'],
        lines: [
          'All holes of this long row are one connection.',
          plus
            ? 'Connect it to 5V. Then each part can get its power here.'
            : 'Connect it to GND. Then each part can use it.'
        ]
      };
    }
    const c = name.slice(1),
      low = 'abcde'.includes(name[0]);
    return {
      title,
      tags: ['Breadboard'],
      lines: [
        `The 5 holes ${low ? 'a' : 'f'}${c} to ${low ? 'e' : 'j'}${c} are one connection.`,
        'Put a wire or a leg in one of these holes to connect it to the others.'
      ]
    };
  }

  /** The text for a port, a hole, a leg, a board area or a part. Returns null if there is no text. */
  function of(project, t) {
    const p = t && project.parts.find(q => q.id === t.part);
    if (!p) return null;
    const d = AS.parts.get(p.kind),
      cap = s => s[0].toUpperCase() + s.slice(1);
    if (t.area) {
      const a = AREAS.find(q => q.id === t.area);
      return p.kind === 'uno' && a ? { title: a.title, tags: ['Board'], lines: a.lines } : null;
    }
    if (t.pin !== undefined) {
      if (p.kind === 'uno') return port(t.pin);
      if (AS.geom.isSocket(p.kind)) return hole(t.pin, cap(AS.placeName(project, t)));
      const q = d.pins.find(x => x.name === t.pin),
        text = LEGS[p.kind] && LEGS[p.kind][t.pin];
      return q && text ? { title: `${d.name}: ${q.label || q.name}`, tags: [p.id], lines: [text] } : null;
    }
    const lines = d.about.match(/[^.]+(?:\.(?=\d)[^.]+)*\.?/g).map(s => s.trim()),
      type = /^[A-Z0-9-]+\.$/.test(lines[0]) ? [lines.shift().slice(0, -1)] : []; // for example HC-SR04
    return { title: d.name, tags: [p.id, ...type], lines };
  }

  /** The board area at a position. The position is in holes from the top left corner of the board. */
  function areaAt(x, y) {
    const a = AREAS.find(q => x >= q.box[0] && x <= q.box[0] + q.box[2] && y >= q.box[1] && y <= q.box[1] + q.box[3]);
    return a ? a.id : null;
  }
  return { of, areaAt, areas: AREAS, port };
})();
