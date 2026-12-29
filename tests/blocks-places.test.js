// Each place that places() offers must take the block. EACH=1 tries each move, and PART=0/8 one eighth.
import { dice, difficult, sketches, walk } from './block-sketches.js';

export default ({ AS, test, ok }) => {
  const B = AS.blocks,
    [part, parts] = (process.env.PART || '0/1').split('/').map(Number),
    share = process.env.EACH ? 1 : 0.01,
    all = [...sketches(AS), ...difficult].filter((_, i) => i % parts === part);
  const isValue = b => /^(value|condition|text)$/.test(b.shape);

  test('Blocks: each offered place takes the block that moves', () => {
    let moves = 0;
    all.forEach(({ name, code }, n) => {
      const random = dice(n * parts + part),
        held = [];
      walk(B.read(code).tops, b => {
        if (!isValue(b)) held.push([b.key, b]);
        for (const s of b.slots) if (s.takes.length) held.push([s.key, s.block ?? { shape: 'value' }]);
      });
      for (const [key, block] of held)
        for (const place of B.places(code, block, key)) {
          if (random() >= share) continue;
          const r = B.move(code, key, place);
          ok(!r.error, `${name}: move ${key} to ${JSON.stringify(place)}: ${r.error}`);
          moves++;
        }
    });
    ok(moves > 0, 'no moves');
    if (process.env.EACH) console.log(`${moves} moves`);
  });
  test('Blocks: each offered place takes each new block', () => {
    let count = 0;
    all.forEach(({ name, code }, n) => {
      const random = dice(n * parts + part + 1000);
      for (const e of [...B.catalogue, ...B.calls(code)]) {
        if (random() >= 0.06) continue;
        for (const place of B.places(code, e)) {
          if (random() >= 0.06) continue;
          const r = B.insert(code, place, e.make(code, place), e.needs(code, place));
          ok(!r.error, `${name}: insert ${e.label} at ${JSON.stringify(place)}: ${r.error}`);
          count++;
        }
      }
    });
    ok(count > 0, 'no new blocks');
  });
};
