// Players for the project tests. A player sees the lights and presses the buttons, as a person does.
// Each player is a function (sim, memory). The test calls it each 20 ms of simulated time.
const memoryPlayer = wrong => (s, m) => {
  // m.show: the lights of the pattern. A pause of 600 ms means that it is the turn of the player.
  const L = ['LED1', 'LED2', 'LED3', 'LED4'],
    on = L.findIndex(q => (s.part(q)?.st.b || 0) > 0.12),
    t = s.ms;
  m.show = m.show || [];
  m.play = m.play || [];
  if (m.down !== undefined) {
    if (t > m.until) {
      s.press('BTN' + (m.down + 1), false);
      m.down = undefined;
      m.next = t + 250;
      m.t = t;
      if (!m.play.length) {
        m.show = [];
        m.rounds = (m.rounds || 0) + 1;
      }
    }
    return;
  }
  if (m.play.length) {
    if (t > m.next) {
      const k = m.play.shift();
      s.press('BTN' + (k + 1), true);
      m.down = k;
      m.until = t + 200;
    }
    m.was = on;
    return;
  }
  if (t < (m.next || 0)) {
    m.was = on;
    return;
  }
  if (on >= 0 && m.was < 0) m.show.push(on);
  if (on >= 0) m.t = t;
  m.was = on;
  if (m.show.length && on < 0 && t - m.t > 600) {
    m.play = [...m.show];
    if (wrong && m.rounds === 1) m.play = [(m.show[0] + 1) % 4];
    m.next = t;
  }
};

export const players = {
  'b-memory.answer': memoryPlayer(true),
  'b-memory.grow': memoryPlayer(false)
};
