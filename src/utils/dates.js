const DAY_MS = 24 * 60 * 60 * 1000;

export function todayISO(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(value) {
  if (!value || typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [, year, month, day] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function daysBetween(startISO, endISO = todayISO()) {
  const start = parseLocalDate(startISO);
  const end = parseLocalDate(endISO);
  if (!start || !end) return 0;
  // Round, not floor: a span crossing a clocks-forward change is 23h short.
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

export function daysSince(dateISO, now = new Date()) {
  return daysBetween(dateISO, todayISO(now));
}

export function addDays(dateISO, amount) {
  const date = parseLocalDate(dateISO);
  if (!date) return "";
  date.setDate(date.getDate() + amount);
  return todayISO(date);
}

/** The Monday of the week a date falls in, or "" if it isn't a date. */
export function mondayOf(dateISO) {
  const date = parseLocalDate(dateISO);
  if (!date) return "";
  return addDays(dateISO, -((date.getDay() + 6) % 7));
}

export function isWeekend(date = new Date()) {
  const day = date.getDay();
  return day === 0 || day === 6;
}

export function isWithinPastDays(dateISO, days, now = new Date()) {
  const elapsed = daysSince(dateISO, now);
  return elapsed >= 0 && elapsed <= days;
}

/** "2026-10-01" → "1 Oct 2026". Falls back to the raw value if it isn't a date. */
export function formatDate(dateISO) {
  const date = parseLocalDate(dateISO);
  if (!date) return dateISO || "";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** Where a date sits relative to today: "today", "tomorrow", "in 3 days", "2 days ago". */
export function relativeDay(dateISO, today = todayISO()) {
  if (!parseLocalDate(dateISO)) return "";
  const diff = daysBetween(today, dateISO);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}
