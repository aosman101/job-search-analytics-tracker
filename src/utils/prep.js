import { todayISO } from "./dates";

const CLOSED = ["Rejected", "Withdrawn", "Ghosted", "Job Secured"];

// Checked in order, so the more specific titles come first.
const ROLE_PATTERNS = [
  ["AE", /analytic\w*\s*engineer|dbt/i],
  ["DE", /data\s*engineer|etl|pipeline|platform\s*engineer|infra.*data|big\s*data|backend.*data/i],
  ["DA", /(data|business|bi)\s*analyst|reporting|business\s*intelligence|insights/i],
];

export function detectRoleType(title) {
  return ROLE_PATTERNS.find(([, pattern]) => pattern.test(title || ""))?.[0] ?? null;
}

/** Applications with an interview in play: dated upcoming ones first, soonest at the top. */
export function activeInterviews(apps, today = todayISO()) {
  const key = (app) => (app.interviewDate && app.interviewDate >= today ? app.interviewDate : "9999");
  return apps
    .filter((app) => !CLOSED.includes(app.status) && (app.status === "Interview" || app.interviewStage))
    .sort((a, b) => key(a).localeCompare(key(b)));
}

const RATING_ORDER = { weak: 0, ready: 2 };

/**
 * Questions to rehearse, limited to a stage and a role type when given. Answers
 * marked weak come first and ones already known come last.
 */
export function buildDeck(questions, { stage = null, roleType = null, ratings = {} } = {}) {
  const order = (question) => RATING_ORDER[ratings[question.id]] ?? 1;
  return questions
    .filter((question) => !stage || stage.questions.includes(question.id))
    .filter((question) => !roleType || question.roles.includes(roleType))
    .sort((a, b) => order(a) - order(b));
}
