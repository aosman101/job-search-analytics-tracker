import { addDays } from "../../utils/dates";
import { normalizeApplications } from "../../utils/applicationLifecycle";

// Every company here is made up. Dates are stored as days before today, so the
// demo always looks like a search in progress.
// [company, role, source, location, days ago, status, extras]
const ROWS = [
  ["Harbour & Finch", "Data Engineer", "Referral", "London", 24, "Interview", { interviewAfter: 9, stage: "2nd Interview", interviewIn: 2 }],
  ["Pebble Transit", "Analytics Engineer", "Company Website", "London", 13, "Interview", { interviewAfter: 6, stage: "1st Interview", interviewIn: 5 }],
  ["Marlow Grid", "Data Engineer", "Referral", "Remote", 38, "Offer", { interviewAfter: 7, offerAfter: 33, stage: "Final Interview" }],
  ["Quillstone", "Data Analyst", "LinkedIn", "London", 9, "Applied", { followUpIn: -2 }],
  ["Otter & Vale", "Data Engineer", "LinkedIn", "Manchester", 7, "Applied", { followUpIn: 0 }],
  ["Brightmoor Health", "Analytics Engineer", "Company Website", "Remote", 16, "Applied", {}],
  ["Saltmarsh Labs", "Data Engineer", "LinkedIn", "London", 18, "Applied", {}],
  ["Fernway", "Data Analyst", "Indeed", "Leeds", 5, "Applied", { followUpIn: 2 }],
  ["Copperlight", "Data Engineer", "Company Website", "London", 3, "Applied", { followUpIn: 4 }],
  ["Tidewell", "Analytics Engineer", "LinkedIn", "Remote", 1, "Applied", { followUpIn: 6 }],
  ["Juniper Row", "Data Engineer", "Referral", "London", 0, "Applied", { followUpIn: 7 }],
  ["Northlark", "Data Engineer", "Referral", "London", 52, "Rejected", { interviewAfter: 10, rejectedAfter: 24, stage: "2nd Interview" }],
  ["Ashgrove Retail", "Data Analyst", "LinkedIn", "London", 47, "Rejected", { rejectedAfter: 6 }],
  ["Cinder & Co", "Data Analyst", "Indeed", "Leeds", 45, "Rejected", { rejectedAfter: 12 }],
  ["Bluepost", "Data Engineer", "LinkedIn", "London", 41, "Rejected", { rejectedAfter: 4 }],
  ["Larkfield Energy", "Analytics Engineer", "Company Website", "Remote", 40, "Rejected", { interviewAfter: 8, rejectedAfter: 17, stage: "1st Interview" }],
  ["Maple Circuit", "Data Engineer", "LinkedIn", "Manchester", 33, "Rejected", { rejectedAfter: 9 }],
  ["Stonebridge Media", "Data Analyst", "LinkedIn", "London", 27, "Rejected", { rejectedAfter: 5 }],
  ["Willow Freight", "Data Engineer", "Indeed", "London", 20, "Rejected", { rejectedAfter: 11 }],
  ["Redfern Games", "Data Analyst", "LinkedIn", "Remote", 55, "Ghosted", {}],
  ["Hollow Pine", "Data Engineer", "LinkedIn", "London", 48, "Ghosted", { chasedAfter: 8 }],
  ["Kestrel Foods", "Data Analyst", "Indeed", "Leeds", 44, "Ghosted", {}],
  ["Ember Street", "Data Engineer", "LinkedIn", "London", 36, "Ghosted", {}],
  ["Lanternhouse", "Analytics Engineer", "LinkedIn", "Remote", 31, "Ghosted", {}],
  ["Oakhurst Mutual", "Data Analyst", "Indeed", "London", 29, "Ghosted", {}],
  ["Violet Harbour", "Data Analyst", "LinkedIn", "London", 34, "Withdrawn", {}],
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
