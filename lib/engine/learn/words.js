// The word list: one plain sentence for each technical word. also: other spellings in the texts.
import AS from '../../as.js';

AS.words = (function () {
  const L = [
    ['uno', 'Arduino Uno', 'A small computer on a board. It does what your sketch tells it.', ['Uno']],
    ['sketch', 'sketch', 'A list of commands for the Uno. You write it.', ['sketches']],
    ['run', 'Run', 'Run starts your sketch. Stop ends it.'],
    ['pin', 'pin', 'A numbered metal hole on the Uno. The sketch can switch it on and off, or read it.', ['pins']],
    ['led', 'LED', 'A small light. It has a long leg (+) and a short leg (−).', ['LEDs']],
    [
      'circuit',
      'circuit',
      'A closed path for electricity. It goes from a pin, through the parts, to GND.',
      ['circuits']
    ],
    ['electricity', 'electricity', 'The energy that makes lights go on and motors turn.'],
    ['current', 'current', 'The flow of electricity through a wire or a part. Its unit is the ampere (A).'],
    ['voltage', 'voltage', 'The push that makes the current flow. Its unit is the volt (V).', ['volts', 'volt']],
    ['resistor', 'resistor', 'A part that makes the current small. Its unit is the ohm (Ω).', ['resistors']],
    ['breadboard', 'breadboard', 'A board with holes. It holds the parts and connects them without glue.'],
    ['row', 'row', 'Five holes of a breadboard in a short line. They are connected inside.', ['rows']],
    ['leg', 'leg', 'A metal wire that comes out of a part. You push it into a hole.', ['legs']],
    ['wire', 'wire', 'A line of metal with a plastic cover. It connects two holes.', ['wires']],
    ['gnd', 'GND', 'Ground. It is 0 V. The current of each circuit comes back here.'],
    ['5v', '5V', 'The power pin of the Uno. It gives 5 volts.', ['5 V']],
    ['high-low', 'HIGH and LOW', 'HIGH means on, 5 V. LOW means off, 0 V.'],
    ['output', 'output', 'A pin that the sketch switches on and off.', ['outputs']],
    ['input', 'input', 'A pin that the sketch reads.', ['inputs']],
    ['ms', 'millisecond', 'A short time. 1000 milliseconds are 1 second.', ['milliseconds']],
    ['variable', 'variable', 'A box with a name. It holds a value, and the sketch can change it.', ['variables']],
    ['name', 'name', 'A word that stands for a number, for example RED for pin 10.', ['names']],
    ['condition', 'condition', 'A question with the answer true or false, for example count > 5.', ['conditions']],
    ['serial', 'Serial', 'The connection that sends text from the Uno to your computer.'],
    ['button', 'push button', 'A part that connects its two sides while you press it.', ['push buttons']],
    ['sensor', 'sensor', 'A part that measures something, for example light or distance.', ['sensors']],
    [
      'short',
      'short circuit',
      'A path with no part in it, from power to GND. The current is much too large.',
      ['short circuits']
    ],
    ['analog', 'analog', 'A value with many steps, for example 0 to 1023.'],
    ['pwm', 'PWM', 'Fast on and off. It makes an LED look dim or a motor turn slowly.'],
    ['library', 'library', 'Finished code for a part. You add it with #include and use its functions.', ['libraries']],
    ['function', 'function', 'A block of code with a name. You run it with its name and ().', ['functions']],
    ['array', 'array', 'A row of boxes with one name. Each box has a number, and the first is 0.', ['arrays']],
    ['loopword', 'loop', 'Code that repeats, for example a for loop.', ['loops']],
    ['state', 'state', 'What the machine does now, for example DRIVE or TURN.', ['states']],
    ['interrupt', 'interrupt', 'A signal that stops the sketch for a short time to run one function.', ['interrupts']],
    ['transistor', 'transistor', 'An electronic switch. A small current switches a large current on.', ['transistors']],
    ['diode', 'diode', 'A part that lets the current flow in one direction only.', ['diodes']],
    ['capacitor', 'capacitor', 'A part that keeps a small quantity of electricity for a short time.', ['capacitors']],
    ['servo', 'servo', 'A motor that turns to an angle and stays there.', ['servos', 'servo motor']],
    ['address', 'address', 'The number of a device or of a place in the memory.', ['addresses']],
    ['bus', 'bus', 'Wires that many devices share. Each device has its own address.', ['buses']],
    ['i2c', 'I2C', 'A connection with two wires, SDA and SCL, for many devices.'],
    ['upload', 'upload', 'To send your sketch from the computer to a real Uno.', ['uploads']],
    ['calibrate', 'calibrate', 'To measure the real limits and put them into the sketch.', ['calibration']],
    ['robot', 'robot', 'A machine that measures, decides and moves.', ['robots']]
  ].map(([id, word, say, also = []]) => ({ id, word, say, also, kind: 'word', title: word, group: 'words' }));
  const by = new Map(L.map(w => [w.id, w]));
  return {
    all: L,
    get: id => by.get(id) || null,
    /** The words of the list that a text uses, in the order of the text: [{ word, at, text }]. */
    scan(t, ids) {
      const out = [];
      for (const id of new Set(ids)) {
        const w = by.get(id);
        if (!w) continue;
        for (const n of [w.word, ...w.also].sort((a, b) => b.length - a.length)) {
          const m = new RegExp(`(?<![\\w-])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).exec(t);
          if (m) {
            out.push({ word: w, at: m.index, text: m[0] });
            break;
          }
        }
      }
      // Two words cannot use the same letters.
      return out.sort((a, b) => a.at - b.at).filter((h, i, a) => !i || h.at >= a[i - 1].at + a[i - 1].text.length);
    }
  };
})();
