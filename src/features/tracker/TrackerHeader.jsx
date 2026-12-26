import { AlertTriangle, CheckCircle2, Database, Download, Keyboard, LogOut, Mail, Monitor, Moon, Plus, Sun, Upload } from "lucide-react";
import { useTheme } from "../../useTheme";
import { TABS, panelDomId, tabDomId } from "./tabs";

const STORAGE_ICONS = { ok: CheckCircle2, warn: Database, error: AlertTriangle };
const THEME_ICONS = { light: Sun, dark: Moon, system: Monitor };

export default function TrackerHeader({ total, todayCount, dueCount, health, gmail, activeTab, onSelectTab, onLogout, onExport, onImport, onGmail, onShortcuts, onAdd }) {
  const { preference, resolved, cycleTheme } = useTheme();
  const StorageIcon = STORAGE_ICONS[health.level];
  // Shows the stored preference, so "system" stays distinct from whichever
  // theme it currently resolves to.
  const ThemeIcon = THEME_ICONS[preference];
  const themeLabel = preference === "system" ? `System (${resolved})` : preference === "light" ? "Light" : "Dark";

  // Arrow keys move between tabs, as the tab role promises.
  const onTabKeyDown = (event) => {
    const current = TABS.findIndex((tab) => tab.id === activeTab);
    const target = {
      ArrowRight: (current + 1) % TABS.length,
      ArrowLeft: (current - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onSelectTab(TABS[target].id);
    document.getElementById(tabDomId(TABS[target].id))?.focus();
  };

  return (
    <div className="tracker-header">
      <div className="tracker-header__inner">
        <div className="tracker-header__top">
          <div>
            <p className="tracker-kicker">Job Search Operating System</p>
            <h1 className="tracker-title">Adil's Job Tracker</h1>
            <p className="tracker-subtitle">{total} total · {todayCount} today · {dueCount} follow-up{dueCount !== 1 ? "s" : ""} due</p>
          </div>
          <div className="tracker-actions">
            {onLogout && (
              <button
                onClick={onLogout}
                className="app-button app-button--ghost"
                title="End your current session"
              >
                <LogOut size={15} aria-hidden="true" />
                Lock
              </button>
            )}
            <button
              type="button"
              className={`storage-pill storage-pill--${health.level}`}
              onClick={onExport}
              title={`${health.backend} · ${health.message}. Click to export backup.`}
              aria-label={`Storage: ${health.backend}, ${health.message}. Export backup.`}
            >
              <StorageIcon size={15} aria-hidden="true" />
              <span className="storage-pill__text" aria-hidden="true">
                {health.backend} · {health.message}
              </span>
            </button>
            <div className="icon-button-group">
              <button className="icon-button" onClick={onExport} title="Export backup" aria-label="Export backup"><Download size={16} aria-hidden="true" /></button>
              <button className="icon-button" onClick={onImport} title="Import backup" aria-label="Import backup"><Upload size={16} aria-hidden="true" /></button>
              <button
                className="icon-button gmail-button"
                data-state={gmail.syncing ? "syncing" : gmail.settings.connected || gmail.bridgeReady ? "on" : "off"}
                onClick={onGmail}
                title={gmail.settings.connected ? `Gmail sync · ${gmail.settings.email || "connected"} (press G)` : "Connect Gmail (press G)"}
                aria-label={gmail.settings.connected ? "Gmail sync settings" : "Connect Gmail"}
              >
                <Mail size={16} aria-hidden="true" />
              </button>
              <button className="icon-button" onClick={onShortcuts} title="Keyboard shortcuts (press ?)" aria-label="Show keyboard shortcuts"><Keyboard size={16} aria-hidden="true" /></button>
              <button
                type="button"
                className="theme-toggle"
                onClick={cycleTheme}
                title={`Theme: ${themeLabel}. Click to change.`}
                aria-label={`Change theme. Current setting: ${themeLabel}`}
              >
                <ThemeIcon size={16} aria-hidden="true" />
              </button>
            </div>
            <button onClick={onAdd} className="app-button app-button--primary">
              <Plus size={16} aria-hidden="true" />
              New Application
            </button>
          </div>
        </div>
        <div role="tablist" aria-label="Job tracker sections" className="tracker-tabs" onKeyDown={onTabKeyDown}>
          {TABS.map(tab => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={tabDomId(tab.id)}
                role="tab"
                type="button"
                aria-selected={isActive}
                aria-controls={isActive ? panelDomId(tab.id) : undefined}
                tabIndex={isActive ? 0 : -1}
                onClick={() => onSelectTab(tab.id)}
                className="tracker-tab"
                title={tab.description}
              >
                <TabIcon size={16} strokeWidth={2.4} aria-hidden="true" />
                {tab.id}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
