// Many random edits with blocks on all sketches of the app. The numbers are the same in each run.
// EDITS=20 makes 20 times more edits. SEED=7 selects other edits. PART=0/4 runs one quarter of the sketches.
import { lost, sketches, walk } from './block-sketches.js';

const dice = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const LINE_END = /[\r\n]/;
const letters = text => text.replace(/[ \t\r\n\u00a0]+/g, '');

/** The correct reasons why the compiler refuses a sketch after a block leaves or changes its place. */
const REASONS = {
  'a name that others use is not there, or is not there yet':
    /is a function|expected '\)' before|was not declared|does not name a type|has not been declared/,
  'two boxes have the same name': /redeclaration|redefinition|already/,
  'a value has the wrong type for its place':
    /cannot convert|invalid operand|no match|cannot use|needs|could not convert|must be|invalid conversion|not supported|not an integer|array subscript|request for member|forbids|no '|conversion from|no function|wrong type|no viable/i,
  'a function has no answer, or an answer that it cannot give': /return/,
  'a constant changes': /read-only|const/,
  'a calculation divides by 0': /zero/,
  'a list has a different length': /too many initializers|size of array|array size/
};

export default ({ AS, test, ok, eq }) => {
  const B = AS.blocks,
    [part, parts] = (process.env.PART || '0/1').split('/').map(Number),
    more = +(process.env.EDITS || 1),
    seed = +(process.env.SEED || 1),
    all = sketches(AS).filter((_, i) => i % parts === part);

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
  const compile = (code, what) => {
    const r = AS.cpp.compile(code),
      first = r.ok ? null : r.diagnostics.find(d => d.severity === 'error');
    if (!first) return;
    const reason = Object.keys(REASONS).find(k => REASONS[k].test(first.message));
    ok(reason && !what.strict, `${what.name}: the compiler refuses: ${first.message} (line ${first.line})\n${code}`);
    refused.set(`${what.op}: ${reason}`, (refused.get(`${what.op}: ${reason}`) || 0) + 1);
  };
  const good = (code, r, what) => {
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
      // A box in the top part can use only the names above it.
      if (place.slot && place.slot.split('/')[2] !== 'body' && /does not know the name/.test(r.error)) return;
      // The number 0 is not a pin with a ~ mark.
      if (entry.kind === 'number' && /^Pin 0/.test(r.error)) return;
      good(s.code, r, what);
      if (place.slot) {
        if (!needs.length) eq(r.key, place.slot, what.name);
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
        entry.kind.replace('repeat', 'count'),
        what.name + ' key'
      );
      if (needs.length) return;
      const line = r.code
          .slice(0, find(r.code, r.key).from)
          .split(/\r\n|\n|\r/)
          .at(-1),
        near = listOf(s.code, place.body).filter(b => startsLine(s.code, b));
      if (near.length && !line.trim())
        ok(
          near.some(b => indent(s.code, b) === line),
          `${what.name}: the indent is wrong\n${r.code}`
        );
    });
  });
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
      const back = B.insert(r.code, { body, index: +index }, s.code.slice(b.from, b.to));
      ok(!back.error, `${what.name}: ${back.error}`);
      eq(tree(back.code, true), tree(s.code, true), what.name + ' and back');
      compile(back.code, { ...what, strict: true });
    });
  });

  /** The two cases that cannot get their old text again. The tree is the same, and only spaces and { } differ. */
  const noWayBack = (code, b, place) => {
    const owner = listOf(code, b.key.split('/').slice(0, -1).join('/')),
      i = owner.indexOf(b),
      sameLine = (x, y) => x && y && !LINE_END.test(code.slice(x.to, y.from)),
      bodyKey = b.key.split('/').slice(0, -1).join('/');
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
      what.name += ` to ${text}`;
      good(s.code, r, what);
      const now = find(r.code, slot.key);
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
      if (/^(Pin|The sketch does not know)/.test(r.error)) return;
      good(s.code, r, what);
      const now = find(r.code, place.slot);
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

  test('Blocks: the compiler refuses an edit only for a known reason', () => {
    for (const [why, n] of [...refused, ...lostText]) if (process.env.SHOW) console.log(`${n} x ${why}`);
  });
};
