import { useMemo, useRef, useState } from "react";
import { STATUS_CONFIG } from "../../constants";
import { daysUntilGhost } from "../../utils/applicationMetrics";
import { daysBetween, formatDate, relativeDay } from "../../utils/dates";
import { buildFocusList, buildWeeks } from "../../utils/home";

const FOCUS_ROWS = 5;
const LIST_ROWS = 5;

function focusDetail({ app, kind }, today) {
  if (kind === "interview") return `Interview ${relativeDay(app.interviewDate, today)}`;
  if (kind === "due") {
    const late = daysBetween(app.followUpDate, today);
    return late === 0 ? "Follow-up due today" : `Follow-up ${late} day${late !== 1 ? "s" : ""} overdue`;
  }
  const left = daysUntilGhost(app);
  return `${left} day${left !== 1 ? "s" : ""} until ghosted`;
}

const ROW_TONE = { interview: "interview", due: "late", risk: "risk" };

/**
 * The landing tab: what needs doing, with the buttons to do it, then recent
 * activity. Everything on it opens, filters, or acts on real applications.
 */
export default function HomeView({ apps, metrics, isDismissed, otherActions, roleFocus, locationFocus, onAction, onOpen, onAdd, onFollowUp, onSchedule, onPrep, onOpenPipeline, onSearch, onShowAll }) {
  const { today } = metrics;
  const [weekStart, setWeekStart] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const weeksRef = useRef(null);
  const focus = buildFocusList(metrics, isDismissed);
  const weeks = useMemo(() => buildWeeks(metrics.sorted, today), [metrics.sorted, today]);
  const maxWeek = Math.max(1, ...weeks.map((week) => week.apps.length));
  const thisWeek = weeks[weeks.length - 1].apps.length;
  const selectedWeek = weeks.find((week) => week.start === weekStart) || null;
  const listed = selectedWeek ? selectedWeek.apps : metrics.sorted.filter((app) => app.dateApplied);
  const rows = selectedWeek && expanded ? listed : listed.slice(0, LIST_ROWS);

  const selectWeek = (start) => {
    setWeekStart((current) => (current === start ? null : start));
    setExpanded(false);
  };

  // The list it changes sits further down the page, so bring it into view.
  const showThisWeek = () => {
    setWeekStart(weeks[weeks.length - 1].start);
    setExpanded(false);
    weeksRef.current?.scrollIntoView({ block: "nearest" });
  };

  const stats = [
    { label: "Active search", value: metrics.activeApplications, note: "roles still in play", onClick: () => onOpenPipeline("all") },
    { label: "This week", value: thisWeek, note: "applications since Monday", tone: thisWeek === 0 ? "idle" : null, onClick: showThisWeek },
    { label: "Follow-ups due", value: metrics.dueFollowUps.length, note: "waiting on you", tone: metrics.dueFollowUps.length > 0 ? "attention" : "idle", onClick: () => onOpenPipeline("due") },
    { label: "Interviews", value: metrics.interviewQueue.length, note: "interviews and offers", tone: metrics.interviewQueue.length > 0 ? "active" : "idle", onClick: () => onOpenPipeline("interviews") },
  ];

  return (
    <>
      <div className="stat-grid">
        {stats.map((card) => (
          <button key={card.label} type="button" className={`stat-card stat-card--button${card.tone ? ` stat-card--${card.tone}` : ""}`} onClick={card.onClick}>
            <span className="stat-card__label">{card.label}</span>
            <span className="stat-card__value">{card.value}</span>
            <span className="stat-card__note">{card.note}</span>
          </button>
        ))}
      </div>

      <section className="section-card section-card--spaced">
        <div className="section-card__header">
          <div>
            <h3 className="section-card__title">Do next</h3>
            <p className="section-card__subtitle">Interviews this week, overdue follow-ups, then anything about to go quiet.</p>
          </div>
          <button type="button" className="soft-button" onClick={onAdd}>Add application</button>
        </div>
        {focus.length === 0 ? (
          <p className="muted-note">{apps.length === 0 ? "Add your first application to get started." : "You're all caught up. Nothing is due or at risk right now."}</p>
        ) : (
          <ul className="pipe-list pipe-list--wrap">
            {focus.slice(0, FOCUS_ROWS).map((item) => {
              const { app, kind } = item;
              return (
                <li key={app.id} className="pipe-row" data-tone={ROW_TONE[kind]}>
                  <button type="button" className="pipe-row__ident" onClick={() => onOpen(app.id)} title={`Open ${app.company}`}>
                    <span className="pipe-row__name">{app.company}</span>
                    <span className="pipe-row__detail">{app.role} · <span className="pipe-row__when">{focusDetail(item, today)}</span></span>
                  </button>
                  <div className="pipe-row__actions">
                    {kind === "interview" ? (
                      <button type="button" className="chip-button chip-button--violet" aria-label={`Prepare for ${app.company}`} onClick={onPrep}>Prep</button>
                    ) : (
                      <>
                        <button type="button" className="chip-button chip-button--success" aria-label={`Log a message to ${app.company}`} onClick={() => onFollowUp(app.id, "messaged")}><span aria-hidden="true">✅</span> Messaged</button>
                        <button type="button" className="chip-button chip-button--accent" aria-label={`Log an email to ${app.company}`} onClick={() => onFollowUp(app.id, "email_instead")}><span aria-hidden="true">📧</span> Emailed</button>
                      </>
                    )}
                    {kind === "due" && (
                      <button type="button" className="chip-button" aria-label={`Snooze ${app.company} for 3 days`} onClick={() => onSchedule([app.id], 3, `${app.company} follow-up snoozed for 3 days`)}>Snooze 3d</button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {focus.length > FOCUS_ROWS && (
          <button type="button" className="pipe-more" onClick={() => onOpenPipeline("all")}>See all {focus.length} in Pipeline</button>
        )}
        {otherActions.length > 0 && (
          <div className="dash-grid dash-grid--tight dash-grid--flush home-actions">
            {otherActions.map((action) => (
              <button key={action.label} type="button" className="action-tile" data-tone={action.tone} onClick={() => onAction(action)}>
                <div className="action-tile__label">{action.label}</div>
                <div className="action-tile__detail">{action.detail}</div>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="dash-grid dash-grid--wide dash-grid--flush">
        <section className="section-card" ref={weeksRef}>
          <div className="section-card__header">
            <div>
              <h3 className="section-card__title">Applications by week</h3>
              <p className="section-card__subtitle">Pick a week to see what you sent. Pick it again for the latest.</p>
            </div>
            <button type="button" className="soft-button" onClick={onShowAll}>Open Job Search</button>
          </div>
          <div className="week-bars" role="group" aria-label="Applications sent per week">
            {weeks.map((week) => (
              <button
                key={week.start}
                type="button"
                className="week-bar"
                aria-pressed={weekStart === week.start}
                aria-label={`Week of ${week.label}: ${week.apps.length} application${week.apps.length !== 1 ? "s" : ""}`}
                onClick={() => selectWeek(week.start)}
              >
                <span className="week-bar__plot">
                  <span className="week-bar__count">{week.apps.length}</span>
                  <span className="week-bar__fill" style={{ height: `${(week.apps.length / maxWeek) * 72}px` }} />
                </span>
                <span className="week-bar__label">{week.label}</span>
              </button>
            ))}
          </div>
          <h4 className="field-group__label" aria-live="polite">{selectedWeek ? `Week of ${selectedWeek.label}: ${listed.length} sent` : "Latest applications"}</h4>
          {rows.length === 0 ? (
            <p className="muted-note">{selectedWeek ? "Nothing sent that week." : "No applications yet."}</p>
          ) : (
            <ul className="pipe-list pipe-list--wrap">
              {rows.map((app) => (
                <li key={app.id} className="pipe-row">
                  <button type="button" className="pipe-row__ident" onClick={() => onOpen(app.id)} title={`Open ${app.company}`}>
                    <span className="pipe-row__name">{app.company}</span>
                    <span className="pipe-row__detail">{app.role} · {formatDate(app.dateApplied)}</span>
                  </button>
                  <span className="status-badge" data-status={app.status}><span aria-hidden="true">{STATUS_CONFIG[app.status]?.emoji}</span> {app.status.toUpperCase()}</span>
                </li>
              ))}
            </ul>
          )}
          {selectedWeek && listed.length > LIST_ROWS && (
            <button type="button" className="pipe-more" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "Show fewer" : `Show all ${listed.length}`}</button>
          )}
        </section>

        <section className="section-card">
          <div className="section-card__header">
            <div>
              <h3 className="section-card__title">Search focus</h3>
              <p className="section-card__subtitle">What you apply for most. Pick one to see those applications.</p>
            </div>
          </div>
          <div className="stack stack--wide">
            {[
              { label: "Top roles", items: roleFocus, empty: "No role pattern yet." },
              { label: "Top locations", items: locationFocus, empty: "No location pattern yet.", className: " focus-chip--neutral" },
            ].map((group) => (
              <div key={group.label}>
                <div className="field-group__label">{group.label}</div>
                <div className="chip-row">
                  {group.items.length === 0 ? <span className="muted-note">{group.empty}</span> : group.items.map(([value, count]) => (
                    <button key={value} type="button" className={`focus-chip focus-chip--button${group.className || ""}`} onClick={() => onSearch(value)}>
                      {value} <span className="focus-chip__count">{count}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
