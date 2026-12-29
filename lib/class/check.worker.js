import AS from '../engine/index.js';

const { signal } = new AbortController();
onmessage = async ({ data }) => {
  try {
    postMessage(await AS.handIn.check(AS.handIn.read(data), { signal }));
  } catch {
    postMessage(null);
  }
};
