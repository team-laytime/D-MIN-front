// Screen stores register only when loaded. Reset remains synchronous and never downloads unused screens.
export const SESSION_OPENED = Date.now();
const stores = new Map();
export function registerDemoReset(name, reset) {
  stores.set(name, reset);
  return () => {
    if (stores.get(name) === reset) stores.delete(name);
  };
}
export function resetDemoStores() {
  for (const reset of stores.values()) reset();
}
