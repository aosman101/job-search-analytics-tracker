/** A random id, so two applications added in the same moment can't collide. */
export function makeId() {
  try {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  } catch {
    return Date.now() + Math.floor(Math.random() * 100000);
  }
}

/** Gives an id to any application that lacks one. */
export function ensureIds(apps) {
  let maxId = apps.reduce((max, app) => Math.max(max, typeof app.id === "number" ? app.id : 0), 0);
  return apps.map((app) => {
    if (app.id != null) return app;
    maxId += 1;
    return { ...app, id: maxId };
  });
}
