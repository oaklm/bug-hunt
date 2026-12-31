// Keeps the result of slow work for a while. Whoever asks while the work is
// still going on waits for the same result. Failed work is not kept.

export function createCache({ keepFor, now }) {
  const entries = new Map();

  return {
    get(key, work) {
      const entry = entries.get(key);
      if (entry && entry.until > now()) return entry.result;
      const result = Promise.resolve().then(work);
      const fresh = { result, until: now() + keepFor };
      entries.set(key, fresh);
      result.catch(() => {
        if (entries.get(key) === fresh) entries.delete(key);
      });
      return result;
    },
    drop(key) {
      entries.delete(key);
    },
  };
}
