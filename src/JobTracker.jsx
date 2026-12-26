import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Mail, X } from "lucide-react";
import ErrorBoundary from "./components/ErrorBoundary";
import Modal from "./components/Modal";
import SectionCard from "./components/SectionCard";
import { FOLLOWUP_STATUS, GHOST_DAYS, SECURED_STATUS, UNKNOWN_ROLE } from "./constants";
import HomeView from "./features/home/HomeView";
import PipelineView from "./features/pipeline/PipelineView";
import JobSearchView from "./features/search/JobSearchView";
import ApplicationDetail from "./features/tracker/ApplicationDetail";
import ApplicationForm from "./features/tracker/ApplicationForm";
import SecuredDialog from "./features/tracker/SecuredDialog";
import TrackerHeader from "./features/tracker/TrackerHeader";
import { TABS, panelDomId, tabDomId } from "./features/tracker/tabs";
import { useApplicationStore } from "./features/tracker/useApplicationStore";
import { undoEmailChanges } from "./gmail/undoEmailChanges";
import { summarizeChanges, useGmailSync } from "./gmail/useGmailSync";
import { decodeStoredApps, exportPayload } from "./storage";
import { useDismissals } from "./useDismissals";
import { useToday } from "./useToday";
import { applyStatusTransition, autoGhost, normalizeApplications, recordFollowUp, rescheduleFollowUp } from "./utils/applicationLifecycle";
import { buildTrackerMetrics } from "./utils/applicationMetrics";
import { formatDate, isWeekend, parseLocalDate, todayISO } from "./utils/dates";
import { dismissKey, dueBannerKey } from "./utils/dismissals";
import { downloadFile } from "./utils/download";
import { employmentState, formatTenure, tenureDays } from "./utils/employment";
import { sideActions, topValues } from "./utils/home";
import { ensureIds, makeId } from "./utils/ids";

const InterviewPrep = lazy(() => import("./InterviewPrep"));
const AnalyticsView = lazy(() => import("./features/analytics/AnalyticsView"));
const GmailPanel = lazy(() => import("./gmail/GmailPanel"));

const NO_FILTERS = { status: "All", source: "All", onlyAttention: false, search: "" };
const plural = (count, word) => `${count} ${word}${count !== 1 ? "s" : ""}`;

