// Runs the checks outside the page, so the page does not stop. A work that needs too much time gets the result "look".
const LIMIT = 90000,
  WORKERS = 3;
const ERROR = 'The check stopped with an error. Open the work and look at it.',
  SLOW = 'The check needed too much time. Open the work and look at it.';
const failed = text => ({ state: 'look', done: 0, total: 0, problems: [text] });
const newWorker = () => new Worker(new URL('./check.worker.js', import.meta.url), { type: 'module' });

/** @param {(id: string, result: import('./works.js').Result) => void} onResult */
export function createChecker(onResult, { limit = LIMIT, start = newWorker } = {}) {
  const queue = [],
    lanes = Array.from(
      { length: Math.min(WORKERS, Math.max(1, (navigator.hardwareConcurrency || 2) - 1)) },
      () => ({})
    );

  function stop(lane) {
    clearTimeout(lane.timer);
    lane.worker?.terminate();
    lane.worker = lane.job = null;
  }
  function next(lane) {
    if (lane.job || !queue.length) return;
    const job = (lane.job = queue.shift()),
      finish = (result, broken) => {
        clearTimeout(lane.timer);
        if (broken) stop(lane);
        lane.job = null;
        onResult(job.id, result);
        next(lane);
      };
    lane.worker ??= start();
    lane.worker.onmessage = ({ data }) => finish(data ?? failed(ERROR));
    lane.worker.onerror = e => {
      e.preventDefault?.();
      finish(failed(ERROR), true);
    };
    lane.timer = setTimeout(() => finish(failed(SLOW), true), limit);
    lane.worker.postMessage(job.text);
  }
  return {
    add(works) {
      const known = new Set([...queue, ...lanes.map(lane => lane.job)].map(job => job?.id));
      queue.push(...works.filter(({ id }) => !known.has(id)).map(({ id, text }) => ({ id, text })));
      lanes.forEach(next);
    },
    remove(ids) {
      for (const lane of lanes) if (lane.job && ids.includes(lane.job.id)) stop(lane);
      queue.splice(0, queue.length, ...queue.filter(job => !ids.includes(job.id)));
      lanes.forEach(next);
    },
    stop() {
      queue.length = 0;
      lanes.forEach(stop);
    }
  };
}
