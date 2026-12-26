import { memo, useDeferredValue, useMemo } from "react";
import { Download } from "lucide-react";
import SectionCard from "../../components/SectionCard";
import StatusBadge, { StagePill } from "../../components/StatusBadge";
import { CLOSED_STATUSES, FOLLOWUP_STATUS, SECURED_STATUS, STATUS_CONFIG, hasKnownRole } from "../../constants";
import { filterApplications, needsAttention, sortApplications } from "../../utils/applicationFilters";
import { daysUntilGhost } from "../../utils/applicationMetrics";
import { formatDate, relativeDay } from "../../utils/dates";
import { downloadFile } from "../../utils/download";
import { employmentSummary } from "../../utils/employment";
import { toCSV } from "../../utils/exportCsv";

/** Memoised, with a stable `actions` object, so a change redraws only the cards it affects. */
const ApplicationCard = memo(function ApplicationCard({ app, today, actions }) {
  const isOverdue = app.followUpDate && app.followUpDate <= today && !CLOSED_STATUSES.includes(app.status);
  const dLeft = daysUntilGhost(app);
  const warningSoon = dLeft !== null && dLeft <= 5 && dLeft > 0;
  const open = () => actions.onOpen(app.id);
  // Keys pressed on the buttons inside the card belong to those buttons.
  const onKeyDown = (event) => {
    if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    open();
  };
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open details for ${app.company} — ${app.role}`}
      onClick={open}
      onKeyDown={onKeyDown}
      className="application-card"
      data-flag={isOverdue ? "overdue" : warningSoon ? "ghost-risk" : undefined}>
      <div className="application-card__top">
        <div className="application-card__main">
          <div className="application-card__titles">
            <span className="application-card__company">{app.company}</span>
            <StatusBadge status={app.status} interviewStage={app.interviewStage}/>
            <StagePill status={app.status} interviewStage={app.interviewStage}/>
            {app.interviewDate && app.interviewDate>=today && !["Rejected","Withdrawn","Ghosted",SECURED_STATUS].includes(app.status) && <span className="inline-flag inline-flag--interview"><span aria-hidden="true">🗓️ </span>Interview {relativeDay(app.interviewDate, today)}</span>}
            {isOverdue&&<span className="inline-flag inline-flag--overdue"><span aria-hidden="true">🔔 </span>FOLLOW-UP DUE</span>}
            {isOverdue && app.followUpStatus && (() => { const fs=FOLLOWUP_STATUS[app.followUpStatus]; return <span className="status-badge" data-status={fs.statusToken}><span aria-hidden="true">{fs.emoji}</span> {fs.label}</span>; })()}
            {warningSoon&&<span className="inline-flag inline-flag--risk"><span aria-hidden="true">⏳ </span>{dLeft}d to ghost</span>}
            {app.autoGhosted&&<span className="inline-flag inline-flag--muted">auto-ghosted</span>}
            {app.fromEmail&&<span className="inline-flag inline-flag--email" title="Added automatically from Gmail. Check the details."><span aria-hidden="true">📧 </span>from Gmail{!hasKnownRole(app)?" · add role":""}</span>}
            {!app.fromEmail&&app.emailUpdated&&<span className="inline-flag inline-flag--email" title="Status updated from an email"><span aria-hidden="true">📧 </span>email update</span>}
          </div>
          <p className="application-card__meta">{app.role}{app.location?` · ${app.location}`:""}{app.source?` · ${app.source}`:""} · Applied {formatDate(app.dateApplied)}{app.salary?` · ${app.salary}`:""}{app.hiringManager&&app.hiringManager!=="Not Available"?` · ${app.hiringManager}`:""}</p>
          {app.status===SECURED_STATUS&&<p className="application-card__meta"><span aria-hidden="true">🏆 </span>{employmentSummary(app, today)}</p>}
        </div>
        <div className="application-card__actions" onClick={e=>e.stopPropagation()}>
          <select className="status-select" aria-label={`Change status for ${app.company}`} value={app.status} onChange={e=>actions.onStatusChange(app.id,e.target.value)}>
            {Object.keys(STATUS_CONFIG).map(s=><option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" className="chip-button chip-button--accent" onClick={()=>actions.onEdit(app.id)}>Edit</button>
          <button type="button" className="chip-button chip-button--danger" aria-label={`Remove ${app.company}`} onClick={()=>actions.onRemove(app.id)}>Remove</button>
        </div>
      </div>
      {app.notes&&<p className="application-card__notes"><span aria-hidden="true">📝 </span>{app.notes}</p>}
    </div>
  );
});

const ApplicationList = memo(function ApplicationList({ apps, today, actions }) {
  return apps.map((app) => <ApplicationCard key={app.id} app={app} today={today} actions={actions} />);
});

export default function JobSearchView({ apps, today, filters, onFilter, onClear, filtersActive, searchInputRef, actions, onAdd, onNotify }) {
  // The box updates at once; the list catches up when the browser has time.
  const search = useDeferredValue(filters.search);
  const sorted = useMemo(() => sortApplications(apps, filters.sortBy), [apps, filters.sortBy]);
  const filtered = useMemo(
    () => filterApplications(sorted, { status: filters.status, source: filters.source, search, needsAttention: filters.onlyAttention }, today),
    [sorted, filters.status, filters.source, search, filters.onlyAttention, today],
  );
  const attentionCount = useMemo(() => apps.filter((app) => needsAttention(app, today)).length, [apps, today]);
  const sources = useMemo(() => [...new Set(apps.map((app) => app.source).filter(Boolean))].sort(), [apps]);
  const statuses = useMemo(
    () => [
      { label: "All", count: apps.length },
      ...Object.keys(STATUS_CONFIG).map((label) => ({ label, count: apps.filter((app) => app.status === label).length })),
    ],
    [apps],
  );

  // Exports exactly what the list is showing.
  const exportCsv = () => {
    // The BOM makes Excel read the file as UTF-8 instead of mangling accents.
    downloadFile(`job-applications-${today}.csv`, `\uFEFF${toCSV(filtered)}`, "text/csv;charset=utf-8");
    onNotify(`Exported ${filtered.length} application${filtered.length !== 1 ? "s" : ""} to CSV`);
  };

  return (
    <>
      <SectionCard
        title="Job Search Workspace"
        subtitle="Manage the active search list, keep statuses current, and add fresh leads."
        className="section-card--spaced"
      >
        <div className="status-filter-grid">
          {statuses.map(({ label, count }) => (
            <button
              key={label}
              type="button"
              className="status-filter"
              data-status={label === "All" ? undefined : label}
              aria-pressed={filters.status === label}
              aria-label={`Filter by ${label}: ${count} application${count !== 1 ? "s" : ""}`}
              onClick={() => onFilter({ status: label })}
            >
              <div className="status-filter__count">{count}</div>
              <div className="status-filter__label">{label}</div>
            </button>
          ))}
        </div>
      </SectionCard>

      <div className="search-toolbar">
        <input
          ref={searchInputRef}
          type="search"
          className="search-input"
          aria-label="Search applications by company, role, location, source, notes or hiring manager"
          placeholder="Search company, role, location, notes…  (press /)"
          value={filters.search}
          onChange={(event) => onFilter({ search: event.target.value })}
        />
        <select className="search-select" aria-label="Filter by source" value={filters.source} onChange={(event) => onFilter({ source: event.target.value })}>
          <option value="All">Source: All</option>
          {sources.map((source) => <option key={source} value={source}>{source}</option>)}
        </select>
        <select className="search-select" aria-label="Sort applications" value={filters.sortBy} onChange={(event) => onFilter({ sortBy: event.target.value })}>
          <option value="date">Sort: Date</option>
          <option value="company">Sort: Company</option>
          <option value="status">Sort: Status</option>
          <option value="updated">Sort: Last updated</option>
        </select>
      </div>

      <div className="filter-row">
        <button type="button" className="filter-toggle" aria-pressed={filters.onlyAttention} onClick={() => onFilter({ onlyAttention: !filters.onlyAttention })}>
          <span aria-hidden="true">⚡ </span>Needs attention {attentionCount > 0 && `· ${attentionCount}`}
        </button>
        <span className="filter-count">
          Showing <strong>{filtered.length}</strong> of {apps.length}
        </span>
        {filtersActive && (
          <button type="button" className="clear-filters" onClick={onClear}>
            Clear filters <span className="hint">(Esc)</span>
          </button>
        )}
        {filtered.length > 0 && (
          <button type="button" className="clear-filters filter-row__end" onClick={exportCsv} title="Download the applications shown below as a spreadsheet">
            <Download size={13} aria-hidden="true" /> Export CSV
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p className="empty-state__icon" aria-hidden="true">📭</p>
          <p className="empty-state__text">{apps.length === 0 ? "No applications yet — add your first one!" : "No results match your filter."}</p>
          {apps.length === 0 ? (
            <button type="button" className="modal-button modal-button--primary" onClick={onAdd}>Add your first application</button>
          ) : filtersActive && (
            <button type="button" className="modal-button modal-button--secondary" onClick={onClear}>Clear filters</button>
          )}
        </div>
      ) : <ApplicationList apps={filtered} today={today} actions={actions} />}
    </>
  );
}
