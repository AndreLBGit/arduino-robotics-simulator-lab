// Many random edits with blocks on all sketches of the app. The numbers are the same in each run.
// EDITS=20 makes 20 times more edits. SEED=7 selects other edits. PART=0/4 runs one quarter of the sketches.
import { dice, difficult, lost, piecesOf, sketches, walk } from './block-sketches.js';

const NAMES = Object.getOwnPropertyNames(Object.prototype);
const LINE_END = /[\r\n]/;
const letters = text => text.replace(/[ \t\r\n\u00a0]+/g, '');

/** The correct reasons why the compiler refuses a sketch after an edit, and the edits that can have each reason. */
const REASONS = [
  {
    why: 'a name that others use is not there, or is not there yet',
    says: /is a function|expected '\)' before|was not declared|does not name a type|has not been declared/,
    edits: ['insert', 'remove', 'move', 'move a value']
  },
  { why: 'two boxes have the same name', says: /redeclaration|redefinition/, edits: ['copy', 'move'] },
  {
    why: 'a value has the wrong type for its place',
    says: /cannot convert|invalid operand|no match|could not convert|must be|invalid conversion|not an integer|array subscript|request for member|forbids|no '|conversion from/,
    edits: ['insert', 'set', 'move a value']
  },
  {
    why: 'a function has no answer, or an answer that it cannot give',
    says: /return/,
    edits: ['remove', 'move', 'set', 'move a value']
  },
  { why: 'a constant changes', says: /read-only|const/, edits: ['insert', 'set', 'move a value'] },
  { why: 'a calculation divides by 0', says: /zero/, edits: ['set', 'move a value'] },
  {
    why: 'a list is too large for the memory',
    says: /^the variables need \d+ bytes, but the Uno has 2048 bytes$/,
    edits: ['set', 'move a value']
  },
  {
    why: 'a list has a different length',
    says: /too many initializers|size of array|array size/,
    edits: ['insert', 'set', 'move a value']
  }
];
export default ({ AS, test, ok, eq, run }) => {
  const B = AS.blocks,
    [part, parts] = (process.env.PART || '0/1').split('/').map(Number),
    more = +(process.env.EDITS || 1),
    seed = +(process.env.SEED || 1),
    all = [...sketches(AS), ...difficult].filter((_, i) => i % parts === part);

  const known = new Map();
  /** The tests read the same sketch many times. */
  const readOnce = code => {
    if (!known.has(code)) {
      if (known.size > 20) known.clear();
      known.set(code, B.read(code));
    }
    return known.get(code);
  };

  // ---------- The tree as plain data ----------
  const kindOf = b => (/^(count|repeat)$/.test(b.kind) ? 'for' : b.kind);
  const headOf = (code, b) => {
    let head = '',
      at = b.from;
    for (const body of b.bodies) {
      head += code.slice(at, body.from);
      at = body.to;
    }
    head = letters(head + code.slice(at, b.to));
    return b.bodies.length ? head.replace(/[{}]/g, '') : head;
  };
  const treeOf = (code, blocks, kinds) =>
    blocks.map(b => ({
      head: (kinds ? kindOf(b) + ' ' : '') + headOf(code, b),
      bodies: b.bodies.map(body => treeOf(code, body.blocks, kinds))
    }));
  const tree = (code, kinds) => treeOf(code, readOnce(code).tops, kinds);
  const listAt = (root, bodyKey, code) => {
    let list = root,
      blocks = readOnce(code).tops;
    const path = bodyKey.split('/').slice(1);
    for (let i = 0; i < path.length; i += 2) {
      const n = blocks[path[i]].bodies.findIndex(b => b.name === path[i + 1]);
      list = list[path[i]].bodies[n];
      blocks = blocks[path[i]].bodies[n].blocks;
    }
    return list;
  };
  const plainText = text => text.replace(/^\((.*)\)$/, '$1');
  const valueOf = slot => (slot.block ? valuesOf(slot.block) : letters(plainText(slot.text)));
  // A loop shows its counter only when its blocks use it, so these two kinds are the same here.
  const valuesOf = b => {
    const slots =
      kindOf(b) === 'for'
        ? b.slots.filter(s => /^(to|times)$/.test(s.name)).map(valueOf)
        : b.slots.map(s => [s.name, valueOf(s)]);
    return b.kind === 'code' ? ['code'] : [kindOf(b), ...slots, ...b.bodies.map(x => x.blocks.map(valuesOf))];
  };
  const find = (code, key) => {
    let hit;
    walk(readOnce(code).tops, b => {
      if (b.key === key) hit ??= b;
      for (const s of b.slots) if (s.key === key) hit = s;
    });
    return hit;
  };
  const list = code => {
    const found = { blocks: [], slots: [] };
    walk(readOnce(code).tops, b => {
      if (/^(value|condition)$/.test(b.shape)) for (const s of b.slots) found.slots.push({ owner: b, slot: s });
      else {
        found.blocks.push(b);
        for (const s of b.slots) found.slots.push({ owner: b, slot: s });
      }
    });
    return found;
  };

  const refused = new Map();
  const compiles = new Map();
  const compile = (code, what) => {
    if (what.from !== undefined) {
      if (!compiles.has(what.from)) compiles.set(what.from, AS.cpp.compile(what.from).ok);
      if (!compiles.get(what.from)) return;
    }
    const r = AS.cpp.compile(code),
      first = r.ok ? null : r.diagnostics.find(d => d.severity === 'error');
    if (!first) return;
    const reason = REASONS.find(x => x.says.test(first.message) && x.edits.includes(what.op))?.why;
    const [, name] = /'(\w+)' (was not|does not|is a function)/.exec(first.message) ?? [];
    ok(
      !name ||
        /(remove|move) #include/.test(what.name) ||
        [what.name, ...piecesOf(code).filter(p => p[0] === '#')].join(' ').match(/\w+/g).includes(name),
      `${what.name}: ${first.message}`
    );
    ok(reason && !what.strict, `${what.name}: the compiler refuses: ${first.message} (line ${first.line})\n${code}`);
    if (process.env.SHOW) console.log(`${what.op} | ${reason} | ${first.message}`);
    refused.set(`${what.op}: ${reason}`, (refused.get(`${what.op}: ${reason}`) || 0) + 1);
  };
  /** Compares all words, signs and comments. Only the text from `from` to `to` can be different. */
  const same = (code, r, { from, to, text, drop = /^$/ }, what) => {
    const only = part => piecesOf(part).filter(p => !drop.test(p)),
      now = only(r.code),
      before = only(code.slice(0, from)),
      after = only(code.slice(to));
    eq(now.slice(0, before.length), before, what.name + ' in front');
    eq(after.length ? now.slice(-after.length) : [], after, what.name + ' behind');
    ok(now.length >= before.length + after.length, what.name + ' lost a piece');
    if (text !== undefined)
      eq(now.slice(before.length, now.length - after.length), only(text), what.name + ' new text');
  };
  const BRACES = /^[{}]$/,
    BRACKETS = /^[()]$/;
  const bodyOf = (code, bodyKey) => {
    if (bodyKey === 'top') return { braces: true, to: code.length, blocks: readOnce(code).tops };
    let hit;
    walk(readOnce(code).tops, b => b.bodies.forEach(x => x.key === bodyKey && (hit = x)));
    return hit;
  };
  const offsetOf = (code, { body, index }) => {
    const b = bodyOf(code, body);
    return b.blocks[index]?.from ?? b.to;
  };
  const dropFor = (code, ...bodies) => (bodies.every(key => bodyOf(code, key).braces) ? undefined : BRACES);

  const good = (code, r, what) => {
    what.from ??= code;
    ok(!r.error, `${what.name}: ${r.error}\n${code}`);
    eq(code.slice(0, r.from) + r.text + code.slice(r.to), r.code, what.name + ' text outside');
    const next = readOnce(r.code);
    ok(next.ok, `${what.name}: ${next.error?.message}\n${r.code}`);
    eq(lost(r.code, next.tops), '', what.name);
    compile(r.code, what);
  };
  const each = (count, run) => {
    all.forEach((s, n) => {
      const random = dice(seed * 1000 + n * parts + part),
        pick = items => items[Math.floor(random() * items.length)];
      for (let i = 0; i < count * more; i++) run(s, pick, i, random);
    });
  };

  test('Blocks: insert puts a new block at its place, and all other blocks stay', () => {
    each(12, (s, pick) => {
      const entry = pick([...B.catalogue, ...B.calls(s.code)]),
        place = pick(B.places(s.code, entry));
      if (!place) return;
      const text = entry.make(s.code, place),
        needs = entry.needs(s.code, place),
        what = { op: 'insert', name: `${s.name}: insert ${text} at ${JSON.stringify(place)}`, strict: !place.slot },
        r = B.insert(s.code, place, text, needs);
      good(s.code, r, what);
      if (!needs.length) {
        const hole = place.slot && find(s.code, place.slot),
          at = hole ? hole.from : offsetOf(s.code, place);
        same(
          s.code,
          r,
          hole
            ? { from: at, to: hole.to, drop: BRACKETS }
            : { from: at, to: at, text, drop: dropFor(s.code, place.body) },
          what
        );
      }
      if (place.slot) {
        if (!needs.length) ok([place.slot, swap(place.slot)].includes(r.key), what.name);
        const { type, block, text: now } = find(r.code, r.key);
        eq(letters(plainText(type === 'text' ? `"${now}"` : now)), letters(text), what.name + ' value');
        ok(
          !!block === !/^(number|text|level|variable)$/.test(entry.kind),
          `${what.name} kind of value ${JSON.stringify(find(r.code, r.key))}`
        );
        return;
      }
      const now = tree(r.code, !needs.length),
        old = tree(s.code, !needs.length);
      for (const line of needs) {
        const at = now.findIndex(b => b.head === letters(line));
        ok(at >= 0, `${what.name}: "${line}" is not at the top`);
        now.splice(at, 1);
        ok(!now.some(b => b.head === letters(line)), `${what.name}: "${line}" is there two times`);
      }
      const added = tree(place.body === 'top' ? text : `void f() {\n${text}\n}`, false);
      const want = place.body === 'top' ? added[0] : added[0].bodies[0][0];
      const [is] = listAt(now, place.body, s.code).splice(place.index, 1);
      eq(needs.length ? is.head : is.head.replace(/^\S+ /, ''), want.head, what.name + ' new block');
      eq(now, old, what.name + ' tree');
      eq(
        find(r.code, r.key).kind.replace('repeat', 'count'),
        // A macro can change the words of a block, so the sketch shows it as code.
        s.code.includes(`#define ${entry.kind}(`) ? 'code' : entry.kind.replace('repeat', 'count'),
        what.name + ' key'
      );
      if (needs.length) return;
      const line = r.code
          .slice(0, find(r.code, r.key).from)
          .split(/\r\n|\n|\r/)
          .at(-1),
        near = listOf(s.code, place.body).filter(b => startsLine(s.code, b) && s.code[b.from] !== '#');
      if (near.length && !line.trim())
        ok(
          near.some(b => indent(s.code, b) === line),
          `${what.name}: the indent is wrong\n${r.code}`
        );
    });
  });
  const swap = key => (key.endsWith('/to') ? key.replace(/to$/, 'times') : key.replace(/times$/, 'to'));
  const listOf = (code, bodyKey) => {
    if (bodyKey === 'top') return readOnce(code).tops;
    let hit;
    walk(readOnce(code).tops, b => b.bodies.forEach(x => x.key === bodyKey && (hit = x.blocks)));
    return hit;
  };
  const indent = (code, b) =>
    code
      .slice(0, b.from)
      .split(/\r\n|\n|\r/)
      .at(-1);
  const startsLine = (code, b) => !indent(code, b).trim();
  const mayMove = b => !b.fixed;

  test('Blocks: remove takes one block away. The same text at the same place gives the same tree', () => {
    each(8, (s, pick) => {
      const b = pick(list(s.code).blocks.filter(mayMove));
      if (!b) return;
      const what = { op: 'remove', name: `${s.name}: remove ${s.code.slice(b.from, b.to)}` },
        r = B.remove(s.code, b.key),
        [index, ...rest] = b.key.split('/').reverse(),
        body = rest.reverse().join('/'),
        want = tree(s.code);
      good(s.code, r, what);
      listAt(want, body, s.code).splice(+index, 1);
      eq(tree(r.code), want, what.name + ' tree');
      same(s.code, r, { from: b.from, to: b.to, text: '', drop: dropFor(s.code, body) }, what);
      const back = B.insert(r.code, { body, index: +index }, s.code.slice(b.from, b.to));
      ok(!back.error, `${what.name}: ${back.error}`);
      eq(tree(back.code, true), tree(s.code, true), what.name + ' and back');
      compile(back.code, { ...what, strict: true });
    });
  });

  /** The cases that cannot get their old text again. The tree is the same, and only spaces and { } differ. */
  const noWayBack = (code, b, place) => {
    const owner = listOf(code, b.key.split('/').slice(0, -1).join('/')),
      i = owner.indexOf(b),
      sameLine = (x, y) => x && y && !LINE_END.test(code.slice(x.to, y.from)),
      bodyKey = b.key.split('/').slice(0, -1).join('/');
    if (/\{\S|[^\s{]\}/.test(code)) return 'no space beside { }';
    const target = bodyOf(code, place.body).blocks;
    if (sameLine(target[place.index - 1], target[place.index])) return 'two blocks on one line';
    let bare = false,
      braces = [];
    walk(readOnce(code).tops, x =>
      x.bodies.forEach(y => {
        if ((y.key === bodyKey || y.key === place.body) && !y.braces) bare = true;
        if (y.key === bodyKey)
          braces = [
            LINE_END.test(code.slice(y.from, y.blocks[0]?.from)),
            LINE_END.test(code.slice(y.blocks.at(-1)?.to, y.to))
          ];
      })
    );
    if (bare) return 'one statement without { }';
    if (code[b.from] === '#' && owner.length === 1) return 'a # line alone in its body';
    if (sameLine(owner[i - 1], b) || sameLine(b, owner[i + 1]) || braces[0] !== braces[1])
      return 'two blocks on one line';
    return '';
  };
  const lostText = new Map();
  test('Blocks: a move there and back gives the same text', () => {
    each(14, (s, pick) => {
      const b = pick(list(s.code).blocks.filter(mayMove));
      if (!b) return;
      const place = pick(B.places(s.code, b, b.key)),
        index = +b.key.split('/').at(-1),
        from = b.key.split('/').slice(0, -1).join('/'),
        what = { op: 'move', name: `${s.name}: move ${s.code.slice(b.from, b.to)} to ${JSON.stringify(place)}` },
        r = B.move(s.code, b.key, place);
      good(s.code, r, what);
      const want = tree(s.code),
        target = listAt(want, place.body, s.code),
        source = listAt(want, from, s.code),
        [node] = source.splice(index, 1, null);
      target.splice(place.index, 0, node);
      source.splice(source.indexOf(null), 1);
      eq(tree(r.code), want, what.name + ' tree');
      const drop = dropFor(s.code, from, place.body) ?? /^$/,
        only = text => piecesOf(text).filter(p => !drop.test(p)),
        at = offsetOf(s.code, place),
        gone = s.code.slice(b.from, b.to),
        first = [Math.min(at, b.from), Math.max(at, b.to)];
      eq(
        only(r.code),
        [
          s.code.slice(0, first[0]),
          ...(at <= b.from ? [gone, s.code.slice(at, b.from)] : [s.code.slice(b.to, at), gone]),
          s.code.slice(first[1])
        ].flatMap(only),
        what.name + ' pieces'
      );
      const to = +r.key.split('/').at(-1),
        now = r.key.split('/').slice(0, -1).join('/');
      if (r.code === s.code) return;
      // The body of the old place can have a new key, because the number of blocks in front of it changed.
      const parts = from.split('/'),
        depth = place.body.split('/').length;
      if (from !== place.body && from.startsWith(place.body + '/') && +parts[depth] >= place.index) parts[depth]++;
      const old = from === place.body ? now : parts.join('/'),
        back = B.move(r.code, r.key, { body: old, index: old === now && index > to ? index + 1 : index });
      ok(!back.error, `${what.name} and back: ${back.error}`);
      eq(tree(back.code, true), tree(s.code, true), what.name + ' and back, tree');
      if (back.code === s.code) return;
      const why = noWayBack(s.code, b, place);
      ok(why, `${what.name} and back: the text is different\n--- before\n${s.code}\n--- after\n${back.code}`);
      eq(letters(back.code).replace(/[{}]/g, ''), letters(s.code).replace(/[{}]/g, ''), what.name + ' letters');
      lostText.set(why, (lostText.get(why) || 0) + 1);
    });
  });

  test('Blocks: copy puts the same block after the first one. A copy of a box gets a free name', () => {
    each(5, (s, pick) => {
      const b = pick(list(s.code).blocks.filter(mayMove));
      if (!b) return;
      const what = { op: 'copy', name: `${s.name}: copy ${s.code.slice(b.from, b.to)}` },
        r = B.copy(s.code, b.key),
        path = b.key.split('/'),
        index = +path.pop();
      good(s.code, r, what);
      same(s.code, r, { from: b.to, to: b.to, drop: dropFor(s.code, path.join('/')) }, what);
      eq(r.key, [...path, index + 1].join('/'), what.name + ' key');
      const now = tree(r.code),
        [twin] = listAt(now, path.join('/'), r.code).splice(index + 1, 1),
        name = x => x?.slots.find(q => q.name === 'name' && !q.options.length)?.text;
      eq(now, tree(s.code), what.name + ' tree');
      const [a, c] = [name(b), name(find(r.code, r.key))],
        head = b.kind !== 'count' && a ? twin.head.replace(c, a) : twin.head;
      eq(head, headOf(s.code, b), what.name + ' text');
      if (b.kind !== 'count' && a) ok(a !== c, what.name + ' has the same name');
    });
  });

  const CHOICES = {
    number: ['7', '-3', '2.5', '1 + 2', 'millis()', '3 < 4', 'true || false'],
    value: ['7', '-3', '1 + 2', '2 * 3', 'digitalRead(4) == LOW', '!true', 'analogRead(A1) % 3'],
    condition: ['true', '3 < 4', 'true && false', 'true || false', '!false', '1 + 2'],
    text: ['a', 'say "hi"', 'C:\\new\\', '");', 'two\nlines', '√ 20 °C', '', '%d // no note /*']
  };
  test('Blocks: a set value changes only its slot, and a calculation keeps its order', () => {
    each(16, (s, pick) => {
      const { owner, slot } = pick(list(s.code).slots) ?? {};
      if (!slot) return;
      const what = {
        op: 'set',
        name: `${s.name}: set ${owner.key} ${slot.name} of ${s.code.slice(owner.from, owner.to)}`
      };
      if (/^(fixed|name)$/.test(slot.type)) return;
      if (slot.type === 'value' && slot.takes.join() === 'text') return;
      const text = pick(
          owner.kind === 'note'
            ? ['new words', '']
            : slot.type === 'text' || slot.type === 'pin' || slot.type === 'choice'
              ? (CHOICES[slot.type] ?? slot.options)
              : CHOICES[slot.type]
        ),
        r = B.set(s.code, owner.key, slot.name, text);
      if (/^(Write a whole number|This loop (can|does not))/.test(r.error)) return;
      what.name += ` to ${text}`;
      good(s.code, r, what);
      const [from, to] =
          owner.kind === 'note'
            ? [owner.from, owner.to]
            : slot.name === 'type'
              ? [slot.from, owner.to]
              : [slot.from, slot.to],
        sign = slot.name === 'op' ? [owner.from, owner.to] : [from, to];
      same(s.code, r, { from: sign[0], to: sign[1], drop: BRACKETS }, what);
      const now = find(r.code, slot.key) ?? find(r.code, swap(slot.key));
      eq(letters(plainText(now.text)), letters(text), what.name + ' value');
      if (slot.type === 'text')
        eq(now.text, text.replace(/\n/g, owner.kind === 'note' ? ' ' : '\n'), what.name + ' words');
      if (slot.name === 'type' && text === 'String') return;
      const shape = code => {
        const { tops } = B.read(code);
        walk(tops, b => {
          for (const q of b.slots)
            if (
              q.key === slot.key ||
              q.key === swap(slot.key) ||
              (/^(make|const)$/.test(owner.kind) && slot.name === 'type' && q.key === `${owner.key}/value`)
            )
              Object.assign(q, { text: '?', block: null });
        });
        return tops.map(valuesOf);
      };
      eq(shape(r.code), shape(s.code), what.name + ' tree\n' + r.code);
    });
  });

  test('Blocks: a value moves to a different slot, and its old slot gets a start value', () => {
    each(6, (s, pick) => {
      const from = pick(list(s.code).slots.filter(({ slot }) => slot.takes.length));
      if (!from) return;
      const { slot } = from,
        shape = slot.type === 'text' ? 'text' : (slot.block?.shape ?? 'value'),
        place = pick(B.places(s.code, { shape }, slot.key).filter(p => !slot.key.startsWith(p.slot + '/')));
      if (!place) return;
      const r = B.move(s.code, slot.key, place),
        what = { op: 'move a value', name: `${s.name}: move ${slot.text} to ${place.slot}` };
      good(s.code, r, what);
      const now = find(r.code, r.key);
      eq(letters(plainText(now.text)), letters(plainText(slot.text)), what.name);
    });
  });

  test('Blocks: a new name changes at all its places, and the sketch still compiles', () => {
    each(3, (s, pick) => {
      const { owner, slot } =
        pick(list(s.code).slots.filter(({ slot: q }) => q.type === 'name' && !q.options.length)) ?? {};
      if (!slot) return;
      const r = B.set(s.code, owner.key, slot.name, 'freshName');
      if (/Change it in the code/.test(r.error)) return;
      good(s.code, r, { op: 'rename', name: `${s.name}: rename ${slot.text}`, strict: true });
      eq(find(r.code, slot.key).text, 'freshName', s.name);
    });
  });

  /** The statement around a value. */
  const ownerOf = (code, key, owner) => {
    let at = owner;
    while (/^(value|condition|text)$/.test(at.shape))
      at = find(code, at.key.split('/').slice(0, -1).join('/')) ?? { kind: '' };
    return at;
  };
  /** Runs a sketch with short delays until the end of its first loop. False if it does not come there. */
  const ends = code => {
    const setup = readOnce(code).tops.find(b => b.kind === 'setup')?.bodies[0],
      last = readOnce(code).tops.find(b => b.kind === 'loop')?.bodies[0];
    if (!setup || !last || !AS.cpp.compile(code).ok) return null;
    const marks = [
      [setup.from, '\nSerial.begin(9600);\n'],
      [last.to, '\nSerial.println("the end");\n']
    ].sort((a, b) => b[0] - a[0]);
    const marked = marks.reduce((text, [at, mark]) => text.slice(0, at) + mark + text.slice(at), code),
      sim = run('#define delay(t) delayMicroseconds(1)\n' + marked, 0);
    while (sim.ms < 20000 && sim.state === 'running' && !sim.serial.includes('the end')) sim.runFor(200);
    if (sim.state === 'error')
      return sim
        .problems()
        .map(p => p.code)
        .join(' ');
    return sim.serial.includes('the end');
  };
  test('Blocks: a sketch with a new block or a new number does not repeat without end', () => {
    let runs = 0;
    const useful = new Map();
    each(1, (s, pick, _, random) => {
      if (/while|goto|#if/.test(s.code) || !/for \(/.test(s.code)) return;
      if (!useful.has(s.code)) useful.set(s.code, ends(s.code));
      if (useful.get(s.code) !== true) return;
      const choice = random(),
        limit = choice < 0.4,
        gone = choice > 0.7;
      let r;
      const limits = list(s.code).slots.filter(({ slot }) => /^(times|to)$/.test(slot.name) && slot.type === 'number');
      if (limit) {
        const { owner, slot } = pick(limits) ?? {};
        if (!slot) return;
        r = B.set(s.code, owner.key, slot.name, pick(['0', '3', '100', '127', '128', '255', '256', '300']));
      } else if (gone) {
        const { slot } =
          pick(
            list(s.code).slots.filter(
              ({ owner, slot: q }) => q.takes.length && /^(count|repeat)$/.test(ownerOf(s.code, q.key, owner).kind)
            )
          ) ?? {};
        if (!slot) return;
        r = B.remove(s.code, slot.key);
      } else {
        const entry = pick(B.catalogue.filter(e => /^(statement|any)$/.test(e.shape)));
        if (/^(while|delay|return|break)$/.test(entry.kind)) return;
        const place = pick(B.places(s.code, entry).filter(p => p.body !== 'top'));
        if (!place) return;
        r = B.insert(s.code, place, entry.make(s.code, place), entry.needs(s.code, place));
      }
      if (/^(Write a whole number|This loop (can|does not))/.test(r.error)) return;
      ok(r.code, `${s.name}: ${r.error}`);
      runs++;
      const end = ends(r.code);
      // A larger number can go outside a list. The simulator tells the learner.
      ok(
        end === null || end === true || ((limit || gone) && /E_INDEX/.test(end)),
        `${s.name}: ${end}, this sketch does not end\n${r.code.slice(r.from - 80, r.to + 80)}`
      );
    });
    if (process.env.SHOW) console.log(`${runs} edited sketches ran to the end`);
  });
  test('Blocks: no function throws, for broken text and wrong places', () => {
    each(1, ({ code }, pick, _, random) => {
      const at = Math.floor(random() * code.length),
        signs = ['', '{', '}', '(', ')', '"', '/*', '*/', '//', '#if', "'", '\\', ';', '\0', 'for('],
        text = code.slice(0, at) + pick(signs) + code.slice(at + Math.floor(random() * 4)),
        keys = ['top/1/body', ...list(code).slots.map(x => x.slot.key), ...list(code).blocks.map(b => b.key)],
        entry = pick([...B.catalogue, ...B.calls(text)]),
        place = pick([{ slot: pick(keys) }, { body: pick(keys), index: pick([0, 1, -1, 1.5, NaN, 99]) }]);
      ok(typeof B.read(text).ok === 'boolean');
      ok(Array.isArray(B.places(text, entry)));
      const lines = entry.needs(text, place);
      for (const r of [
        B.insert(text, place, entry.make(text, place), lines),
        B.insert(text, place, pick(signs), signs),
        B.move(text, pick(keys), place),
        B.remove(text, pick(keys)),
        B.copy(text, pick(keys)),
        B.set(text, pick(keys), pick(['time', 'name', 'op', 'type', 'times', '-note']), pick([...signs, ...NAMES]))
      ])
        ok(typeof r.error === 'string' || B.read(r.code).ok);
    });
  });

  /** The same sketch with comments and line ends at many places between its words. */
  const withNotes = (code, random) =>
    code
      .split(
        /(^[ \t]*#(?:\\\r?\n|[^\r\n])*|\/\/[^\r\n]*|\/\*[^]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[ \t]+|[;{}(),])/m
      )
      .map(part => {
        if (/^[;{}(),]$/.test(part) && random() < 0.12)
          return part + [' /* n */', ' // n\n', '\n', ' /* n */ // m\n', '\n/* n\n n */'][Math.floor(random() * 5)];
        return part;
      })
      .join('');
  test('Blocks: with comments at each possible place, an edit changes only its own words', () => {
    let edits = 0,
      stops = 0;
    each(2, (s, pick, _, random) => {
      const code = withNotes(s.code, random),
        { ok: good, tops } = readOnce(code);
      if (!good) return;
      eq(lost(code, tops), '', s.name);
      const found = list(code).blocks.filter(mayMove),
        braces = piecesOf(code).filter(p => /^[{}]$/.test(p)).length;
      for (const b of [pick(found), pick(found), pick(found)]) {
        if (!b) return;
        const own = code.slice(b.from, b.to),
          place = pick(B.places(code, b, b.key)),
          at = place && offsetOf(code, place),
          rest = code.slice(0, b.from) + '\n' + code.slice(b.to);
        const wants = [
          [B.remove(code, b.key), rest],
          [B.copy(code, b.key), code.slice(0, b.to) + '\n' + own + '\n' + code.slice(b.to), 'names']
        ];
        if (place) {
          wants.push([B.insert(code, place, own), code.slice(0, at) + '\n' + own + '\n' + code.slice(at)]);
          wants.push([
            B.move(code, b.key, place),
            at <= b.from
              ? code.slice(0, at) + '\n' + own + '\n' + code.slice(at, b.from) + '\n' + code.slice(b.to)
              : code.slice(0, b.from) + '\n' + code.slice(b.to, at) + '\n' + own + '\n' + code.slice(at)
          ]);
        }
        for (const [n, [r, want, names]] of wants.entries()) {
          const about = `${s.name}: ${['remove', 'copy', 'insert', 'move'][n]} ${own} at ${b.key}, place ${JSON.stringify(place)}`;
          edits++;
          if (r.error) {
            stops++;
            ok(names && r.error.includes('A sketch has one'), `${about}: ${r.error}\n${code}`);
            continue;
          }
          const plain = text => piecesOf(text).filter(p => !/^[{}]$/.test(p)),
            is = plain(r.code),
            wanted = plain(want);
          eq(is.length, wanted.length, `${about}: number of words`);
          const other = is.filter((p, i) => p !== wanted[i]);
          ok(names ? other.length <= 1 : !other.length, `${about}: ${other.slice(0, 3)}\n${code}\n=====\n${r.code}`);
          const more =
            piecesOf(r.code).filter(p => /^[{}]$/.test(p)).length - piecesOf(want).filter(p => /^[{}]$/.test(p)).length;
          ok(more >= 0 && more <= 4 && more % 2 === 0 && braces >= 0, `${s.name}: ${more} more braces`);
        }
      }
    });
    if (process.env.SHOW) console.log(`${edits} edits with comments, ${stops} stopped`);
  });

  test('Blocks: a reason that is not in the list makes the test fail', () => {
    const stops = (code, op) => {
      try {
        compile(code, { op, name: 'a' });
        return false;
      } catch {
        return true;
      }
    };
    const code = 'void setup() {}\nvoid loop() {\n  int a = 1;\n  int a = 2;\n}\n';
    ok(stops('void setup() { delay(1) }\nvoid loop() {}', 'remove'), 'a lost ;');
    ok(stops(code, 'remove') && !stops(code, 'copy'), 'a reason of a different edit');
    for (const [why, n] of [...refused, ...lostText]) if (process.env.SHOW) console.log(`${n} x ${why}`);
  });
};
