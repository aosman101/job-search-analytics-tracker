import { describe, expect, it } from "vitest";
import { buildTrackerMetrics } from "./applicationMetrics";
import { dismissKey } from "./dismissals";
import { buildFocusList, buildWeeks, topValues } from "./home";

// A Tuesday.
const TODAY = "2026-05-26";
const NOW = new Date(2026, 4, 26, 9);
const never = () => false;

describe("focus list", () => {
  const apps = [
    { id: 1, status: "Applied", dateApplied: "2026-05-08" },
    { id: 2, status: "Applied", dateApplied: "2026-05-20", followUpDate: "2026-05-25" },
    { id: 3, status: "Applied", dateApplied: "2026-05-20", followUpDate: "2026-05-22" },
    { id: 4, status: "Interview", dateApplied: "2026-05-20", interviewDate: "2026-05-28" },
    { id: 5, status: "Interview", dateApplied: "2026-05-20", interviewDate: "2026-06-20" },
    { id: 6, status: "Applied", dateApplied: "2026-05-25" },
  ];
  const metrics = buildTrackerMetrics(apps, { now: NOW });

  it("puts this week's interviews first, then overdue follow-ups, then ghost risk", () => {
    expect(buildFocusList(metrics, never).map(({ app, kind }) => [app.id, kind])).toEqual([[4, "interview"], [3, "due"], [2, "due"], [1, "risk"]]);
  });

  it("lists an application once even when it qualifies twice", () => {
    const both = buildTrackerMetrics([{ id: 1, status: "Applied", dateApplied: "2026-05-08", followUpDate: "2026-05-20" }], { now: NOW });
    expect(buildFocusList(both, never).map(({ kind }) => kind)).toEqual(["due"]);
  });

  it("leaves out reminders dismissed in the Pipeline", () => {
    const hidden = dismissKey("due", apps[2]);
    expect(buildFocusList(metrics, (key) => key === hidden).map(({ app }) => app.id)).toEqual([4, 2, 1]);
  });
});

describe("weekly activity", () => {
  it("groups applications into Monday-based weeks ending with this one", () => {
    const weeks = buildWeeks([
      { id: 1, dateApplied: "2026-05-25" },
      { id: 2, dateApplied: "2026-05-24" },
      { id: 3, dateApplied: "2026-05-18" },
      { id: 4, dateApplied: "2026-01-01" },
      { id: 5, dateApplied: "" },
    ], TODAY, 3);
    expect(weeks.map((week) => week.start)).toEqual(["2026-05-11", "2026-05-18", "2026-05-25"]);
    expect(weeks.map((week) => week.apps.map((app) => app.id))).toEqual([[], [2, 3], [1]]);
    expect(weeks[2].label).toBe("25 May");
  });
});

describe("top values", () => {
  it("counts the most common roles and skips ones Gmail couldn't read", () => {
    const apps = [{ role: "Data Analyst" }, { role: "Data Engineer " }, { role: "Data Engineer" }, { role: "Role not detected" }, {}];
    expect(topValues(apps, "role")).toEqual([["Data Engineer", 2], ["Data Analyst", 1]]);
  });
});
