/**
 * The encrypted dataset is bigger than the rest of the front page put together,
 * so it is only fetched once someone opens the sign-in dialog.
 */
export async function loadSeed() {
  try {
    return (await import("./secureSeed.json")).default;
  } catch (cause) {
    throw Object.assign(new Error("Couldn't load the encrypted data. Check your connection, reload the page, and try again."), { code: "load", cause });
  }
}

export const AUTH_USERNAME = "aosman1017";
export const AUTH_SESSION_KEY = "adil-job-tracker-session";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function decodeBase64(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

async function deriveKey(secureSeed, username, password) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(`${username}:${password}`),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: decodeBase64(secureSeed.salt),
      iterations: secureSeed.iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    {
      name: "AES-GCM",
      length: 256,
    },
    false,
    ["decrypt"],
  );
}

export async function unlockSeed(username, password) {
  if (typeof crypto?.subtle === "undefined") {
    throw Object.assign(new Error("This browser can't decrypt the tracker. Try an up-to-date browser over HTTPS."), { code: "unsupported" });
  }

  const normalizedUsername = username.trim();
  if (normalizedUsername !== AUTH_USERNAME) {
    throw new Error("Incorrect username or password.");
  }

  const secureSeed = await loadSeed();
  const key = await deriveKey(secureSeed, normalizedUsername, password);
  const payload = decodeBase64(secureSeed.ciphertext);
  const tagLength = 16;
  const encrypted = payload.slice(0, payload.length - tagLength);
  const tag = payload.slice(payload.length - tagLength);
  const combined = new Uint8Array(encrypted.length + tag.length);
  combined.set(encrypted);
  combined.set(tag, encrypted.length);

  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decodeBase64(secureSeed.iv),
    },
    key,
    combined,
  );

  return JSON.parse(decoder.decode(decrypted));
}

export function readUnlockedSession() {
  try {
    return sessionStorage.getItem(AUTH_SESSION_KEY) === "unlocked";
  } catch (_) {
    return false;
  }
}
