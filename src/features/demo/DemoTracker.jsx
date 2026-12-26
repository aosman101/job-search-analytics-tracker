import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useToday } from "../../useToday";
import { FOLLOWUP_STATUS, SECURED_STATUS, STATUS_CONFIG } from "../../constants";
import { filterApplications } from "../../utils/applicationFilters";
import { applyStatusTransition, normalizeApplications, recordFollowUp, rescheduleFollowUp } from "../../utils/applicationLifecycle";
import { buildTrackerMetrics } from "../../utils/applicationMetrics";
import { formatDate } from "../../utils/dates";
import { sideActions, topValues } from "../../utils/home";
import { buildTimeline } from "../../utils/timeline";
import HomeView from "../home/HomeView";
import PipelineView from "../pipeline/PipelineView";
import { buildDemoApps } from "./demoData";

const AnalyticsView = lazy(() => import("../analytics/AnalyticsView"));

const TABS = ["Home", "Applications", "Pipeline", "Analytics"];
const LIST_ROWS = 8;

const ABOUT = {
  Home: "Home turns the whole search into a short to-do list. It picks out what needs a reply today and puts the buttons to deal with it right there.",
  Applications: "Every application lives here. Search it, filter it by status, and open one to see its timeline from first contact to outcome.",
  Pipeline: "Pipeline is the work queue: follow-ups due, interviews coming up, and anything close to going quiet, in the order to tackle them.",
  Analytics: "Analytics shows what's working: how many applications get a reply, how long replies take, and which sources lead to interviews.",
};

const STEPS = [
  { id: "followup", label: "Log a follow-up", hint: "Press Messaged on anything in Do next.", tab: "Home" },
  { id: "interview", label: "Land an interview", hint: "Open an application and move it to Interview.", tab: "Applications" },
  { id: "analytics", label: "See the numbers move", hint: "Open Analytics and check the interview rate.", tab: "Analytics" },
];

/** A native dialog that opens on mount; Escape and the backdrop both close it. */
function DemoDialog({ label, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="visit-dialog" aria-label={label} onClose={onClose} onClick={(event) => { if (event.target === ref.current) ref.current.close(); }}>
      <div className="visit-dialog__body">{children(() => ref.current?.close())}</div>
    </dialog>
  );
}

/**
 * The real tracker screens running on placeholder applications. Everything lives in
 * this component's state: nothing is read from or written to storage, and the
 * Gmail sync is never mounted, so it can't touch the owner's data.
 */
