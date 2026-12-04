// Share successful/in-flight code loads, but allow the next attempt after a transient failure.
export function createModuleLoader(importModule) {
  let pending;
  return () => {
    if (!pending) pending = Promise.resolve().then(importModule).catch(error => {
      pending = null;
      throw error;
    });
    return pending;
  };
}
