// The robot challenges and the share links.

export default ({ AS, test, ok, eq }) => {
  // Runs a project until the challenge ends. Returns the end and the simulation.
  const play = (c, project) => {
    const s = new AS.Sim(project);
    ok(s.start(), 'does not start');
    const r = new AS.ChallengeRun(c, s);
    let end = null;
    while (!end && s.ms < c.limit * 1000 + 200) {
      s.runFor(20);
      end = r.poll();
    }
    return { end, s, r };
  };
  const get = id => AS.challenges.find(c => c.id === id);

  for (const c of AS.challenges) {
    test(`${c.title}: the first sketch does not reach the goal`, () => {
      const { end } = play(c, c.start());
      ok(end && end.lost, JSON.stringify(end));
    });
    test(`${c.title}: the answer gives two stars, so a learner can do better`, () => {
      const { end, s, r } = play(c, c.solution());
      ok(end && end.score > 0, JSON.stringify(end));
      eq(end.stars, 2, 'stars at ' + end.score);
      eq(r.stars(c.stars[1]), 3, 'stars at the limit');
      eq(
        s
          .problems()
          .filter(p => p.severity !== 'info')
          .map(p => p.message),
        [],
        'problems'
      );
      eq(r.poll(), null, 'the end comes one time');
    });
  }

  test('three stars are possible', () => {
    const park = get('c-park').solution(),
      race = get('c-race').solution(),
      track = get('c-track').solution();
    park.code = park.code
      .replace('distance > 25', 'distance > 32')
      .replace('drive(170, 174)', 'drive(248, 255)')
      .replace('drive(0, 0);\n  }', 'drive(0, 0);\n    while (true) {}\n  }');
    eq(play(get('c-park'), park).end.stars, 3, 'park');
    for (const [p, c] of [
      [race, 'c-race'],
      [track, 'c-track']
    ]) {
      p.code = p.code
        .replace('drive(150, 155)', 'drive(255, 255)')
        .replace('drive(90, 165)', 'drive(0, 255)')
        .replace('drive(165, 90)', 'drive(255, 0)');
      eq(play(get(c), p).end.stars, 3, c);
    }
  });
  test('a different area does not count', () => {
    const p = get('c-maze').solution();
    p.parts.find(q => q.kind === 'robot').props.map = 'empty';
    ok(play(get('c-maze'), p).end.lost.includes('Maze'));
  });
  test('a robot that turns on the spot is not parked', () => {
    const c = get('c-park'),
      g = AS.world.MAPS.park.goal,
      s = { x: g.x + 0.1, y: g.y + 0.1, v: 0, vl: 0.2, vr: -0.2, bumps: 0, path: 1 },
      m = {};
    for (let t = 0; t < 5; t += 0.5) ok(!c.judge(s, t, m).score);
    s.vl = s.vr = 0;
    s.bumps = 2;
    c.judge(s, 5, m);
    eq(c.judge(s, 6, m).score, 15, 'time with two contacts');
  });
  test('the floor has a square for each place that the robot can clean', () => {
    const m = AS.world.MAPS.dirt,
      n = AS.world.cells(m).length;
    ok(n > 250 && n < 300, 'squares ' + n);
  });

  test('a link gives the same project again', async () => {
    for (const p of [get('c-maze').solution(), AS.examples[2].make()]) {
      p.name = 'Käse 🤖';
      const t = await AS.share.pack(p);
      ok(/^1\.[\w-]+$/.test(t), 'letters of a link');
      ok(t.length < 4000, 'length ' + t.length);
      eq(await AS.share.unpack(t), AS.cleanProject(p));
    }
  });
  test('a damaged link gives nothing', async () => {
    const t = await AS.share.pack(get('c-maze').start()),
      other = await AS.share.pack({ parts: 'no' });
    for (const bad of ['', '1.', '1.%%%', '2.' + t.slice(2), t.slice(0, 200), other, 'x'.repeat(99999), null])
      eq(await AS.share.unpack(bad), null, String(bad).slice(0, 20));
  });
  test('a small text that becomes very large stops', async () => {
    const p = get('c-maze').start(),
      big = JSON.stringify({ ...p, more: ' '.repeat(5e6) }),
      z = new Blob([big]).stream().pipeThrough(new CompressionStream('deflate-raw')),
      t = '1.' + Buffer.from(await new Response(z).arrayBuffer()).toString('base64url');
    ok(t.length < AS.share.MAX_TEXT, 'length ' + t.length);
    eq(await AS.share.unpack(t), null);
  });
};
