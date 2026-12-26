// The scripts must not change your saved projects. This gives the page an empty store.
// The page also saves when it closes. A route of Playwright does not see that request, so the page itself must stop it.
export const noStore = context =>
  context.addInitScript(() => {
    const real = window.fetch;
    window.fetch = (url, options) =>
      String(url).includes('/api/store') ? Promise.resolve(Response.json({ items: {}, ok: true })) : real(url, options);
  });
