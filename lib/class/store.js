// Keeps the works in this browser. IndexedDB has space for many classes, and localStorage has not.
const NAME = 'class-works',
  TABLE = 'works',
  LEFT = 'left';

const result = request =>
  new Promise((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });

let base;
const open = () =>
  (base ??= (() => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE, { keyPath: 'id' });
    return result(request);
  })());

let channel;
const news = () => (channel ??= new BroadcastChannel(NAME)); // A channel does not send a message to its own tab.

/** act changes the table, and calls commit after its last change. Without commit, an immediate reload cancels the change. */
async function change(act) {
  const change = (await open()).transaction(TABLE, 'readwrite');
  act(change.objectStore(TABLE), () => change.commit());
  await new Promise((done, fail) => {
    change.oncomplete = done;
    change.onabort = () => fail(change.error);
  });
  news().postMessage('');
}

export const store = {
  /** @returns {Promise<import('./works.js').Work[]>} */
  all: async () => result((await open()).transaction(TABLE).objectStore(TABLE).getAll()),
  put: work =>
    change((table, commit) => {
      table.put(work);
      commit();
    }),
  /** Changes only these fields of the saved works, because a different tab can have changed the others. */
  patch: (ids, part) =>
    change((table, commit) => {
      let left = ids.length;
      for (const id of ids)
        table.get(id).onsuccess = ({ target }) => {
          if (target.result) table.put({ ...target.result, ...part });
          if (!--left) commit();
        };
    }),
  remove: ids =>
    change((table, commit) => {
      ids.forEach(id => table.delete(id));
      commit();
    }),
  /** Tells the other tabs that this tab stops its checks. */
  leave: () => news().postMessage(LEFT),
  /** Calls act after a change in a different tab. left: that tab stopped its checks. @param {(left: boolean) => void} act @param {AbortSignal} signal */
  watch: (act, signal) => news().addEventListener('message', ({ data }) => act(data === LEFT), { signal })
};
