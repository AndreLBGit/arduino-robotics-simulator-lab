// The circuit diagram. The key test reads the connections from the lines, dots and tags only, and compares them with the nets of the circuit.
import { builtIn, connectionsIn, faultsIn, netsOf, sameNets, shownLeg } from './diagram-reader.js';

export default ({ AS, test, ok, eq }) => {
  const all = builtIn(AS),
    byName = name => all.find(([n]) => n === name)[1],
    clone = v => JSON.parse(JSON.stringify(v)),
    check = (name, project) => {
      const d = AS.diagram(project);
      eq(sameNets(connectionsIn(d), netsOf(AS, project)), '', name);
      eq(faultsIn(d), [], name);
      return d;
    },
    bench = (uno = true) => {
      const project = AS.mk().done();
      if (!uno) project.parts = project.parts.filter(p => p.kind !== 'uno');
      return project;
    };

  test(`the diagram has the connections of the circuit, in ${all.length} projects`, () => {
    ok(all.length > 150, 'too few projects');
    for (const [name, project] of all) check(name, project);
  });
  test('the comparison finds a line that is missing, in each project', () => {
    let n = 0;
    for (const [name, project] of all) {
      const d = AS.diagram(project),
        nets = netsOf(AS, project);
      for (let i = 0; i < d.lines.length; i++) {
        const less = { ...d, lines: d.lines.filter((l, j) => j !== i) };
        ok(sameNets(connectionsIn(less), nets) || faultsIn(less).length, `${name}: line ${i} has no effect`);
        n++;
      }
    }
    ok(n > 1000, 'too few lines');
  });
  test('the comparison finds two lines that touch', () => {
    let n = 0;
    for (const [name, project] of all) {
      const d = AS.diagram(project),
        nets = netsOf(AS, project);
      for (const a of d.lines) {
        const b = d.lines.find(l => l.net !== a.net);
        if (!b) continue;
        const bridge = { net: a.net, x1: a.x1, y1: a.y1, x2: b.x1, y2: b.y1 };
        ok(sameNets(connectionsIn({ ...d, lines: [...d.lines, bridge] }), nets), `${name}: the bridge has no effect`);
        n++;
      }
    }
    ok(n > 1000, 'too few lines');
  });
  test('the comparison finds a missing dot and a wrong tag', () => {
    let dots = 0;
    for (const [name, project] of all) {
      const d = AS.diagram(project),
        nets = netsOf(AS, project);
      dots += d.dots.length;
      for (const dot of d.dots) {
        const without = { ...d, dots: d.dots.filter(q => q !== dot) };
        ok(sameNets(connectionsIn(without), nets) || faultsIn(without).length, `${name}: a dot has no effect`);
      }
    }
    ok(dots > 5, 'too few dots');
    const project = byName('L10 solution'),
      d = clone(AS.diagram(project));
    d.tags.find(t => t.name === '5V').name = 'GND';
    ok(sameNets(connectionsIn(d), netsOf(AS, project)), 'a wrong tag has no effect');
  });

  test('the same project gives the same diagram, and the project does not change', () => {
    for (const [name, project] of all) {
      const before = JSON.stringify(project),
        a = JSON.stringify(AS.diagram(project));
      eq(JSON.stringify(AS.diagram(clone(project))), a, name);
      eq(JSON.stringify(project), before, name);
    }
  });
  test('a part that moves on the breadboard does not change the diagram', () => {
    const project = clone(byName('L10 solution')),
      before = AS.diagram(project);
    for (const p of project.parts) {
      p.x += 2;
      p.y += 3;
    }
    eq(AS.diagram(project), before);
  });
  test('a new part leaves the parts above it in their places', () => {
    const base = byName('b-reaction.light'),
      more = byName('b-reaction.early'),
      at = (d, id) => {
        const s = d.symbols.find(q => q.part === id);
        return [s.x, s.y];
      };
    const [a, b] = [base, more].map(p => AS.diagram(p));
    eq(b.symbols.length > a.symbols.length, true);
    const [c, e] = [byName('b-clock.set'), byName('b-clock.ring')].map(p => AS.diagram(p));
    for (const id of ['BTN1', 'BTN2']) eq(at(e, id), at(c, id), id);
  });
  test('the largest project needs less than 50 ms', () => {
    const [, largest] = all.toSorted((a, b) => b[1].parts.length - a[1].parts.length)[0];
    AS.diagram(largest);
    const times = Array.from({ length: 9 }, () => {
      const t = performance.now();
      AS.diagram(largest);
      return performance.now() - t;
    });
    ok(times.sort((a, b) => a - b)[4] < 50, `${times[4]} ms`);
  });

  test('each part with legs has a symbol with all its legs', () => {
    for (const def of AS.parts.all()) {
      if (AS.geom.isSocket(def.kind) || !def.pins.length) continue;
      const project = bench();
      project.parts.push({ id: 'X1', kind: def.kind, x: 60, y: 40, rot: 0, props: AS.parts.defaults(def.kind) });
      const d = check(def.kind, project),
        s = d.symbols.find(q => q.part === 'X1');
      eq(s.pins.flatMap(p => p.legs).sort(), def.pins.map(p => p.name).sort(), def.kind);
      ok(
        s.texts.some(t => t.text === 'X1'),
        `${def.kind} has no name`
      );
      const picture = AS.diagramSvg(d);
      ok(/data-part="X1"/.test(picture) && !/undefined|NaN/.test(picture), `${def.kind} has no picture`);
    }
  });
  const SPECIAL = { diode: 'K', led: 'K', npn: 'E', battery: 'P' },
    /** Circuits with these parts in each direction: from a pin, to a pin, from 5V, and between a pin and a transistor. */
    directions = () => {
      const list = all.map(([, project]) => project);
      for (const kind of ['diode', 'led'])
        for (const [first, second] of [
          ['A', 'K'],
          ['K', 'A']
        ])
          for (const [from, to] of [
            ['8', 'GND1'],
            ['8', '5V'],
            ['Q1.C', '5V'],
            ['Q1.E', 'GND1']
          ])
            list.push(
              AS.mk()
                .at('npn', 'Q1', 60, 10)
                .at(kind, 'D1', 60, 30)
                .wire('9', 'Q1.B', '', [])
                .wire(from, `D1.${first}`, '', [])
                .wire(`D1.${second}`, to, '', [])
                .done()
            );
      return list;
    };
  test('the diode, LED, NPN and battery have the correct direction in the picture', () => {
    const seen = new Set();
    for (const project of directions()) {
      const d = AS.diagram(project),
        picture = AS.diagramSvg(d);
      for (const s of d.symbols) {
        if (!SPECIAL[s.kind]) continue;
        eq(shownLeg(picture, s), SPECIAL[s.kind], `${s.part} ${s.rot}`);
        seen.add(`${s.kind} ${s.rot}`);
      }
    }
    for (const rot of [0, 90, 180, 270])
      for (const kind of ['diode', 'led']) ok(seen.has(`${kind} ${rot}`), `${kind} ${rot}`);
    ok(seen.has('npn 0') && seen.has('battery 90'), [...seen].join());
  });
  test('the test of the direction finds a symbol that is turned the wrong way', () => {
    let n = 0;
    for (const project of directions()) {
      const d = AS.diagram(project);
      for (const s of d.symbols) {
        if (!SPECIAL[s.kind]) continue;
        const wrong = { ...d, symbols: d.symbols.map(q => (q === s ? { ...s, rot: (s.rot + 180) % 360 } : q)) };
        ok(shownLeg(AS.diagramSvg(wrong), s) !== SPECIAL[s.kind], `${s.part} ${s.rot}`);
        n++;
      }
    }
    ok(n > 100, 'too few symbols');
  });
  test('the potentiometer and the switch show the names of their pins', () => {
    for (const [kind, ends] of [
      ['pot', ['1', '3']],
      ['switch', ['1', '2']]
    ])
      for (const [up, down] of [ends, ends.toReversed()]) {
        const project = AS.mk()
            .at(kind, 'X1', 60, 10)
            .wire('5V', `X1.${up}`, '', [])
            .wire('GND1', `X1.${down}`, '', [])
            .done(),
          s = check(kind, project).symbols.find(q => q.part === 'X1');
        for (const pin of s.pins) {
          const name = s.texts.find(t => t.role === 'leg' && t.text === pin.legs[0]);
          ok(name && Math.hypot(name.x - pin.x, name.y - pin.y) < 15, `${kind} ${pin.legs[0]}`);
        }
        ok(s.pins.find(p => p.legs[0] === up).y < s.pins.find(p => p.legs[0] === down).y, '5V is not at the top');
      }
  });
  test('only an open leg that needs a connection has the warning color', () => {
    const open = project =>
        Object.fromEntries(
          AS.diagram(project)
            .tags.filter(t => t.type === 'open')
            .map(t => [t.name, t.loose])
        ),
      one = (kind, ...wires) => {
        const M = AS.mk().at(kind, 'X1', 60, 10);
        for (const [a, b] of wires) M.wire(a, b, '', []);
        return open(M.done());
      };
    eq(open(byName('L21 solution')), { 'IC1.Q7S': false });
    eq(Object.values(one('resistor', ['8', 'X1.A'])), [true]);
    eq(Object.values(one('switch', ['8', 'X1.C'], ['GND1', 'X1.1'])), [false]);
    eq(Object.values(one('switch', ['8', 'X1.C'])), [true, true]);
    eq(one('servo', ['9', 'X1.SIG']), { 'X1.VCC': true, 'X1.GND': true });
  });
  test('the parts of a school book have their own symbols', () => {
    const own = 'resistor capacitor diode led npn button switch pot ldr motor buzzer battery'.split(' ');
    for (const kind of own) ok(AS.symbolOf(kind).type !== 'box', kind);
    for (const kind of ['uno', 'lcd', 'l293d']) eq(AS.symbolOf(kind).type, 'box', kind);
  });
  test('the Uno shows only the pins in use, and the breadboard is not in the diagram', () => {
    const d = AS.diagram(byName('L10 solution')),
      uno = d.symbols.find(s => s.kind === 'uno');
    eq(uno.pins.map(p => p.name).sort(), ['5V', 'A2', 'D8', 'GND']);
    ok(!d.symbols.some(s => s.kind.startsWith('breadboard')));
  });
  test('a tag name belongs to one net', () => {
    for (const [name, project] of all) {
      const nets = new Map();
      for (const t of AS.diagram(project).tags) {
        ok(!nets.has(t.name) || nets.get(t.name) === t.net, `${name}: ${t.name}`);
        nets.set(t.name, t.net);
      }
    }
  });
  test('a loose leg has an open end', () => {
    const project = bench();
    project.parts.push({ id: 'R1', kind: 'resistor', x: 60, y: 40, rot: 0, props: { ohms: 330 } });
    const d = check('loose', project);
    eq(d.tags.filter(t => t.type === 'open').length, 2);
    ok(AS.connections(project).some(c => c.open && c.text === 'R1 leg 1 is not connected.'));
  });
  test('a short circuit between the supplies is visible', () => {
    const project = bench(),
      uno = project.parts.find(p => p.kind === 'uno').id;
    project.wires.push({
      id: 'w1',
      a: { part: uno, pin: '5V' },
      b: { part: uno, pin: 'GND1' },
      via: [],
      color: '#000'
    });
    const d = check('short', project);
    ok(d.notes.some(n => n.bad && n.text.includes('5V and GND are connected')));
    eq(new Set(d.symbols[0].pins.map(p => p.net)).size, 1);
  });
  test('an empty project has a short text', () => {
    for (const project of [bench(), { parts: [], wires: [] }, {}, null]) {
      const d = AS.diagram(project);
      ok(d.empty && d.notes.length === 1 && !d.symbols.length);
      eq(faultsIn(d), []);
      eq(AS.connections(project), []);
    }
  });
  test('damaged and unusual projects give a correct diagram', () => {
    const base = clone(byName('b-fan.switch')),
      noUno = { ...clone(base), parts: base.parts.filter(p => p.kind !== 'uno') },
      wrong = clone(base),
      twoUnos = clone(base),
      twins = clone(base);
    check('no Uno', noUno);
    wrong.wires.push(
      { id: 'x1', a: { part: 'NO1', pin: 'A' }, b: wrong.wires[0].a, via: [], color: '' },
      { id: 'x2', a: { part: 'R1', pin: 'Z' }, b: wrong.wires[0].b, via: [], color: '' }
    );
    check('a wire to a missing part', wrong);
    wrong.wires.push({ id: 'x3' }, null);
    wrong.parts.push(null, { id: 'U1', kind: 'unknown', x: 0, y: 0 });
    ok(AS.diagram(wrong).symbols.length > 5);
    twoUnos.parts.push({ ...twoUnos.parts.find(p => p.kind === 'uno'), id: 'uno2', x: 0, y: 70 });
    twoUnos.wires.push({
      id: 'x4',
      a: { part: 'uno2', pin: '9' },
      b: { part: 'uno2', pin: 'GND1' },
      via: [],
      color: ''
    });
    check('two Unos', twoUnos);
    twins.parts.push({ ...twins.parts.find(p => p.id === 'R1'), y: 70 });
    ok(AS.diagram(twins).symbols.filter(s => s.part === 'R1').length === 1);
  });
  test('random circuits with 60 parts', () => {
    const kinds = AS.parts.all().filter(d => !AS.geom.isSocket(d.kind) && d.pins.length && !d.single),
      rng = AS.util.rng(7),
      pick = list => list[Math.floor(rng() * list.length)];
    for (let round = 0; round < 40; round++) {
      const project = bench(round % 5 !== 0),
        ends = [];
      for (const p of project.parts)
        if (p.kind === 'uno') ends.push(...AS.geom.SOCKETS.uno.map(q => ({ part: p.id, pin: q.name })));
      for (let i = 0; i < 60; i++) {
        const def = pick(kinds);
        project.parts.push({
          id: def.prefix + i,
          kind: def.kind,
          x: 100,
          y: 100 + i * 20,
          rot: 0,
          props: AS.parts.defaults(def.kind)
        });
        ends.push(...def.pins.map(q => ({ part: def.prefix + i, pin: q.name })));
      }
      for (let i = 0; i < 20 + round * 3; i++)
        project.wires.push({ id: 'w' + i, a: pick(ends), b: pick(ends), via: [], color: '' });
      check('round ' + round, project);
    }
  });

  test('the connections as text have the same nets as the circuit', () => {
    const project = byName('L10 solution'),
      list = AS.connections(project).map(c => c.text);
    ok(list.includes('R1 leg 2 is connected to LED1 anode.'), list.join(' '));
    for (const [name, p] of all) {
      const nets = netsOf(AS, p);
      eq(AS.connections(p).length, nets.length, name);
    }
  });
  test('the picture is safe and has its own colors', () => {
    const project = clone(byName('L10 solution'));
    project.parts.find(p => p.id === 'R1').id = '<img src=x>';
    for (const w of project.wires) for (const e of [w.a, w.b]) if (e.part === 'R1') e.part = '<img src=x>';
    const picture = AS.diagramSvg(AS.diagram(project));
    ok(!picture.includes('<img') && !/var\(|class="[^d]/.test(picture));
    ok(/<rect width="\d+" height="\d+" fill="#fff"\/>/.test(picture), 'no white background');
  });
};
