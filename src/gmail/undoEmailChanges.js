const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Reverses one Gmail sync without touching anything edited since.
 *
 * `before` and `after` are the lists either side of the sync; `current` is the
 * list now. A field goes back only if it still holds what the sync wrote, and
 * an application the sync added is removed only if it hasn't been edited.
 */
export function undoEmailChanges(current, before, after) {
  const beforeById = new Map(before.map((app) => [app.id, app]));
  const afterById = new Map(after.map((app) => [app.id, app]));

  return current.flatMap((app) => {
    const synced = afterById.get(app.id);
    const original = beforeById.get(app.id);
    if (!synced) return [app];
    if (!original) return same(app, synced) ? [] : [app];
    if (same(original, synced)) return [app];

    const restored = { ...app };
    for (const key of new Set([...Object.keys(original), ...Object.keys(synced)])) {
      if (same(original[key], synced[key]) || !same(app[key], synced[key])) continue;
      if (key in original) restored[key] = original[key];
      else delete restored[key];
    }
    return [restored];
  });
}
