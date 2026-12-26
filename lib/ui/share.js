// The window "Share": a link that has the full project in it.
import AS from '../as.js';

AS.showShare = async function (app) {
  app.syncCode();
  const E = AS.el,
    P = app.project,
    g = app.learn.game,
    code = await AS.share.pack(P),
    link = `${location.origin}/project/new#p=${code}`,
    local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  // A text field and a button that copies it.
  const field = (label, text) => {
    const long = text.includes('\n'),
      f = E(long ? 'textarea' : 'input', { readonly: true, 'aria-label': label, rows: long ? '3' : null });
    f.value = text;
    f.addEventListener('focus', () => f.select());
    const b = AS.btn({
      icon: 'copy',
      text: 'Copy',
      on: async () => {
        try {
          await navigator.clipboard.writeText(text);
          b.querySelector('span').textContent = 'Copied';
        } catch {
          f.focus(); // The browser does not permit it. The person can copy the selected text.
        }
      }
    });
    return E('div', { class: 'copy' }, f, b);
  };
  const best = g && g.best,
    slug = g && g.c.id.slice(2);
  const d = E(
    'dialog',
    { class: 'small share' },
    g
      ? [
          E('h2', {}, 'Challenge a friend'),
          E('p', {}, 'Send this text. Your code is not in it.'),
          field(
            'Text for a friend',
            (best
              ? `I finished the robot challenge "${g.c.title}": ${AS.scoreText(g.c, best.best)}, ${best.stars} of 3 stars. Can you beat me?`
              : `Can you finish the robot challenge "${g.c.title}"?`) + `\n${location.origin}/challenge/${slug}`
          )
        ]
      : null,
    E('h2', {}, 'Share this project'),
    code.length > AS.share.MAX_TEXT
      ? E('p', {}, 'This project is too large for a link. Use File, then Save file.')
      : [
          E('p', {}, 'The link has the full circuit, the sketch and your notes. Each person gets a separate copy.'),
          field('Link to this project', link)
        ],
    local
      ? E(
          'p',
          { class: 'dim' },
          'You use the simulator on your own computer. The link opens only on a computer that also runs it.'
        )
      : null,
    E('div', { class: 'row end' }, AS.btn({ text: 'Close', on: () => d.close() }))
  );
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.showModal();
};

// Reads the project of a link. undefined: the address has no project. null: the link is damaged.
AS.readShared = async function (hash) {
  const m = /^#p=(.+)$/.exec(hash);
  return m ? AS.share.unpack(m[1]) : undefined;
};
