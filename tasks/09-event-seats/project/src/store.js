// Stands in for the database while we develop and test.

const moment = () => new Promise((resolve) => setImmediate(resolve));

export function createMemoryStore() {
  const values = new Map();
  return {
    async read(key) {
      await moment();
      return structuredClone(values.get(key));
    },
    async write(key, value) {
      const copy = structuredClone(value);
      await moment();
      values.set(key, copy);
    },
  };
}
