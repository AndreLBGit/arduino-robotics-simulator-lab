// The scripts must not change your saved projects. This gives the page an empty store.
// The page also saves when it closes. A route of Playwright does not see that request, so the page itself must stop it.
// items: what the server has at the start. The page puts each value that it sends into window.sent.
export const noStore = (context, items = {}) =>
  context.addInitScript(items => {
    window.sent = {};
    const real = window.fetch;
    window.fetch = (url, options) => {
      if (!String(url).includes('/api/store')) return real(url, options);
      if (options?.method === 'PUT') window.sent[String(url).split('/').pop()] = JSON.parse(options.body);
      return Promise.resolve(Response.json({ items, ok: true }));
    };
  }, items);
