/**
 * Encrypts private/interview-prep.json into src/securePrep.json, the only copy
 * that gets published.
 *
 *   npm run encrypt                     after editing your answers
 *   npm run encrypt -- --new-password   to change the sign-in password as well
 *
 * The password is typed here, checked against your existing data, and never
 * stored or shown.
 */
import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { AUTH_USERNAME } from "../src/auth.js";
import { ITERATIONS, decryptJson, encryptJson } from "../src/crypto.js";
import { prepProblems } from "../src/utils/prepContent.js";

const MIN_PASSWORD = 12;
const root = process.env.TRACKER_ROOT || fileURLToPath(new URL("..", import.meta.url));
const paths = {
  prep: `${root}/private/interview-prep.json`,
  securePrep: `${root}/src/securePrep.json`,
  seed: `${root}/src/secureSeed.json`,
};

class Stop extends Error {}

/** Reads a line without showing it. */
function askHidden(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Stop("Run this in a normal terminal window, so the password can be typed privately.");
  stdout.write(question);
  stdin.setRawMode(true);
  stdin.setEncoding("utf8");
  stdin.resume();
  return new Promise((resolve, reject) => {
    let typed = "";
    const finish = (settle, value) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      settle(value);
    };
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") return finish(resolve, typed);
        if (char === "\u0003") return finish(reject, new Stop("Cancelled. Nothing was changed."));
        if (char === "\u007f" || char === "\b") typed = [...typed].slice(0, -1).join("");
        else if (char >= " ") typed += char;
      }
      return undefined;
    };
    stdin.on("data", onData);
  });
}

async function readJson(path, missing) {
  let text;
  try {
    text = await readFile(path, "utf8");
  } catch {
    throw new Stop(missing);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Stop(`${path} isn't valid JSON: ${error.message}`);
  }
}

/** Encrypts, proves the result opens again, and returns the file text. */
async function seal(value, credentials) {
  const box = await encryptJson(value, credentials);
  const reopened = await decryptJson(box, credentials);
  if (JSON.stringify(reopened) !== JSON.stringify(value)) throw new Error("The encrypted copy didn't match the original.");
  return `${JSON.stringify(box, null, 2)}\n`;
}

// Written beside the original and swapped in, so an interruption can't leave half a file.
async function replaceFile(path, text) {
  await writeFile(`${path}.tmp`, text);
  await rename(`${path}.tmp`, path);
}

async function main() {
  const changing = process.argv.includes("--new-password");
  const prep = await readJson(paths.prep, "private/interview-prep.json is missing. Restore it from your backup first.");
  const problems = prepProblems(prep);
  if (problems.length > 0) throw new Stop(`Fix these in private/interview-prep.json first:\n- ${problems.join("\n- ")}`);
  const seedBox = await readJson(paths.seed, "src/secureSeed.json is missing.");

  let password = await askHidden(changing ? "Current password: " : "Your tracker password: ");
  let seed;
  try {
    seed = await decryptJson(seedBox, { username: AUTH_USERNAME, password });
  } catch {
    throw new Stop("That password doesn't open your existing data. Nothing was changed.");
  }

  if (changing) {
    const next = await askHidden("New password: ");
    if (next.length < MIN_PASSWORD) throw new Stop(`Use at least ${MIN_PASSWORD} characters; four or five random words works well. Nothing was changed.`);
    if (next !== await askHidden("New password again: ")) throw new Stop("Those didn't match. Nothing was changed.");
    password = next;
  } else if (password.length < MIN_PASSWORD) {
    console.log(`Note: that password is under ${MIN_PASSWORD} characters, and anyone can download the encrypted files and guess at it.\nTo change it, run: npm run encrypt -- --new-password`);
  }

  const credentials = { username: AUTH_USERNAME, password };
  // Applications are re-encrypted only for a new password or a stronger setting.
  const newSeed = changing || seedBox.iterations < ITERATIONS;
  const [prepText, seedText] = await Promise.all([seal(prep, credentials), newSeed ? seal(seed, credentials) : null]);
  if (seedText) await replaceFile(paths.seed, seedText);
  await replaceFile(paths.securePrep, prepText);

  console.log(`Done. ${prep.questions.length} answers encrypted${seedText ? ", and your starter applications re-encrypted" : ""}.`);
  console.log("Commit src/securePrep.json" + (seedText ? " and src/secureSeed.json" : "") + ", then push to publish.");
}

main().catch((error) => {
  console.error(error instanceof Stop ? error.message : error);
  process.exitCode = 1;
});
