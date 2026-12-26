import { describe, expect, it } from "vitest";
import { undoEmailChanges } from "./undoEmailChanges";

const before = [
  { id: 1, company: "Acme", status: "Applied", notes: "" },
  { id: 2, company: "Globex", status: "Applied", notes: "" },
];
const after = [
  { id: 3, company: "Initech", status: "Applied", notes: "Auto-added" },
  { id: 1, company: "Acme", status: "Rejected", rejectedAt: "2026-12-01", notes: "" },
  before[1],
];

describe("undoEmailChanges", () => {
  it("restores the list exactly when nothing was edited since", () => {
    expect(undoEmailChanges(after, before, after)).toEqual(before);
  });

  it("keeps edits made after the sync", () => {
    const current = after.map((app) => (app.id === 1 ? { ...app, notes: "Called them" } : app.id === 2 ? { ...app, status: "Interview" } : app));
    const undone = undoEmailChanges(current, before, after);
    expect(undone.find((app) => app.id === 1)).toEqual({ id: 1, company: "Acme", status: "Applied", notes: "Called them" });
    expect(undone.find((app) => app.id === 2).status).toBe("Interview");
  });

  it("keeps applications added by hand, and synced ones that were then edited", () => {
    const current = [{ id: 9, company: "Manual" }, ...after.map((app) => (app.id === 3 ? { ...app, role: "Analyst" } : app))];
    expect(undoEmailChanges(current, before, after).map((app) => app.id)).toEqual([9, 3, 1, 2]);
  });

  it("does not bring back an application deleted since", () => {
    expect(undoEmailChanges(after.filter((app) => app.id !== 1), before, after).map((app) => app.id)).toEqual([2]);
  });
});
