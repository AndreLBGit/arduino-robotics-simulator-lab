// The browser saves first. This module then copies the projects and the progress to the server.
// The server keeps them as files, so they stay when the browser data goes away.
import AS from '../as.js';

// The keys of a class task stay in this browser: the work of a student, and the copies that a teacher opens.
const SHARED = /^(progress|mine|(p|real)\.(?!task-|free-class_)[A-Za-z0-9_-]{1,80})$/,
  WAIT = 700;

AS.sync = (function () {
  const waiting = new Map();
  let refused = false; // On a public address the server keeps no projects. Then only the browser saves.
  const local = k => {
    try {
      return JSON.parse(localStorage.getItem('as.' + k));
    } catch {
      return null;
    }
  };
  const put = (k, v) => {
    try {
      localStorage.setItem('as.' + k, JSON.stringify(v));
    } catch {
      /* no storage */
    }
  };
  const times = () => local('times') || {};
  const stamp = (k, t) => {
    const T = times();
    if (t) T[k] = t;
    else delete T[k];
    put('times', T);
  };

  // Two browsers can have different projects. The list keeps the projects of both.
  function joinLists(a, b, exists) {
    const by = new Map();
    for (const e of [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])
      if (e && exists('p.' + e.id) && !(by.has(e.id) && by.get(e.id).t >= e.t)) by.set(e.id, e);
    return [...by.values()];
  }

  // If the server does not answer, the browser still has the data. The next start sends it again.
  async function send(k, keepalive = false) {
    clearTimeout(waiting.get(k));
    waiting.delete(k);
    if (refused) return;
    const v = local(k),
      url = '/api/store/' + k;
    try {
      if (v === null) await fetch(url, { method: 'DELETE', keepalive });
      else
        await fetch(url, {
          method: 'PUT',
          keepalive,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ t: times()[k] || Date.now(), v })
        });
    } catch {
      /* offline */
    }
  }

  return {
    joinLists,
    get server() {
      return !refused;
    },
    // Before the start: takes the newer value of the server and of the browser for each key.
    async pull() {
      let items;
      try {
        const r = await fetch('/api/store', { signal: AbortSignal.timeout(2500) });
        if (r.status === 403) refused = true;
        if (!r.ok) return;
        items = (await r.json()).items;
      } catch {
        return;
      }
      const T = times(),
        mine = joinLists(local('mine'), items.mine && items.mine.v, k => items[k] !== undefined || local(k) !== null);
      for (const k in items)
        if (SHARED.test(k) && k !== 'mine' && (items[k].t > (T[k] || 0) || local(k) === null)) {
          put(k, items[k].v);
          T[k] = items[k].t;
        }
      put('times', T);
      if (mine.length) {
        put('mine', mine);
        this.push('mine');
      }
      const own = Object.keys(localStorage)
        .filter(k => k.startsWith('as.'))
        .map(k => k.slice(3))
        .filter(k => k !== 'mine' && SHARED.test(k));
      for (const k of own) if (!items[k] || items[k].t < (T[k] || 0)) this.push(k, true);
    },
    push(k, old = false) {
      if (!SHARED.test(k)) return;
      if (!old || !times()[k]) stamp(k, Date.now());
      clearTimeout(waiting.get(k));
      waiting.set(
        k,
        setTimeout(() => send(k), WAIT)
      );
    },
    drop(k) {
      if (!SHARED.test(k)) return;
      stamp(k, 0);
      send(k);
    },
    flush() {
      for (const k of [...waiting.keys()]) send(k, true);
    }
  };
})();

// Asks the server to check a sketch. Returns null if the server does not answer.
AS.checkCpp = async (code, signal) => {
  if (!AS.sync.server) return null;
  try {
    const r = await fetch('/api/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      signal
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
};
