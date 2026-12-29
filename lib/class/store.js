// Keeps the works in this browser. IndexedDB has space for many classes, and localStorage has not.
const NAME = 'class-works',
  TABLE = 'works';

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

async function change(work) {
  const change = (await open()).transaction(TABLE, 'readwrite');
  work(change.objectStore(TABLE));
  change.commit(); // Without this, an immediate reload cancels the change.
  await new Promise((done, fail) => {
    change.oncomplete = done;
    change.onabort = () => fail(change.error);
  });
}

export const store = {
  /** @returns {Promise<import('./works.js').Work[]>} */
  all: async () => result((await open()).transaction(TABLE).objectStore(TABLE).getAll()),
  put: work => change(table => table.put(work)),
  remove: ids => change(table => ids.forEach(id => table.delete(id)))
};
