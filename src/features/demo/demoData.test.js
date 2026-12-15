import { describe, expect, it } from "vitest";
import { buildAnalytics } from "../../utils/analytics";
import { autoGhost, findNewlyGhosted } from "../../utils/applicationLifecycle";
import { buildTrackerMetrics } from "../../utils/applicationMetrics";
import { buildFocusList } from "../../utils/home";
import { buildDemoApps } from "./demoData";

describe("demo data", () => {
  const TODAY = "2026-05-26";
  const apps = buildDemoApps(TODAY);

  it("gives visitors something to act on whatever day they arrive", () => {
    const metrics = buildTrackerMetrics(apps, { now: new Date(2026, 4, 26, 9) });
    const kinds = buildFocusList(metrics, () => false).map((item) => item.kind);
    expect(kinds).toEqual(expect.arrayContaining(["interview", "due", "risk"]));
    expect(apps.every((app) => app.dateApplied <= TODAY)).toBe(true);
    expect(new Set(apps.map((app) => app.id)).size).toBe(apps.length);
  });

  it("shows placeholders only, never a real-looking company, role, or place", () => {
    for (const app of apps) {
      expect(app.company).toMatch(/^Company [A-Z]$/);
      expect(app.role).toMatch(/^Role [1-3]$/);
      expect(app.location).toMatch(/^Location [1-4]$/);
      expect(["Referral", "Recruiter", "Company Website", "Job board"]).toContain(app.source);
    }
  });

  it("is realistic enough for analytics to have something to say", () => {
    const data = buildAnalytics(apps, { today: TODAY });
    expect(data.insights.length).toBeGreaterThanOrEqual(3);
    expect(data.timing.undated).toBe(0);
    expect(findNewlyGhosted(apps, autoGhost(apps, TODAY))).toEqual([]);
  });
});
