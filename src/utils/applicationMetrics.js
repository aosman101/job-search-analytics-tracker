import { CLOSED_STATUSES, GHOST_DAYS, SECURED_STATUS, hasKnownRole, reachedOffer } from "../constants";
import { lastContactDate } from "./applicationLifecycle";
import { addDays, daysBetween, daysSince, isWithinPastDays, relativeDay, todayISO } from "./dates";

export const STAGE_DEPTH = {
  "": 0,
  "1st Interview": 1,
  "2nd Interview": 2,
  "3rd Interview": 3,
  "Home Assignment": 4,
  "Final Interview": 5,
};

export function reachedInterview(app) {
  return ["Interview", "Offer", SECURED_STATUS].includes(app.status) || Boolean(app.interviewStage) || Boolean(app.interviewStartedAt);
}

/**
 * True once the employer has answered in any form. Sending a follow-up or
 * withdrawing is the applicant's move, so neither counts as a reply.
 */
export function heardBack(app) {
  return app.status === "Rejected" || reachedInterview(app) || reachedOffer(app);
}

export function daysUntilGhost(app, now = new Date()) {
  if (!["Applied", "Follow-Up"].includes(app.status)) return null;
  return Math.max(0, GHOST_DAYS - daysSince(lastContactDate(app), now));
}

function average(values) {
  const numeric = values.filter((value) => typeof value === "number" && value >= 0);
  if (numeric.length === 0) return null;
  return Math.round(numeric.reduce((sum, value) => sum + value, 0) / numeric.length);
}

function rankWithOutcomes(apps, key, limit = 5) {
  return Object.entries(apps.reduce((acc, app) => {
    const value = app[key]?.trim();
    if (!value || (key === "role" && !hasKnownRole(app))) return acc;
    if (!acc[value]) {
      acc[value] = { label: value, total: 0, responses: 0, interviews: 0, offers: 0, active: 0 };
    }
    acc[value].total += 1;
    if (heardBack(app)) acc[value].responses += 1;
    if (reachedInterview(app)) acc[value].interviews += 1;
    if (reachedOffer(app)) acc[value].offers += 1;
    if (!CLOSED_STATUSES.includes(app.status)) acc[value].active += 1;
    return acc;
  }, {}))
    .map(([, item]) => ({
      ...item,
      responseRate: Math.round((item.responses / item.total) * 100),
      interviewRate: Math.round((item.interviews / item.total) * 100),
    }))
    .sort((a, b) => b.total - a.total || b.interviewRate - a.interviewRate)
    .slice(0, limit);
}

