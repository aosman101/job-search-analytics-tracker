import { addDays } from "../../utils/dates";
import { normalizeApplications } from "../../utils/applicationLifecycle";

// Placeholders only. This page is public, so nothing here may name or hint at a
// company, role, or place the owner applies to. Dates are stored as days before
// today, so the demo always looks like a search in progress.
// [company, role, source, location, days ago, status, extras]
const ROWS = [
  ["Company A", "Role 1", "Referral", "Location 1", 24, "Interview", { interviewAfter: 9, stage: "2nd Interview", interviewIn: 2 }],
  ["Company B", "Role 3", "Company Website", "Location 1", 13, "Interview", { interviewAfter: 6, stage: "1st Interview", interviewIn: 5 }],
  ["Company C", "Role 1", "Referral", "Location 2", 38, "Offer", { interviewAfter: 7, offerAfter: 33, stage: "Final Interview" }],
  ["Company D", "Role 2", "Job board", "Location 1", 9, "Applied", { followUpIn: -2 }],
  ["Company E", "Role 1", "Job board", "Location 3", 7, "Applied", { followUpIn: 0 }],
  ["Company F", "Role 3", "Company Website", "Location 2", 16, "Applied", {}],
  ["Company G", "Role 1", "Job board", "Location 1", 18, "Applied", {}],
  ["Company H", "Role 2", "Recruiter", "Location 4", 5, "Applied", { followUpIn: 2 }],
  ["Company I", "Role 1", "Company Website", "Location 1", 3, "Applied", { followUpIn: 4 }],
  ["Company J", "Role 3", "Job board", "Location 2", 1, "Applied", { followUpIn: 6 }],
  ["Company K", "Role 1", "Referral", "Location 1", 0, "Applied", { followUpIn: 7 }],
  ["Company L", "Role 1", "Referral", "Location 1", 52, "Rejected", { interviewAfter: 10, rejectedAfter: 24, stage: "2nd Interview" }],
  ["Company M", "Role 2", "Job board", "Location 1", 47, "Rejected", { rejectedAfter: 6 }],
  ["Company N", "Role 2", "Recruiter", "Location 4", 45, "Rejected", { rejectedAfter: 12 }],
  ["Company O", "Role 1", "Job board", "Location 1", 41, "Rejected", { rejectedAfter: 4 }],
  ["Company P", "Role 3", "Company Website", "Location 2", 40, "Rejected", { interviewAfter: 8, rejectedAfter: 17, stage: "1st Interview" }],
  ["Company Q", "Role 1", "Job board", "Location 3", 33, "Rejected", { rejectedAfter: 9 }],
  ["Company R", "Role 2", "Job board", "Location 1", 27, "Rejected", { rejectedAfter: 5 }],
  ["Company S", "Role 1", "Recruiter", "Location 1", 20, "Rejected", { rejectedAfter: 11 }],
  ["Company T", "Role 2", "Job board", "Location 2", 55, "Ghosted", {}],
  ["Company U", "Role 1", "Job board", "Location 1", 48, "Ghosted", { chasedAfter: 8 }],
  ["Company V", "Role 2", "Recruiter", "Location 4", 44, "Ghosted", {}],
  ["Company W", "Role 1", "Job board", "Location 1", 36, "Ghosted", {}],
  ["Company X", "Role 3", "Job board", "Location 2", 31, "Ghosted", {}],
  ["Company Y", "Role 2", "Recruiter", "Location 1", 29, "Ghosted", {}],
  ["Company Z", "Role 2", "Job board", "Location 1", 34, "Withdrawn", {}],
];

export function buildDemoApps(today) {
  return normalizeApplications(ROWS.map(([company, role, source, location, ago, status, extra], index) => {
    const applied = addDays(today, -ago);
    const after = (days) => (days === undefined ? "" : addDays(applied, days));
    const fromNow = (days) => (days === undefined ? "" : addDays(today, days));
    const changed = after(extra.rejectedAfter ?? extra.offerAfter ?? extra.interviewAfter ?? (status === "Ghosted" ? 21 : 0));
    return {
      id: index + 1,
      company,
      role,
      source,
      location,
      dateApplied: applied,
      status,
      interviewStage: extra.stage || "",
      interviewStartedAt: after(extra.interviewAfter),
      interviewDate: fromNow(extra.interviewIn),
      offerAt: after(extra.offerAfter),
      rejectedAt: after(extra.rejectedAfter),
      followUpDate: fromNow(extra.followUpIn),
      followUpHistory: extra.chasedAfter ? [{ id: `demo-${index}`, date: after(extra.chasedAfter), method: "LinkedIn message", outcome: "Messaged" }] : [],
      statusUpdatedAt: changed,
      updatedAt: changed,
    };
  }), today);
}
