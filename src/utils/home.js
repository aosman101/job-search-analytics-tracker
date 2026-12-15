import { daysUntilGhost } from "./applicationMetrics";
import { addDays, mondayOf, parseLocalDate } from "./dates";
import { dismissKey } from "./dismissals";

/**
 * The applications worth acting on now, most pressing first: interviews in the
 * next week, then overdue follow-ups, then ones about to be auto-ghosted. Each
 * application appears once, and Pipeline dismissals are respected.
 */
export function buildFocusList(metrics, isDismissed) {
  const weekEnd = addDays(metrics.today, 7);
  const groups = [
    { kind: "interview", dismissGroup: "interviews", apps: metrics.upcomingInterviews.filter((app) => app.interviewDate <= weekEnd) },
    { kind: "due", dismissGroup: "due", apps: [...metrics.dueFollowUps].sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)) },
    { kind: "risk", dismissGroup: "risk", apps: [...metrics.atRiskApps].sort((a, b) => daysUntilGhost(a) - daysUntilGhost(b)) },
  ];
  const seen = new Set();
  const items = [];
  for (const { kind, dismissGroup, apps } of groups) {
    for (const app of apps) {
      if (seen.has(app.id) || isDismissed(dismissKey(dismissGroup, app))) continue;
      seen.add(app.id);
      items.push({ app, kind });
    }
  }
  return items;
}

/** The last `count` Monday-based weeks, oldest first, with the applications sent in each. */
export function buildWeeks(apps, today, count = 8) {
  const thisWeek = mondayOf(today);
  const weeks = Array.from({ length: count }, (_, index) => {
    const start = addDays(thisWeek, (index - count + 1) * 7);
    return {
      start,
      label: parseLocalDate(start).toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      apps: [],
    };
  });
  const byStart = new Map(weeks.map((week) => [week.start, week]));
  for (const app of apps) byStart.get(mondayOf(app.dateApplied))?.apps.push(app);
  return weeks;
}
