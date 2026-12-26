// The .js extension lets Node resolve this too, for scripts/encrypt-prep.js.
import { decryptJson } from "./crypto.js";

export const AUTH_USERNAME = "aosman1017";
export const AUTH_SESSION_KEY = "adil-job-tracker-session";
const PREP_SESSION_KEY = "adil-job-tracker-prep";

/**
 * The encrypted files are bigger than the rest of the front page put together,
 * so they are only fetched once someone opens the sign-in dialog.
 */
async function load(request) {
  try {
    return (await request()).default;
  } catch (cause) {
    throw Object.assign(new Error("Couldn't load the encrypted data. Check your connection, reload the page, and try again."), { code: "load", cause });
  }
}
const loadSeed = () => load(() => import("./secureSeed.json"));
const loadPrep = () => load(() => import("./securePrep.json"));

/** Starts both downloads early, so unlocking doesn't wait for them. */
export function preloadEncrypted() {
  Promise.all([loadSeed(), loadPrep()]).catch(() => {});
}

// Backs up sessionStorage, which some privacy settings block.
let prepInMemory = null;

/**
 * Interview prep for the current sign-in, or null if it isn't unlocked. Held for
 * this tab's session only: closing the tab or locking the tracker forgets it.
 */
export function readPrep() {
  if (prepInMemory) return prepInMemory;
  try {
    prepInMemory = JSON.parse(sessionStorage.getItem(PREP_SESSION_KEY));
  } catch (_) {
    prepInMemory = null;
  }
  return prepInMemory;
}

function rememberPrep(prep) {
  prepInMemory = prep;
  try {
    if (prep) sessionStorage.setItem(PREP_SESSION_KEY, JSON.stringify(prep));
    else sessionStorage.removeItem(PREP_SESSION_KEY);
  } catch (_) {
    // Still available until the page reloads.
  }
}

/** Checks the sign-in and returns the starter applications, unlocking interview prep too. */
export async function unlock(username, password) {
  if (typeof crypto?.subtle === "undefined") {
    throw Object.assign(new Error("This browser can't decrypt the tracker. Try an up-to-date browser over HTTPS."), { code: "unsupported" });
  }
  const credentials = { username: username.trim(), password };
  if (credentials.username !== AUTH_USERNAME) throw new Error("Incorrect username or password.");

  const [seed, prep] = await Promise.all([
    loadSeed().then((box) => decryptJson(box, credentials)),
    // Prep failing to open shouldn't keep you out of your applications; the
    // Interview Prep tab explains what to do.
    loadPrep().then((box) => decryptJson(box, credentials)).catch(() => null),
  ]);
  rememberPrep(prep);
  try {
    sessionStorage.setItem(AUTH_SESSION_KEY, "unlocked");
  } catch (_) {
    // The sign-in lasts until the page reloads.
  }
  return Array.isArray(seed?.apps) ? seed.apps : [];
}

export function lock() {
  rememberPrep(null);
  try {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  } catch (_) {
    // Nothing was stored.
  }
}

export function readUnlockedSession() {
  try {
    return sessionStorage.getItem(AUTH_SESSION_KEY) === "unlocked";
  } catch (_) {
    return false;
  }
}
