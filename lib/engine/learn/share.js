// Puts a project into the text of a link, and reads it again. The link has the full project, so no server keeps it.
import AS from '../../as.js';

AS.share = (function () {
  const VERSION = '1.',
    MAX_TEXT = 60000, // letters in a link
    MAX_JSON = 2e6; // A small text can become very large. This limit stops it.

  async function pass(bytes, stream, max) {
    const out = [],
      r = new Blob([bytes]).stream().pipeThrough(stream).getReader();
    let n = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      n += value.length;
      if (n > max) {
        await r.cancel();
        throw new Error('too large');
      }
      out.push(value);
    }
    return new Uint8Array(await new Blob(out).arrayBuffer());
  }
  const to64 = b => {
    let s = '';
    for (const x of b) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const from64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

  return {
    MAX_TEXT,
    async pack(project) {
      const json = new TextEncoder().encode(JSON.stringify(project));
      return VERSION + to64(await pass(json, new CompressionStream('deflate-raw'), MAX_JSON));
    },
    // Returns a clean project, or null if the text is damaged.
    async unpack(text) {
      if (typeof text !== 'string' || !text.startsWith(VERSION) || text.length > MAX_TEXT) return null;
      try {
        const b = await pass(from64(text.slice(VERSION.length)), new DecompressionStream('deflate-raw'), MAX_JSON);
        return AS.cleanProject(JSON.parse(new TextDecoder().decode(b)));
      } catch {
        return null;
      }
    }
  };
})();
