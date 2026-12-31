// Runs tasks with the same key one after the other. Tasks with different keys
// do not wait for each other.

export function createLocks() {
  const waiting = new Map();

  return {
    // How many keys are in use. A key without tasks takes no memory.
    get size() {
      return waiting.size;
    },
    async run(key, task) {
      const before = waiting.get(key);
      let finish;
      waiting.set(key, new Promise((resolve) => { finish = resolve; }));
      try {
        await before;
        return await task();
      } finally {
        waiting.delete(key);
        finish();
      }
    },
  };
}
