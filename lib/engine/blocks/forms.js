// The words of the blocks. FORMS has one row for each function that has a block. SPECS has the rules of a slot.
import AS from '../../as.js';

const range = (from, to, name = String) => Array.from({ length: to - from + 1 }, (_, i) => name(from + i));
const ANALOG = range(0, 5, i => 'A' + i),
  NUMBERS = ['value', 'condition'],
  ANY = ['value', 'condition', 'text'];

export const TYPES = ['int', 'long', 'unsigned long', 'float', 'bool', 'byte', 'char', 'String'];
export const MATH = ['+', '-', '*', '/', '%'],
  COMPARE = ['==', '!=', '<', '>', '<=', '>='],
  LOGIC = ['&&', '||'];

/** none: the value that stays when a block leaves the slot. names: the variables that the list of the slot shows. */
export const SPECS = {
  pin: { type: 'pin', list: [...range(0, 13), ...ANALOG], names: 'whole', takes: NUMBERS, none: '13' },
  analog: { type: 'pin', list: ANALOG, names: 'whole', takes: NUMBERS, none: 'A0' },
  pwm: { type: 'pin', list: ['3', '5', '6', '9', '10', '11'], names: 'whole', takes: NUMBERS, none: '9' },
  mode: { type: 'choice', list: ['OUTPUT', 'INPUT', 'INPUT_PULLUP'], takes: [] },
  level: { type: 'choice', list: ['HIGH', 'LOW'], takes: NUMBERS, none: 'LOW' },
  baud: { type: 'choice', list: ['9600', '19200', '38400', '57600', '115200'], takes: [] },
  type: { type: 'choice', list: TYPES, takes: [] },
  math: { type: 'choice', list: MATH, takes: [] },
  compare: { type: 'choice', list: COMPARE, takes: [] },
  logic: { type: 'choice', list: LOGIC, takes: [] },
  number: { type: 'number', names: 'number', takes: NUMBERS, none: '0' },
  duration: { type: 'number', names: 'number', takes: NUMBERS, none: '0' },
  value: { type: 'value', names: 'number', takes: NUMBERS, none: '0' },
  print: { type: 'value', names: 'any', takes: ANY, none: '0' },
  words: { type: 'value', names: 'words', takes: ['text'], none: '""' },
  condition: { type: 'condition', names: 'number', takes: NUMBERS, none: 'true' },
  newName: { type: 'name', takes: [] },
  variable: { type: 'name', names: 'changing', takes: [] },
  note: { type: 'text', takes: [] },
  fixed: { type: 'fixed', takes: [] }
};

export const GROUPS = [
  ['pins', 'Pins'],
  ['time', 'Time'],
  ['control', 'Control'],
  ['values', 'Values'],
  ['variables', 'Variables'],
  ['serial', 'Show text'],
  ['sound', 'Sound'],
  ['parts', 'Parts'],
  ['functions', 'My blocks'],
  ['notes', 'Notes'],
  ['code', 'Code']
].map(([id, title]) => ({ id, title }));

/** The help text of a word, from the code guide or from the table of the compiler. */
export function sayOf(word) {
  const { fns, libs } = AS.cpp.builtins,
    [type, method] = word.split('.');
  return (
    AS.lookup.of(word)?.say ??
    fns[word]?.doc ??
    libs[type]?.m[method]?.doc ??
    (/^LiquidCrystal/.test(type) ? AS.lookup.of('LCD').say : '')
  );
}

const form = (group, name, label, slots, make, more) => ({
  group,
  name,
  kind: name.replace(/^LiquidCrystal(_I2C)?/, 'lcd').replace(/^Servo/, 'servo'),
  shape: 'statement',
  label,
  slots: Object.entries(slots),
  make,
  ...more
});
const VALUE = { shape: 'value' },
  READ_ONLY = { hidden: true };
const LCD = 'LiquidCrystal_I2C';
const lcd = (type, more) => [
  form(
    'parts',
    `${type}.setCursor`,
    'LCD [lcd]: go to column [column], row [row]',
    { column: 'number', row: 'number' },
    'lcd.setCursor(0, 0);',
    more
  ),
  form('parts', `${type}.print`, 'LCD [lcd]: show [value]', { value: 'print' }, 'lcd.print("Hello");', more),
  form(
    'parts',
    `${type}.print`,
    'LCD [lcd]: show [value], format [format]',
    { value: 'print', format: 'number' },
    '',
    READ_ONLY
  ),
  form('parts', `${type}.clear`, 'LCD [lcd]: clear', {}, 'lcd.clear();', more)
];

