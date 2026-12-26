/**
 * Password-based encryption for the private data this site publishes:
 * PBKDF2-SHA256 to turn a sign-in into a key, then AES-256-GCM. Used by the
 * browser to decrypt and by scripts/encrypt-prep.js to encrypt.
 */

// Anyone can download the encrypted files, so each password guess has to be slow.
export const ITERATIONS = 600_000;

const toBase64 = (bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const fromBase64 = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

async function deriveKey({ username, password }, salt, iterations, usage) {
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(`${username}:${password}`), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, [usage]);
}

/** Encrypts a value as JSON, with a fresh salt and IV every time. */
export async function encryptJson(value, credentials, iterations = ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(credentials, salt, iterations, "encrypt");
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(value)));
  return { version: 1, iterations, salt: toBase64(salt), iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
}

/** Reverses encryptJson. Throws if the sign-in is wrong or the data was altered. */
export async function decryptJson(box, credentials) {
  const key = await deriveKey(credentials, fromBase64(box.salt), box.iterations, "decrypt");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(box.iv) }, key, fromBase64(box.ciphertext));
  return JSON.parse(new TextDecoder().decode(plain));
}