export function buildTrackerMetrics(apps, options = {}) {
  const now = options.now || new Date();
  const today = options.today || todayISO(now);
  const sorted = [...apps].sort((a, b) => (b.dateApplied || "").localeCompare(a.dateApplied || ""));
  const openApps = apps.filter((app) => !CLOSED_STATUSES.includes(app.status));
  const dueFollowUps = apps.filter(
    (app) =>
      app.followUpDate &&
      app.followUpDate <= today &&
      !CLOSED_STATUSES.includes(app.status) &&
      !app.followUpStatus,
  );
  const rejectedApps = apps.filter((app) => app.status === "Rejected");
  const rejectionDurations = rejectedApps
    .map((app) => {
      if (!app.dateApplied || !app.rejectedAt) return null;
      return daysBetween(app.dateApplied, app.rejectedAt);
    })
    .filter((value) => typeof value === "number" && value >= 0);
  const interviewDurations = apps
    .map((app) => {
      if (!app.dateApplied || !app.interviewStartedAt) return null;
      return daysBetween(app.dateApplied, app.interviewStartedAt);
    })
    .filter((value) => typeof value === "number" && value >= 0);
  const atRiskApps = sorted.filter((app) => {
    const remaining = daysUntilGhost(app, now);
    return remaining !== null && remaining > 0 && remaining <= 7;
  });
  const unscheduledFollowUps = sorted
    .filter((app) => ["Applied", "Follow-Up"].includes(app.status))
    .filter((app) => !app.followUpDate && daysSince(app.dateApplied, now) >= 5);
  const stalledInterviews = sorted
    .filter((app) => !CLOSED_STATUSES.includes(app.status) && (app.status === "Interview" || app.interviewStage))
    .filter((app) => daysSince(app.updatedAt || app.statusUpdatedAt || app.interviewStartedAt || app.dateApplied, now) >= 7);
  const freshThisWeek = apps.filter((app) => isWithinPastDays(app.dateApplied, 7, now)).length;
  // Soonest first; an interview stays listed on the day itself.
  const upcomingInterviews = apps
    .filter((app) => app.interviewDate && app.interviewDate >= today && !["Rejected", "Withdrawn", "Ghosted", SECURED_STATUS].includes(app.status))
    .sort((a, b) => a.interviewDate.localeCompare(b.interviewDate));
  const nextInterview = upcomingInterviews[0] || null;
  const interviewsThisWeek = upcomingInterviews.filter((app) => app.interviewDate <= addDays(today, 7));
  const upcomingFollowUps = apps
    .filter((app) => app.followUpDate && app.followUpDate > today && app.followUpDate <= addDays(today, 7) && !CLOSED_STATUSES.includes(app.status))
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));

  const needsReview = apps.filter((app) => !hasKnownRole(app) && app.fromEmail);
  // Offers are a decision point: until they're accepted (Job Secured) or
  // declined (Withdrawn), the search outcome is unrecorded.
  const pendingOffers = sorted.filter((app) => app.status === "Offer");
  const securedMissingStart = apps.filter((app) => app.status === SECURED_STATUS && !app.startDate);

  return {
    today,
    sorted,
    dueFollowUps,
    todayCount: apps.filter((app) => app.dateApplied === today).length,
    responseRate: apps.length > 0 ? Math.round((apps.filter(heardBack).length / apps.length) * 100) : 0,
    interviewRate: apps.length > 0 ? Math.round((apps.filter(reachedInterview).length / apps.length) * 100) : 0,
    offerRate: apps.length > 0 ? Math.round((apps.filter(reachedOffer).length / apps.length) * 100) : 0,
    securedRate: apps.length > 0 ? Math.round((apps.filter((app) => app.status === SECURED_STATUS).length / apps.length) * 100) : 0,
    activeApplications: apps.filter((app) => !["Rejected", "Ghosted", "Withdrawn", SECURED_STATUS].includes(app.status)).length,
    interviewQueue: sorted
      .filter((app) => !["Rejected", "Withdrawn", "Ghosted", SECURED_STATUS].includes(app.status) && (app.status === "Interview" || app.status === "Offer" || app.interviewStage))
      // Dated upcoming interviews lead, soonest first; the rest keep newest-applied order.
      .map((app, index) => ({ app, index, key: app.interviewDate && app.interviewDate >= today ? app.interviewDate : "9999" }))
      .sort((a, b) => a.key.localeCompare(b.key) || a.index - b.index)
      .map(({ app }) => app),
    upcomingInterviews,
    upcomingFollowUps,
    avgDaysToRejection:
      average(rejectionDurations),
    avgDaysToInterview: average(interviewDurations),
    atRiskApps,
    unscheduledFollowUps,
    stalledInterviews,
    roleOutcomes: rankWithOutcomes(apps, "role"),
    freshThisWeek,
    needsReview,
    pendingOffers,
    securedMissingStart,
    nextActions: [
      interviewsThisWeek.length > 0 && {
        id: "upcoming-interview",
        tone: "interview",
        label: interviewsThisWeek.length === 1 ? `Prepare for ${nextInterview.company}` : "Prepare for interviews",
        detail: interviewsThisWeek.length === 1
          ? `Your interview is ${relativeDay(nextInterview.interviewDate, today)}.`
          : `${interviewsThisWeek.length} interviews this week. Next: ${nextInterview.company}, ${relativeDay(nextInterview.interviewDate, today)}.`,
      },
      needsReview.length > 0 && {
        id: "review-email",
        tone: "followup",
        label: "Review email-added applications",
        detail: `${needsReview.length} application${needsReview.length !== 1 ? "s" : ""} from Gmail need${needsReview.length !== 1 ? "" : "s"} a role filled in.`,
      },
      pendingOffers.length > 0 && {
        id: "close-offers",
        tone: "success",
        label: "Record offer decisions",
        detail: `${pendingOffers.length} offer${pendingOffers.length !== 1 ? "s are" : " is"} waiting. Mark accepted ones as Job Secured, declined ones as Withdrawn.`,
      },
      securedMissingStart.length > 0 && {
        id: "secured-dates",
        tone: "success",
        label: "Add job start dates",
        detail: `${securedMissingStart.length} secured job${securedMissingStart.length !== 1 ? "s have" : " has"} no start date, so time worked can't be measured.`,
      },
      dueFollowUps.length > 0 && {
        tone: "warning",
        label: "Clear due follow-ups",
        detail: `${dueFollowUps.length} follow-up${dueFollowUps.length !== 1 ? "s need" : " needs"} a response today.`,
      },
      stalledInterviews.length > 0 && {
        tone: "interview",
        label: "Refresh interview items",
        detail: `${stalledInterviews.length} interview-stage role${stalledInterviews.length !== 1 ? "s have" : " has"} not been updated recently.`,
      },
      unscheduledFollowUps.length > 0 && {
        tone: "followup",
        label: "Schedule missing follow-ups",
        detail: `${unscheduledFollowUps.length} open application${unscheduledFollowUps.length !== 1 ? "s have" : " has"} no follow-up date.`,
      },
      atRiskApps.length > 0 && {
        tone: "risk",
        label: "Review ghost risk",
        detail: `${atRiskApps.length} application${atRiskApps.length !== 1 ? "s are" : " is"} close to ghosting.`,
      },
      freshThisWeek === 0 && {
        tone: "neutral",
        label: "Add fresh applications",
        detail: "No new applications have been logged in the last 7 days.",
      },
    ].filter(Boolean),
  };
}
