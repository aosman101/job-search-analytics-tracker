import { Suspense, lazy, useRef, useState } from "react";
import { Lock, Monitor as MonitorIcon, Moon, Sun } from "lucide-react";
import {
  AUTH_SESSION_KEY,
  loadSeed,
  readUnlockedSession,
  unlockSeed,
} from "./auth";
import ErrorBoundary from "./components/ErrorBoundary";
import changelog from "./data/changelog.json";
import { useTheme } from "./useTheme";
import { formatDate } from "./utils/dates";

const JobTracker = lazy(() => import("./JobTracker"));
const DemoTracker = lazy(() => import("./features/demo/DemoTracker"));

const FACTS = [
  { title: "Built for daily use", text: "Five screens cover the whole search: Home, Job Search, Pipeline, Analytics, and Interview Prep, with light and dark themes, keyboard shortcuts, and a phone layout." },
  { title: "No server", text: "The tracker is a static React page. Data lives in the owner's browser, with a backup they can export." },
  { title: "Real data stays locked", text: "The starting dataset is encrypted with AES-GCM and only opens with the owner's password." },
  { title: "Email does the typing", text: "An optional Gmail sync logs confirmations, interviews and rejections. The sorting happens in the browser." },
];

export default function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signInRef = useRef(null);
  const [apps, setApps] = useState([]);
  const [authenticated, setAuthenticated] = useState(readUnlockedSession);
  // Mounted here too so the theme applies on the login screen, not just after
  // unlocking — otherwise a dark-mode visitor meets a white page first.
  const { preference: themePreference, resolved: resolvedTheme, cycleTheme } = useTheme();
  const ThemeIcon = themePreference === "light" ? Sun : themePreference === "dark" ? Moon : MonitorIcon;
  const themeLabel = themePreference === "system" ? `System (${resolvedTheme})` : themePreference === "light" ? "Light" : "Dark";

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const payload = await unlockSeed(username, password);
      const nextApps = Array.isArray(payload?.apps) ? payload.apps : [];

      sessionStorage.setItem(AUTH_SESSION_KEY, "unlocked");
      setApps(nextApps);
      setAuthenticated(true);
      setPassword("");
    } catch (failure) {
      // A failed download or an old browser isn't a wrong password.
      setError(["load", "unsupported"].includes(failure.code) ? failure.message : "Incorrect username or password.");
    } finally {
      setBusy(false);
    }
  }

  function openSignIn() {
    signInRef.current?.showModal();
    // Fetched while the password is typed, so unlocking doesn't wait for it.
    loadSeed().catch(() => {});
  }

  function handleLogout() {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    setApps([]);
    setAuthenticated(false);
    setPassword("");
    setError("");
  }

  if (authenticated) {
    return (
      <ErrorBoundary offerBackup>
        <Suspense fallback={<main className="login-shell"><div className="login-card"><p className="card-kicker">Loading</p><h1 className="login-title">Preparing your tracker…</h1></div></main>}>
          <JobTracker initialApps={apps} onLogout={handleLogout} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <main className="visit">
      <header className="visit-hero">
        <div className="visit-hero__inner">
          <div className="visit-top">
            <span className="visit-brand">Adil's Job Tracker</span>
            <div className="visit-top__actions">
              <button
                type="button"
                className="theme-toggle"
                onClick={cycleTheme}
                title={`Theme: ${themeLabel}. Click to change.`}
                aria-label={`Change theme. Current setting: ${themeLabel}`}
              >
                <ThemeIcon size={16} aria-hidden="true" />
              </button>
              <button type="button" className="app-button app-button--ghost" onClick={openSignIn}>
                <Lock size={15} aria-hidden="true" />
                Owner sign in
              </button>
            </div>
          </div>
          <h1 className="visit-title">Know where every application stands</h1>
          <p className="visit-copy">
            I designed and built this tracker myself. Look around and try it: these are the real
            screens, filled with placeholders. My own applications are private and never shown here.
          </p>
        </div>
      </header>

      <div className="visit-main">
        <section aria-labelledby="demo-title">
          <h2 className="sr-only" id="demo-title">Live demo</h2>
          <ErrorBoundary>
            <Suspense fallback={<div className="demo-loading">Loading the demo…</div>}>
              <DemoTracker />
            </Suspense>
          </ErrorBoundary>
        </section>

        <div className="visit-about">
          <section>
            <h2 className="visit-heading">How it works</h2>
            <dl className="visit-facts">
              {FACTS.map((fact) => (
                <div key={fact.title}>
                  <dt>{fact.title}</dt>
                  <dd>{fact.text}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section>
            <h2 className="visit-heading">What's new</h2>
            <ul className="visit-news">
              {changelog.slice(0, 3).map((entry) => (
                <li key={entry.date + entry.title}>
                  <details>
                    <summary><span>{entry.title}</span><time dateTime={entry.date}>{formatDate(entry.date)}</time></summary>
                    <p>{entry.note}</p>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <dialog
        ref={signInRef}
        className="visit-dialog"
        aria-labelledby="sign-in-title"
        onClick={(event) => { if (event.target === signInRef.current) signInRef.current.close(); }}
      >
        <form className="visit-dialog__body" onSubmit={handleLogin}>
          <h2 className="visit-dialog__title" id="sign-in-title">Unlock the tracker</h2>
          <p className="visit-dialog__text">Only the owner can sign in. Everyone else can use the demo.</p>

          <label className="field-label" htmlFor="username">Username</label>
          <input
            id="username"
            className="auth-input"
            autoComplete="username"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />

          <label className="field-label" htmlFor="password">Password</label>
          <input
            id="password"
            className="auth-input"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />

          {/* role=alert so the failure is announced, not just shown. */}
          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="auth-button" disabled={busy} type="submit">
            {busy ? "Unlocking…" : "Unlock"}
          </button>
          <button className="visit-dialog__cancel" type="button" onClick={() => signInRef.current?.close()}>Back to the demo</button>
        </form>
      </dialog>
    </main>
  );
}