// The slot with the name of the object is the first one: servo, lcd.
export const FORMS = [
  form('pins', 'pinMode', 'set pin [pin] as [mode]', { pin: 'pin', mode: 'mode' }, 'pinMode(13, OUTPUT);'),
  form('pins', 'digitalWrite', 'set pin [pin] to [value]', { pin: 'pin', value: 'level' }, 'digitalWrite(13, HIGH);'),
  form(
    'pins',
    'analogWrite',
    'set power of pin [pin] to [value]',
    { pin: 'pwm', value: 'number' },
    'analogWrite(9, 128);'
  ),
  form('pins', 'digitalRead', 'read pin [pin]', { pin: 'pin' }, 'digitalRead(2)', VALUE),
  form('pins', 'analogRead', 'measure pin [pin]', { pin: 'analog' }, 'analogRead(A0)', VALUE),
  form('time', 'delay', 'wait [time] milliseconds', { time: 'duration' }, 'delay(1000);'),
  form('time', 'delayMicroseconds', 'wait [time] microseconds', { time: 'duration' }, 'delayMicroseconds(10);'),
  form('time', 'micros', 'microseconds since the start', {}, 'micros()', VALUE),
  form(
    'pins',
    'pulseIn',
    'time of a [level] pulse on pin [pin]',
    { pin: 'pin', level: 'level' },
    'pulseIn(11, HIGH)',
    VALUE
  ),
  form(
    'pins',
    'pulseIn',
    'time of a [level] pulse on pin [pin], wait at most [limit]',
    { pin: 'pin', level: 'level', limit: 'number' },
    '',
    { ...VALUE, ...READ_ONLY }
  ),
  form('values', 'abs', '[value] without the minus sign', { value: 'value' }, 'abs(-5)', { ...VALUE, one: 'abs(-1)' }),
  form('time', 'millis', 'milliseconds since the start', {}, 'millis()', VALUE),
  form('sound', 'tone', 'play note [note] on pin [pin]', { pin: 'pin', note: 'number' }, 'tone(8, 440);'),
  form(
    'sound',
    'tone',
    'play note [note] on pin [pin] for [time] milliseconds',
    { pin: 'pin', note: 'number', time: 'duration' },
    'tone(8, 440, 500);'
  ),
  form('sound', 'noTone', 'stop the sound on pin [pin]', { pin: 'pin' }, 'noTone(8);'),
  form(
    'values',
    'map',
    'change [value] from [low] - [high] to [newLow] - [newHigh]',
    { value: 'value', low: 'number', high: 'number', newLow: 'number', newHigh: 'number' },
    'map(0, 0, 1023, 0, 255)',
    { ...VALUE, one: 'map(1, 0, 1, 0, 1)' }
  ),
  form(
    'values',
    'constrain',
    'keep [value] between [low] and [high]',
    { value: 'value', low: 'number', high: 'number' },
    'constrain(0, 0, 255)',
    { ...VALUE, one: 'constrain(1, 0, 255)' }
  ),
  form('values', 'random', 'random number below [high]', { high: 'number' }, '', { ...VALUE, ...READ_ONLY }),
  form(
    'values',
    'random',
    'random number from [low] to below [high]',
    { low: 'number', high: 'number' },
    'random(1, 7)',
    VALUE
  ),
  form('serial', 'Serial.begin', 'start the Serial Monitor at speed [baud]', { baud: 'baud' }, 'Serial.begin(9600);'),
  form('serial', 'Serial.print', 'show [value]', { value: 'print' }, 'Serial.print("Hello");'),
  form('serial', 'Serial.print', 'show [value], format [format]', { value: 'print', format: 'number' }, '', READ_ONLY),
  form('serial', 'Serial.println', 'show [value] and start a new line', { value: 'print' }, 'Serial.println("Hello");'),
  form('serial', 'Serial.println', 'start a new line', {}, 'Serial.println();'),
  form(
    'serial',
    'Serial.println',
    'show [value], format [format], and start a new line',
    { value: 'print', format: 'number' },
    '',
    READ_ONLY
  ),
  form('parts', 'Servo.attach', 'servo [servo] is on pin [pin]', { pin: 'pin' }, 'servo.attach(9);'),
  form('parts', 'Servo.write', 'turn servo [servo] to [angle] degrees', { angle: 'number' }, 'servo.write(90);'),
  form('parts', `${LCD}.init`, 'LCD [lcd]: start', {}, 'lcd.init();'),
  form('parts', `${LCD}.begin`, 'LCD [lcd]: start', {}, '', READ_ONLY),
  form('parts', `${LCD}.backlight`, 'LCD [lcd]: light on', {}, 'lcd.backlight();'),
  ...lcd(LCD),
  form(
    'parts',
    'LiquidCrystal.begin',
    'LCD [lcd]: start with [columns] columns and [rows] rows',
    { columns: 'number', rows: 'number' },
    '',
    READ_ONLY
  ),
  ...lcd('LiquidCrystal', READ_ONLY)
];

const byCall = new Map(FORMS.map(f => [`${f.name}/${f.slots.length}`, f]));
export const formOf = (name, count) => byCall.get(`${name}/${count}`);

/** Objects that a sketch makes at the top. */
export const OBJECTS = new Map([
  ['Servo', { slot: 'servo', header: '<Servo.h>', make: name => `Servo ${name};` }],
  [LCD, { slot: 'lcd', header: '<LiquidCrystal_I2C.h>', make: name => `${LCD} ${name}(0x27, 16, 2);` }],
  ['LiquidCrystal', { slot: 'lcd' }]
]);