export default function DemoTracker() {
  const today = useToday();
  const [apps, setApps] = useState(() => buildDemoApps(today));
  const [tab, setTab] = useState("Home");
  const [pipelineFilter, setPipelineFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [dismissed, setDismissed] = useState(() => new Set());
  const [openId, setOpenId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(() => new Set());
  const [notice, setNotice] = useState(null);
  const nextId = useRef(1000);

  const metrics = useMemo(() => buildTrackerMetrics(apps, { today }), [apps, today]);
  const listed = filterApplications(metrics.sorted, { search, status }, today);
  const openApp = apps.find((app) => app.id === openId) || null;

  const complete = (step) => setDone((current) => (current.has(step) ? current : new Set(current).add(step)));
  const goTo = (next) => {
    setTab(next);
    if (next !== "Pipeline") setPipelineFilter("all");
    if (next === "Analytics") complete("analytics");
  };
  // Every change can be undone, because this is for poking at.
  const change = (next, message) => {
    const before = apps;
    setApps(next);
    setNotice({ message, undo: () => { setApps(before); setNotice({ message: "Undone." }); } });
  };
  const update = (ids, edit, message) => change(apps.map((app) => (ids.includes(app.id) ? edit(app) : app)), message);

  const followUp = (id, outcome) => {
    const app = apps.find((item) => item.id === id);
    update([id], (item) => recordFollowUp(item, outcome, today, nextId.current++), `${app.company}: ${FOLLOWUP_STATUS[outcome].label.toLowerCase()}. ${["messaged", "email_instead"].includes(outcome) ? "Next reminder set for a week from now." : "Reminder cleared."}`);
    complete("followup");
  };
  const move = (id, nextStatus) => {
    const app = apps.find((item) => item.id === id);
    update([id], (item) => {
      const moved = applyStatusTransition(item, nextStatus, today);
      return nextStatus === SECURED_STATUS ? { ...moved, startDate: today } : moved;
    }, `${app.company} moved to ${nextStatus}.`);
    if (nextStatus === "Interview") complete("interview");
  };
  const add = (event, close) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const company = form.get("company").trim();
    const role = form.get("role").trim();
    if (!company || !role) return;
    const app = rescheduleFollowUp({ id: nextId.current++, company, role, status: "Applied", dateApplied: today, source: form.get("source"), location: "" }, 7, today);
    change([...normalizeApplications([app], today), ...apps], `${company} added, with a follow-up in a week.`);
    close();
  };
  const reset = () => {
    setApps(buildDemoApps(today));
    setDismissed(new Set());
    setDone(new Set());
    setSearch("");
    setStatus("All");
    setTab("Home");
    setNotice({ message: "Back to the starting data." });
  };
  const showApplications = (filters) => { setSearch(filters.search || ""); setStatus(filters.status || "All"); goTo("Applications"); };
  const isDismissed = (key) => dismissed.has(key);

  return (
    <div className="demo">
      <ol className="demo-steps" aria-label="Things to try">
        {STEPS.map((step) => (
          <li key={step.id}>
            <button type="button" className="demo-step" data-done={done.has(step.id) || undefined} onClick={() => goTo(step.tab)}>
              <span className="demo-step__mark" aria-hidden="true">{done.has(step.id) ? "✓" : ""}</span>
              <span>
                <span className="demo-step__label">{step.label}{done.has(step.id) && <span className="sr-only"> (done)</span>}</span>
                <span className="demo-step__hint">{step.hint}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="demo-frame">
        <div className="demo-bar">
          <div className="segmented segmented--wrap" role="group" aria-label="Demo screens">
            {TABS.map((name) => (
              <button key={name} type="button" className="segmented__option" aria-pressed={tab === name} onClick={() => goTo(name)}>{name}</button>
            ))}
          </div>
          <span className="demo-bar__note">Placeholder data, not my applications</span>
          <button type="button" className="soft-button" onClick={reset}>Start over</button>
        </div>

        <p className="demo-about">{ABOUT[tab]}</p>

        {tab === "Home" && (
          <HomeView
            apps={apps}
            metrics={metrics}
            isDismissed={isDismissed}
            otherActions={sideActions(metrics.nextActions)}
            roleFocus={topValues(apps, "role")}
            locationFocus={topValues(apps, "location")}
            onAction={(action) => (action.tone === "neutral" ? setAdding(true) : goTo("Pipeline"))}
            onOpen={setOpenId}
            onAdd={() => setAdding(true)}
            onFollowUp={followUp}
            onSchedule={(ids, days, message) => update(ids, (app) => rescheduleFollowUp(app, days, today), message)}
            onPrep={() => setNotice({ message: "Interview prep is part of the private tracker, so it isn't in this demo." })}
            onOpenPipeline={(filter) => { goTo("Pipeline"); setPipelineFilter(filter); }}
            onSearch={(term) => showApplications({ search: term })}
            onShowAll={() => showApplications({})}
          />
        )}

        {tab === "Applications" && (
          <section className="section-card">
            <div className="search-toolbar">
              <input type="search" className="search-input" aria-label="Search the demo applications" placeholder="Search company, role or location" value={search} onChange={(event) => setSearch(event.target.value)} />
              <select className="search-select" aria-label="Filter by status" value={status} onChange={(event) => setStatus(event.target.value)}>
                <option value="All">Status: All</option>
                {Object.keys(STATUS_CONFIG).map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            {listed.length === 0 ? (
              <p className="muted-note">Nothing matches. <button type="button" className="pipe-more" onClick={() => showApplications({})}>Clear the filters</button></p>
            ) : (
              <ul className="pipe-list pipe-list--wrap">
                {listed.slice(0, LIST_ROWS).map((app) => (
                  <li key={app.id} className="pipe-row">
                    <button type="button" className="pipe-row__ident" onClick={() => setOpenId(app.id)} title={`Open ${app.company}`}>
                      <span className="pipe-row__name">{app.company}</span>
                      <span className="pipe-row__detail">{app.role} · {formatDate(app.dateApplied)}</span>
                    </button>
                    <select className="status-select" aria-label={`Change status for ${app.company}`} value={app.status} onChange={(event) => move(app.id, event.target.value)}>
                      {Object.keys(STATUS_CONFIG).map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            )}
            {listed.length > LIST_ROWS && <p className="demo-count">Showing {LIST_ROWS} of {listed.length}. Search to narrow it down.</p>}
          </section>
        )}

        {tab === "Pipeline" && (
          <PipelineView
            key={pipelineFilter}
            apps={apps}
            metrics={metrics}
            today={today}
            initialFilter={pipelineFilter}
            isDismissed={isDismissed}
            onDismiss={(keys, company) => { setDismissed((current) => new Set([...current, ...keys])); setNotice({ message: `${company} reminder dismissed.` }); }}
            onRestore={(keys) => setDismissed((current) => new Set([...current].filter((key) => !keys.includes(key))))}
            onFollowUp={followUp}
            onSchedule={(ids, days, message) => update(ids, (app) => rescheduleFollowUp(app, days, today), message)}
            onOpen={setOpenId}
            onSecured={(id) => move(id, SECURED_STATUS)}
            onPrep={() => setNotice({ message: "Interview prep is part of the private tracker, so it isn't in this demo." })}
            onShowStatus={(name) => showApplications({ status: name })}
          />
        )}

        {tab === "Analytics" && (
          <Suspense fallback={<div className="suspense-fallback">Loading analytics…</div>}>
            <AnalyticsView apps={apps} />
          </Suspense>
        )}
      </div>

      <div className="demo-notice" role="status" aria-live="polite">
        {notice && (
          <p key={notice.message}>
            {notice.message}
            {notice.undo && <button type="button" onClick={notice.undo}>Undo</button>}
            <button type="button" aria-label="Close message" onClick={() => setNotice(null)}>Close</button>
          </p>
        )}
      </div>

      {openApp && (
        <DemoDialog label={`${openApp.company} details`} onClose={() => setOpenId(null)}>
          {(close) => (
            <>
              <h3 className="visit-dialog__title">{openApp.company}</h3>
              <p className="visit-dialog__text">{[openApp.role, openApp.location, openApp.source && `via ${openApp.source}`].filter(Boolean).join(", ")}</p>
              <label className="field">
                <span className="field__label">Status</span>
                <select className="field__control" value={openApp.status} onChange={(event) => move(openApp.id, event.target.value)}>
                  {Object.keys(STATUS_CONFIG).map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <ol className="timeline">
                {buildTimeline(openApp).map((event, index) => (
                  <li key={`${event.date}-${event.label}-${index}`} className="timeline__item">
                    <span className="timeline__date">{formatDate(event.date)}</span>
                    <span className="timeline__label">{event.label}</span>
                  </li>
                ))}
              </ol>
              <button type="button" className="modal-button modal-button--primary" onClick={close}>Close</button>
            </>
          )}
        </DemoDialog>
      )}

      {adding && (
        <DemoDialog label="Add an application" onClose={() => setAdding(false)}>
          {(close) => (
            <form onSubmit={(event) => add(event, close)}>
              <h3 className="visit-dialog__title">Add an application</h3>
              <p className="visit-dialog__text">Type anything. It stays on this page and disappears when you leave.</p>
              <label className="field"><span className="field__label">Company</span><input className="field__control" name="company" required maxLength={40} /></label>
              <label className="field"><span className="field__label">Role</span><input className="field__control" name="role" required maxLength={60} /></label>
              <label className="field">
                <span className="field__label">Source</span>
                <select className="field__control" name="source">
                  {["Job board", "Recruiter", "Referral", "Company Website"].map((name) => <option key={name}>{name}</option>)}
                </select>
              </label>
              <div className="visit-dialog__actions">
                <button type="button" className="modal-button modal-button--neutral" onClick={close}>Cancel</button>
                <button type="submit" className="modal-button modal-button--primary">Add application</button>
              </div>
            </form>
          )}
        </DemoDialog>
      )}
    </div>
  );
}