export default function JobTracker({ initialApps = [], onLogout = null }) {
  const today = useToday();
  const [activeTab, setActiveTab] = useState("Home");
  // Which Pipeline queue a Home card asked for; cleared on leaving the tab.
  const [pipelineFilter, setPipelineFilter] = useState("all");
  useEffect(() => { if (activeTab !== "Pipeline") setPipelineFilter("all"); }, [activeTab]);
  const [filters, setFilters] = useState({ ...NO_FILTERS, sortBy: "date" });
  const [toast, setToast] = useState(null);
  // { id: null } adds an application; { id } edits one.
  const [formTarget, setFormTarget] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [securedId, setSecuredId] = useState(null);
  const [importPrompt, setImportPrompt] = useState(null);
  const [gmailOpen, setGmailOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const searchInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  // `action` renders an inline button in the toast (used for undoing a change).
  const showToast = useCallback((msg, type = "success", action = null) => {
    clearTimeout(toastTimerRef.current);
    setToast({ msg, type, action });
    toastTimerRef.current = setTimeout(() => setToast(null), action ? 8000 : 4000);
  }, []);
  const showError = useCallback((msg) => showToast(msg, "error"), [showToast]);
  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  const {
    apps, phase, slow, health, setHealth, newlyGhosted, clearNewlyGhosted, getApps, commitApps, startWithoutSaved,
  } = useApplicationStore({ initialApps, today, onError: showError });

  const handleGmailResult = useCallback(({ changes, before, after, scanned, error, interactive }) => {
    if (error) {
      showError(error);
      return;
    }
    if (changes.length === 0) {
      if (interactive) showToast(`Gmail checked (${plural(scanned, "email")}): no new updates.`);
      return;
    }
    const undo = () => {
      commitApps((current) => undoEmailChanges(current, before, after));
      showToast("Gmail changes undone.");
    };
    showToast(`Gmail: ${summarizeChanges(changes)}.`, "success", { label: "Undo", run: undo });
  }, [commitApps, showError, showToast]);
  const gmail = useGmailSync({ getApps, commitApps, onResult: handleGmailResult, enabled: phase === "ready" });

  const appById = (id) => apps.find((app) => app.id === id) || null;

  const openNewApplication = useCallback(() => setFormTarget({ id: null }), []);

  const handleSave = (form) => {
    const editId = formTarget.id;
    const now = todayISO();
    if (editId === null) {
      const added = { ...form, id: makeId(), autoGhosted: false, createdAt: form.dateApplied || now, updatedAt: now, statusUpdatedAt: now };
      commitApps((current) => [...normalizeApplications([added], now), ...current]);
    } else {
      commitApps((current) => current.map((app) => {
        if (app.id !== editId) return app;
        const [merged] = normalizeApplications([{ ...app, ...form, id: app.id, autoGhosted: false, updatedAt: now }], now);
        return app.status !== form.status ? applyStatusTransition({ ...merged, status: app.status }, form.status, now) : merged;
      }));
    }
    setFormTarget(null);
    showToast(editId === null ? "Application added!" : "Application updated!");
  };

  const handleDelete = (id) => {
    const index = getApps().findIndex((app) => app.id === id);
    const removed = getApps()[index];
    setDeleteId(null);
    if (!removed) return;
    commitApps((current) => current.filter((app) => app.id !== id));

    // Restore at its original position so the list order survives an undo.
    const undo = () => {
      commitApps((current) => [...current.slice(0, index), removed, ...current.slice(index)]);
      showToast(`Restored ${removed.company}`);
    };
    showToast(`Removed ${removed.company || "application"}.`, "success", { label: "Undo", run: undo });
  };

  const handleSecured = ({ startDate, endDate }) => {
    const now = todayISO();
    const existing = appById(securedId);
    const wasSecured = existing?.status === SECURED_STATUS;
    commitApps((current) => current.map((app) => {
      if (app.id !== securedId) return app;
      const moved = app.status === SECURED_STATUS ? { ...app, updatedAt: now } : applyStatusTransition(app, SECURED_STATUS, now);
      return { ...moved, startDate, endDate };
    }));
    const company = existing?.company || "this job";
    setSecuredId(null);
    showToast(wasSecured ? `Employment dates updated for ${company}` : `Congratulations on ${company}! Job secured.`);
  };

  const handleStatusChange = useCallback((id, status) => {
    // Securing a job needs dates for tenure analytics, so ask for them first.
    if (status === SECURED_STATUS) {
      setSecuredId(id);
      return;
    }
    const previous = getApps().find((app) => app.id === id);
    if (!previous || previous.status === status) return;
    commitApps((current) => current.map((app) => (app.id === id ? applyStatusTransition(app, status, todayISO()) : app)));
    // Undo restores just this application, so edits made elsewhere meanwhile survive.
    const undo = () => {
      commitApps((current) => current.map((app) => (app.id === id ? previous : app)));
      showToast(`${previous.company} is back to ${previous.status}.`);
    };
    showToast(`${previous.company} moved to ${status}`, "success", { label: "Undo", run: undo });
  }, [commitApps, getApps, showToast]);

  // Sets the next follow-up reminder a number of days from today, for one or
  // many applications (snoozing a due one, or scheduling ones that have none).
  const setFollowUpIn = (ids, days, message) => {
    const targets = new Set(ids);
    commitApps((current) => current.map((app) => (targets.has(app.id) ? rescheduleFollowUp(app, days, todayISO()) : app)));
    showToast(message);
  };
  const handleFollowUpStatus = (id, outcome) => {
    const entryId = makeId();
    commitApps((current) => current.map((app) => (app.id === id ? recordFollowUp(app, outcome, todayISO(), entryId) : app)));
    showToast(`${FOLLOWUP_STATUS[outcome]?.label} recorded!`);
  };

  // Stable, so the memoised cards don't redraw when the tracker does.
  const cardActions = useMemo(
    () => ({ onOpen: setDetailId, onEdit: (id) => setFormTarget({ id }), onRemove: setDeleteId, onStatusChange: handleStatusChange }),
    [handleStatusChange],
  );

  const handleExport = () => {
    downloadFile(`job-tracker-backup-${todayISO()}.json`, JSON.stringify(exportPayload(apps), null, 2), "application/json");
    showToast(`Exported ${plural(apps.length, "application")}`);
  };

  const noteRecoveredImport = () => {
    setHealth((current) => ({ ...current, level: "warn", message: "Imported a partially recovered backup." }));
    showError("Backup was partially recovered during import.");
  };

  const importFile = async (file) => {
    let text;
    try {
      text = await file.text();
    } catch {
      showError("Failed to read file.");
      return;
    }
    const imported = decodeStoredApps(text);
    if (!imported) {
      showError("Invalid file — could not parse applications.");
      return;
    }
    const incoming = autoGhost(normalizeApplications(ensureIds(imported.apps)));
    // Merge: keep existing applications, add imported ones that aren't here yet.
    const existingIds = new Set(getApps().map((app) => app.id));
    const added = incoming.filter((app) => !existingIds.has(app.id));
    if (added.length === 0) {
      // Every id already exists, so this is a restore rather than a merge.
      setImportPrompt({ apps: incoming, recovered: imported.recovered });
      return;
    }
    commitApps((current) => [...added, ...current]);
    showToast(`Imported ${plural(added.length, "new application")} (${existingIds.size} existing kept)`);
    if (imported.recovered) noteRecoveredImport();
  };

  const handleImport = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = () => { if (input.files?.[0]) importFile(input.files[0]); };
    input.click();
  };

  // Applies a full-backup restore once the user confirms it in-app.
  const confirmImportRestore = () => {
    const { apps: restored, recovered } = importPrompt;
    const replaced = getApps();
    commitApps(restored);
    setImportPrompt(null);
    showToast(`Restored ${plural(restored.length, "application")} from backup`, "success", {
      label: "Undo",
      run: () => { commitApps(replaced); showToast("Restore undone."); },
    });
    if (recovered) noteRecoveredImport();
  };

  const metrics = useMemo(() => buildTrackerMetrics(apps, { today }), [apps, today]);
  const { dueFollowUps, todayCount, activeApplications, interviewQueue } = metrics;
  const { isDismissed, dismiss, restore } = useDismissals(today);
  // The banner only counts follow-ups still waiting in the Pipeline queue.
  const bannerDue = dueFollowUps.filter((app) => !isDismissed(dismissKey("due", app)));
  const bannerKey = dueBannerKey(bannerDue, today);
  const dismissPipelineItems = (keys, company) => {
    dismiss(keys);
    showToast(`Dismissed ${company} reminder`, "success", {
      label: "Undo",
      run: () => { restore(keys); showToast(`${company} reminder is back`); },
    });
  };
  const restorePipelineItems = (keys) => {
    restore(keys);
    showToast(`Restored ${plural(keys.length, "dismissed reminder")}`);
  };

  const filtersActive = filters.status !== "All" || filters.source !== "All" || filters.onlyAttention || filters.search.trim() !== "";
  const updateFilters = useCallback((patch) => setFilters((current) => ({ ...current, ...patch })), []);
  const clearFilters = useCallback(() => updateFilters(NO_FILTERS), [updateFilters]);
  const showApplications = (wanted) => {
    updateFilters({ ...NO_FILTERS, ...wanted });
    setActiveTab("Job Search");
  };

  const anyModalOpen = formTarget !== null || detailId !== null || deleteId !== null || securedId !== null || importPrompt !== null || gmailOpen || shortcutsOpen;

  // Global shortcuts. Suppressed while typing or while a dialog owns the keyboard.
  useEffect(() => {
    if (phase !== "ready") return undefined;
    const onKeyDown = (event) => {
      const target = event.target;
      const typing = target instanceof HTMLElement
        && (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable);

      if (event.key === "Escape" && !anyModalOpen && filtersActive) {
        clearFilters();
        return;
      }
      if (typing || anyModalOpen || event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (key === "/") {
        setActiveTab("Job Search");
        // Wait for the Job Search panel to mount before reaching for its input.
        requestAnimationFrame(() => searchInputRef.current?.focus());
      } else if (key === "n") openNewApplication();
      else if (key === "g") setGmailOpen(true);
      else if (key === "?") setShortcutsOpen(true);
      else if (key >= "1" && key <= String(TABS.length)) setActiveTab(TABS[Number(key) - 1].id);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, anyModalOpen, filtersActive, clearFilters, openNewApplication]);

  const activeTabMeta = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const isWeekendToday = isWeekend(parseLocalDate(today));
  const roleFocus = useMemo(() => topValues(apps, "role"), [apps]);
  const locationFocus = useMemo(() => topValues(apps, "location"), [apps]);
  const handleNextAction = (action) => {
    if (action.id === "secured-dates") showApplications({ status: SECURED_STATUS });
    else if (action.id === "review-email") showApplications({ search: UNKNOWN_ROLE });
    else if (action.id === "close-offers" || action.tone === "followup") setActiveTab("Pipeline");
    else if (action.tone === "interview") setActiveTab("Interview Prep");
    else openNewApplication();
  };
  const currentJob = apps.find(a => a.status === SECURED_STATUS && employmentState(a, today) === "current");
  const homeInsight = currentJob
    ? `You're working at ${currentJob.company} (${formatTenure(tenureDays(currentJob, today))} so far). ${activeApplications > 0 ? `${activeApplications} other application${activeApplications !== 1 ? "s are" : " is"} still open.` : "Nice work closing out the search."}`
    : dueFollowUps.length > 0
    ? `You have ${dueFollowUps.length} follow-up${dueFollowUps.length !== 1 ? "s" : ""} due. The fastest win is to clear those first.`
    : interviewQueue.length > 0
      ? `You have ${interviewQueue.length} active interview or late-stage application${interviewQueue.length !== 1 ? "s" : ""} in play.`
      : `You have ${activeApplications} active application${activeApplications !== 1 ? "s" : ""} in motion. Keep the pipeline current at a pace that works for you.`;
  // "active" only when there is genuine activity to reflect; the weekend and
  // idle states both stay neutral so the banner never nags.
  const todayBannerTone = !isWeekendToday && todayCount > 0 ? "active" : "neutral";
  const todayBannerMessage = isWeekendToday
    ? (todayCount > 0
      ? `Weekend check-in: ${todayCount} application${todayCount !== 1 ? "s" : ""} logged today.`
      : "Weekend check-in. No pressure to log applications today.")
    : (todayCount > 0
      ? `You've logged ${todayCount} application${todayCount !== 1 ? "s" : ""} today.`
      : "No applications logged today yet. Use the tracker when you're ready.");
  const todayBannerHelper = dueFollowUps.length > 0
    ? `${dueFollowUps.length} follow-up${dueFollowUps.length !== 1 ? "s still need" : " still needs"} attention.`
    : "A quick update here keeps your pipeline accurate.";

  const detailApp = detailId !== null ? appById(detailId) : null;
  const deleteApp = deleteId !== null ? appById(deleteId) : null;
  const securedApp = securedId !== null ? appById(securedId) : null;
  const editApp = formTarget?.id != null ? appById(formTarget.id) : null;
  const formOpen = formTarget !== null && (formTarget.id === null || editApp !== null);

  if (phase === "loading") {
    return (
      <div className="loading-shell">
        <p role="status">{slow ? "Still opening your saved applications. If this doesn't finish, close other tabs of this site and reload." : "Loading your tracker…"}</p>
      </div>
    );
  }
  if (phase === "failed") {
    return (
      <div className="loading-shell">
        <div className="empty-state" role="alert">
          <p className="empty-state__text"><strong>Your saved applications couldn't be read.</strong></p>
          <p className="empty-state__text">Nothing has been changed. Reload to try again. Only start without them if this browser has never held your tracker, because new entries could replace what is saved.</p>
          <div className="empty-state__actions">
            <button type="button" className="modal-button modal-button--primary" onClick={() => window.location.reload()}>Reload the page</button>
            <button type="button" className="modal-button modal-button--secondary" onClick={startWithoutSaved}>Start without them</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tracker-shell">
      <TrackerHeader
        total={apps.length}
        todayCount={todayCount}
        dueCount={dueFollowUps.length}
        health={health}
        gmail={gmail}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={onLogout}
        onExport={handleExport}
        onImport={handleImport}
        onGmail={() => setGmailOpen(true)}
        onShortcuts={() => setShortcutsOpen(true)}
        onAdd={openNewApplication}
      />

      <div role="tabpanel" id={panelDomId(activeTab)} aria-labelledby={tabDomId(activeTab)} tabIndex={0} className="tracker-main">
        {/* Keyed by tab, so a crash in one screen clears when you switch away. */}
        <ErrorBoundary key={activeTab} offerBackup>
          {/* Interview Prep opens straight onto the practice card, so its heading is for screen readers only. */}
          {activeTab === "Interview Prep" && <h2 className="sr-only">Interview Prep</h2>}
          {activeTab !== "Interview Prep" && (
            <div className="dash-grid dash-grid--split">
              <SectionCard title={activeTabMeta.id} subtitle={activeTabMeta.description} level={2}>
                <p className="section-lede">{homeInsight}</p>
              </SectionCard>
              <SectionCard
                title="Today"
                level={2}
                subtitle="Quick pulse on the search"
                actions={
                  <button
                    type="button"
                    className="soft-button soft-button--icon"
                    disabled={gmail.syncing}
                    onClick={() => ((gmail.settings.connected && gmail.settings.clientId) || gmail.bridgeReady ? gmail.sync({ interactive: true }) : setGmailOpen(true))}
                    title={gmail.settings.connected ? "Check Gmail for new confirmations and rejections" : "Connect Gmail to log applications automatically"}
                  >
                    <Mail size={14} aria-hidden="true" />
                    {gmail.syncing ? "Syncing…" : gmail.settings.connected || gmail.bridgeReady ? "Sync Gmail" : "Connect Gmail"}
                  </button>
                }
              >
                <div className="pulse-grid">
                  {[
                    { label: "Applied", value: todayCount, token: "var(--status-applied)" },
                    { label: "Due", value: dueFollowUps.length, token: "var(--status-followup)" },
                    { label: "Interviews", value: interviewQueue.length, token: "var(--status-interview)" },
                  ].map((item) => (
                    <div key={item.label} className="pulse-item" style={{ "--pulse-ink": item.token }}>
                      <div className="pulse-item__value">{item.value}</div>
                      <div className="pulse-item__label">{item.label}</div>
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          )}

          {newlyGhosted.length > 0 && (
            <div className="banner">
              <div>
                <p className="banner__title">
                  <span aria-hidden="true">👻 </span>
                  {newlyGhosted.length} application{newlyGhosted.length !== 1 ? "s have" : " has"} been auto-marked as Ghosted (no response after {GHOST_DAYS} days):
                </p>
                {newlyGhosted.map((a, i) => (
                  <p key={a.id || i} className="banner__line">→ <strong>{a.company}</strong> — {a.role} (applied {formatDate(a.dateApplied)})</p>
                ))}
                <button type="button" className="banner__dismiss" onClick={() => clearNewlyGhosted()}>Dismiss</button>
              </div>
            </div>
          )}

          {/* Home and Pipeline list the due follow-ups themselves; Interview Prep stays clear for practice. */}
          {bannerDue.length > 0 && !["Home", "Pipeline", "Interview Prep"].includes(activeTab) && !isDismissed(bannerKey) && (
            <div className="banner" data-tone="warning">
              <p className="banner__title">
                <span aria-hidden="true">🔔 </span>
                {bannerDue.length} follow-up{bannerDue.length !== 1 ? "s are" : " is"} due.
              </p>
              <div className="banner__actions">
                <button type="button" className="banner__count" onClick={() => setActiveTab("Pipeline")}>
                  Open Pipeline
                </button>
                <button
                  type="button"
                  className="banner__close"
                  aria-label="Dismiss follow-up notification until tomorrow"
                  title="Hide until tomorrow, or until another follow-up falls due"
                  onClick={() => dismiss([bannerKey])}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* The daily logging nudge would only push the review and practice tabs down. */}
          {!["Pipeline", "Analytics", "Interview Prep"].includes(activeTab) && (
            <div className="banner" data-tone={todayBannerTone}>
              <div>
                <p className="banner__title">
                  <span aria-hidden="true">{isWeekendToday ? "🛋️ " : "📆 "}</span>{todayBannerMessage}
                </p>
                <p className="banner__helper">{todayBannerHelper}</p>
              </div>
              <div className="banner__count">{todayCount} logged today</div>
            </div>
          )}

          {activeTab === "Home" && (
            <HomeView
              apps={apps}
              metrics={metrics}
              isDismissed={isDismissed}
              otherActions={sideActions(metrics.nextActions)}
              roleFocus={roleFocus}
              locationFocus={locationFocus}
              onAction={handleNextAction}
              onOpen={setDetailId}
              onAdd={openNewApplication}
              onFollowUp={handleFollowUpStatus}
              onSchedule={setFollowUpIn}
              onPrep={() => setActiveTab("Interview Prep")}
              onOpenPipeline={(filter) => { setPipelineFilter(filter); setActiveTab("Pipeline"); }}
              onSearch={(term) => { showApplications({ search: term }); }}
              onShowAll={() => setActiveTab("Job Search")}
            />
          )}

          {activeTab === "Job Search" && (
            <JobSearchView
              apps={apps}
              today={today}
              filters={filters}
              onFilter={updateFilters}
              onClear={clearFilters}
              filtersActive={filtersActive}
              searchInputRef={searchInputRef}
              actions={cardActions}
              onAdd={openNewApplication}
              onNotify={showToast}
            />
          )}

          {activeTab === "Pipeline" && (
            <PipelineView
              apps={apps}
              metrics={metrics}
              today={today}
              initialFilter={pipelineFilter}
              isDismissed={isDismissed}
              onDismiss={dismissPipelineItems}
              onRestore={restorePipelineItems}
              onFollowUp={handleFollowUpStatus}
              onSchedule={setFollowUpIn}
              onOpen={setDetailId}
              onSecured={setSecuredId}
              onPrep={() => setActiveTab("Interview Prep")}
              onShowStatus={(status) => { showApplications({ status }); }}
            />
          )}

          {activeTab === "Analytics" && (
            <Suspense fallback={<div className="suspense-fallback">Loading analytics…</div>}>
              <AnalyticsView apps={apps} />
            </Suspense>
          )}

          {activeTab === "Interview Prep" && (
            <Suspense fallback={<div className="suspense-fallback">Loading interview prep…</div>}>
              <InterviewPrep apps={apps} onLogout={onLogout} />
            </Suspense>
          )}
        </ErrorBoundary>
      </div>

      <footer className="tracker-footer">
        Live build v{__APP_VERSION__} · updated {__BUILD_DATE__} · encrypted starter data, browser-first storage, GitHub Pages deployment
      </footer>

      <Modal label={editApp ? "Edit application" : "New application"} open={formOpen} onClose={() => setFormTarget(null)}>
        <ApplicationForm app={editApp} apps={apps} today={today} onSave={handleSave} onClose={() => setFormTarget(null)} />
      </Modal>

      <Modal label={`${detailApp?.company} application details`} open={detailApp !== null} onClose={() => setDetailId(null)}>
        {detailApp && (
          <ApplicationDetail
            app={detailApp}
            today={today}
            onFollowUp={handleFollowUpStatus}
            onEdit={(id) => { setDetailId(null); setFormTarget({ id }); }}
            onSecured={(id) => { setDetailId(null); setSecuredId(id); }}
            onClose={() => setDetailId(null)}
          />
        )}
      </Modal>

      <Modal label="Confirm removal" open={deleteApp !== null} onClose={() => setDeleteId(null)}>
        <div className="modal-header">
          <h2 className="modal-title">Remove Application?</h2>
          <p className="modal-subtitle">Permanently delete <strong>{deleteApp?.company}</strong>? You can undo this from the toast straight afterwards.</p>
        </div>
        <div className="modal-footer">
          <button type="button" className="modal-button modal-button--neutral" onClick={() => setDeleteId(null)}>Cancel</button>
          <button type="button" className="modal-button modal-button--danger" onClick={() => handleDelete(deleteId)}>Delete</button>
        </div>
      </Modal>

      <Modal label="Confirm backup restore" open={importPrompt !== null} onClose={() => setImportPrompt(null)}>
        <div className="modal-header">
          <h2 className="modal-title">Restore From Backup?</h2>
          <p className="modal-subtitle">
            This backup contains {plural(importPrompt?.apps.length, "application")} that all match records you already have.
            Restoring replaces your current {plural(apps.length, "application")}.
          </p>
        </div>
        <div className="modal-footer">
          <button type="button" className="modal-button modal-button--neutral" onClick={() => setImportPrompt(null)}>Cancel</button>
          <button type="button" className="modal-button modal-button--primary" onClick={confirmImportRestore}>Replace All</button>
        </div>
      </Modal>

      <Modal label="Job secured" open={securedApp !== null} onClose={() => setSecuredId(null)}>
        {securedApp && <SecuredDialog app={securedApp} today={today} onSave={handleSecured} onClose={() => setSecuredId(null)} />}
      </Modal>

      <Modal label="Gmail sync" open={gmailOpen} onClose={() => setGmailOpen(false)}>
        <Suspense fallback={<div className="suspense-fallback">Loading Gmail sync…</div>}>
          <GmailPanel
            gmail={gmail}
            onClose={() => setGmailOpen(false)}
            onOpenApp={(id) => { if (appById(id)) { setGmailOpen(false); setDetailId(id); } }}
          />
        </Suspense>
      </Modal>

      {/* Live region stays mounted so screen readers reliably announce updates. */}
      <div role="status" aria-live="polite" aria-atomic="true" className="toast-region">
        {toast && (
          <div className={`toast${toast.type==="error"?" toast--error":""}`}>
            <span><span aria-hidden="true">{toast.type==="error"?"⚠️ ":"✅ "}</span>{toast.msg}</span>
            {toast.action && (
              <button type="button" className="toast__action" onClick={()=>{ toast.action.run(); }}>
                {toast.action.label}
              </button>
            )}
          </div>
        )}
      </div>

      <Modal label="Keyboard shortcuts" open={shortcutsOpen} onClose={() => setShortcutsOpen(false)}>
        <div className="modal-header">
          <h2 className="modal-title">Keyboard Shortcuts</h2>
        </div>
        <div className="modal-body stack">
          {[
            ["/", "Jump to search"],
            ["N", "New application"],
            ["1 – 5", "Switch between tabs"],
            ["← →", "Move across tabs when one is focused"],
            ["Esc", "Close a dialog, or clear active filters"],
            ["G", "Gmail sync"],
            ["?", "Show this list"],
          ].map(([keys, description]) => (
            <div key={keys} className="shortcut-row">
              <span>{description}</span>
              <kbd>{keys}</kbd>
            </div>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="modal-button modal-button--primary" onClick={() => setShortcutsOpen(false)}>Close</button>
        </div>
      </Modal>
    </div>
  );
}
