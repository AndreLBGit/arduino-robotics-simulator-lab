// The window "Keep your work": a file to continue later, and a link that has the full project in it.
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
  const saved = E('p', { class: 'saved', role: 'status', hidden: true });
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
    E('h2', {}, 'Keep your work'),
    E('p', { class: 'dim' }, app.where()),
    E(
      'section',
      { class: 'keep' },
      E('h3', {}, AS.icon('file'), 'Save as a file'),
      E('p', {}, 'For you. Open the file later and continue at the same point: wires, sketch and step.'),
      saved,
      AS.btn({
        icon: 'save',
        text: 'Save the file',
        class: 'filesave',
        on: () => {
          saved.hidden = false;
          saved.replaceChildren(AS.icon('check'), `Saved: ${app.files.save()}. It is in your Downloads folder.`);
        }
      })
    ),
    E(
      'section',
      { class: 'keep' },
      E('h3', {}, AS.icon('link'), 'Share with a link'),
      code.length > AS.share.MAX_TEXT
        ? E('p', {}, 'This project is too large for a link. Use the file.')
        : [
            E('p', {}, 'For a friend. The link has your circuit, your sketch and your notes. Your friend gets a copy.'),
            field('Link to this project', link)
          ],
      local
        ? E(
            'p',
            { class: 'dim' },
            'You use the simulator on your own computer. The link opens only on a computer that also runs it.'
          )
        : null
    ),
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
