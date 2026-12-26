// Groups on the canvas: copy, paste, move, the selection frame and the note.
export default ({ AS, test, eq, ok }) => {
  const C = AS.clip,
    copy = x => JSON.parse(JSON.stringify(x)),
    // Uno pin 8, a resistor from row 19 to row 23, an LED from row 23 to row 24, and a wire to GND
    led = () =>
      AS.mk()
        .gnd()
        .wire('8', 'a19')
        .put('resistor', 'R1', 'c19', { ohms: 220 })
        .put('led', 'LED1', 'e23')
        .wire('a24', 'bn20')
        .done(),
    part = (p, id) => p.parts.find(q => q.id === id),
    board = p => p.parts.find(q => q.kind.startsWith('breadboard')),
    legs = (p, id) =>
      AS.geom
        .leads(p)
        .filter(l => l.part === id)
        .map(l => l.hole.pin),
    clean = p => {
      // The project has no double id, no double hole and no bad wire.
      const q = AS.cleanProject(copy(p));
      eq(q.parts.length, p.parts.length, 'parts');
      eq(q.wires.length, p.wires.length, 'wires');
      const used = AS.geom
        .leads(p)
        .map(l => l.hole.part + '.' + l.hole.pin)
        .concat(p.wires.flatMap(w => [w.a, w.b].map(e => e.part + '.' + e.pin)));
      eq(new Set(used).size, used.length, 'two items use one hole');
    };

  test('copy and paste: the new parts sit in free holes with their wire', () => {
    const p = led(),
      w = p.wires.find(q => q.a.pin === 'a24' || q.b.pin === 'a24'),
      c = C.copy(p, { parts: ['R1', 'LED1'], wires: [w.id] }),
      n = C.paste(p, c);
    eq(n.parts.length, 2);
    clean(p);
    const [r, l] = n.parts;
    eq(legs(p, r).length, 2, 'legs of the resistor');
    eq(legs(p, l).length, 2, 'legs of the LED');
    eq(part(p, r).props.ohms, 220);
    const N = AS.netlist(p);
    ok(
      AS.geom
        .leads(p)
        .filter(q => q.part === r)
        .some(q =>
          AS.geom
            .leads(p)
            .filter(z => z.part === l)
            .some(z => N.netOf(q.hole.part, q.hole.pin) === N.netOf(z.hole.part, z.hole.pin))
        ),
      'the copy keeps the connection of the resistor and the LED'
    );
    const nets = ids =>
      new Set(
        AS.geom
          .leads(p)
          .filter(q => ids.includes(q.part))
          .map(q => N.netOf(q.hole.part, q.hole.pin))
      );
    ok(!nets(['R1']).has([...nets([r])][0]) && !nets(['R1']).has([...nets([r])][1]), 'the copy is not in the old rows');
  });
  test('a clip does not change with the project', () => {
    const p = led(),
      c = C.copy(p, { parts: ['R1'], wires: [] });
    part(p, 'R1').props.ohms = 1000;
    eq(part(p, C.paste(p, c).parts[0]).props.ohms, 220);
  });
  test('the copy never has the Uno or a wire to it', () => {
    const p = led(),
      c = C.copy(p, { parts: p.parts.map(q => q.id), wires: p.wires.map(w => w.id) });
    ok(!c.parts.some(q => q.kind === 'uno'));
    ok(c.wires.length < p.wires.length);
    eq(C.copy(p, { parts: ['uno'], wires: [] }), null, 'only the Uno');
    eq(C.copy(p, { parts: [], wires: [] }), null, 'nothing');
  });
  test('a copy of a breadboard has its parts and its wires, and does not cover other parts', () => {
    const p = led(),
      n = C.paste(p, C.copy(p, { parts: [board(p).id], wires: [] }));
    eq(n.parts.length, 3, 'breadboard, resistor and LED');
    clean(p);
    const B = p.parts.filter(q => AS.geom.isSocket(q.kind)).map(C.box);
    for (const a of B)
      for (const b of B)
        ok(a === b || a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, 'boards overlap');
  });
  test('ten copies are all in different holes', () => {
    const p = led(),
      c = C.copy(p, { parts: ['LED1'], wires: [] });
    for (let i = 0; i < 10; i++) ok(C.paste(p, c), 'copy ' + i);
    clean(p);
    eq(new Set(p.parts.map(q => q.id)).size, p.parts.length);
  });
  test('paste in a project with no breadboard: the legs are free and the wire goes away', () => {
    const p = led(),
      w = p.wires.find(q => q.a.pin === 'a24' || q.b.pin === 'a24'),
      c = C.copy(p, { parts: ['R1', 'LED1'], wires: [w.id] }),
      q = AS.newProject();
    q.parts = q.parts.filter(z => z.kind === 'uno');
    const n = C.paste(q, c);
    eq(n.parts.length, 2);
    eq(n.wires.length, 0);
    clean(q);
  });
  test('move: the parts and the wire end move, the Uno end stays', () => {
    const p = led(),
      w = p.wires.find(q => [q.a.pin, q.b.pin].includes('8')),
      sel = { parts: ['R1', 'LED1'], wires: [w.id] },
      f = C.mover(p, sel)(-3, 0);
    eq([f.dx, f.dy], [-3, 0]);
    C.move(p, sel, f.dx, f.dy);
    eq(legs(p, 'R1').sort(), ['c16', 'c20']);
    eq([w.a.pin, w.b.pin].sort(), ['8', 'a16']);
    clean(p);
  });
  test('move: no place outside the board or on used holes', () => {
    const p = led(),
      go = C.mover(p, { parts: ['R1', 'LED1'], wires: [] });
    eq(go(0, -1), null, 'the LED is between the two halves');
    ok(go(0, -1, 3), 'a near place is good');
    const s = C.mover(p, { parts: ['LED1'], wires: [] });
    eq(s(0, 2), null, 'on a leg of the resistor');
  });
  test('move: a breadboard takes its parts, and boards do not overlap', () => {
    const p = led(),
      b = board(p),
      x = part(p, 'R1').x - b.x,
      sel = { parts: [b.id], wires: [] },
      go = C.mover(p, sel);
    C.move(p, sel, 0, 40);
    eq(part(p, 'R1').x - b.x, x);
    eq(legs(p, 'R1').sort(), ['c19', 'c23']);
    clean(p);
    const u = part(p, 'uno');
    eq(go(u.x - b.x, u.y - (b.y - 40)), null, 'the breadboard is on the Uno');
  });
  test('the frame finds parts, boards and wires', () => {
    const p = led(),
      b = C.box(part(p, 'LED1')),
      one = C.inFrame(p, b);
    ok(one.parts.includes('LED1'));
    ok(!one.parts.includes(board(p).id) && !one.parts.includes('uno'));
    const a = C.around(p.parts),
      all = C.inFrame(p, a);
    eq(all.parts.length, p.parts.length);
    eq(all.wires.length, p.wires.length);
  });
  test('a chip does not fit with two legs in one strip', () => {
    const b = AS.mk().gnd().put('74hc595', 'U1', 'f10').done(),
      u = part(b, 'U1'),
      go = C.mover(b, { parts: ['U1'], wires: [] });
    ok(go(1, 0), 'one column to the right');
    eq(go(0, board(b).y + 3 - u.y), null, 'all legs in the top half');
  });

  test('a note keeps its text and has no effect on the circuit', () => {
    const p = led();
    p.parts.push({
      id: 'NOTE1',
      kind: 'note',
      x: 0,
      y: 40,
      rot: 0,
      props: { text: '<b>5V & GND</b>', color: 'blue' }
    });
    const q = AS.cleanProject(copy(p));
    eq(q.parts.at(-1).props, { text: '<b>5V & GND</b>', color: 'blue' });
    const long = copy(p);
    long.parts.at(-1).props = { text: 'x'.repeat(900), color: 'pink' };
    eq(AS.cleanProject(long).parts.at(-1).props, { text: 'x'.repeat(200), color: 'yellow' });
    const s = new AS.Sim(p),
      bare = new AS.Sim(led());
    eq(
      s.problems().map(x => x.code),
      bare.problems().map(x => x.code),
      'a note makes no problem'
    );
    ok(!JSON.stringify(AS.buildGuide(p, s)).includes('NOTE'), 'the parts list has no note');
  });
  test('lines of a text', () => {
    eq(AS.wrapText('one two three', 7, 5), ['one two', 'three']);
    eq(AS.wrapText('a\n\nb', 7, 5), ['a', '', 'b']);
    eq(AS.wrapText('abcdefghij', 4, 5), ['abcd', 'efgh', 'ij']);
    eq(AS.wrapText('one two three four', 5, 2), ['one', 'two…']);
    eq(AS.wrapText('', 5, 2), []);
  });
};
