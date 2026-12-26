import { describe, expect, it } from "vitest";
import { decryptJson, encryptJson } from "./crypto";

const me = { username: "me", password: "correct horse battery staple" };
const quick = 1000;

describe("password encryption", () => {
  it("gives back what went in, accents and all", async () => {
    const value = { answer: "£55k – café 🎯", list: [1, 2] };
    expect(await decryptJson(await encryptJson(value, me, quick), me)).toEqual(value);
  });

  it("rejects a wrong password, a wrong username, and altered data", async () => {
    const box = await encryptJson({ a: 1 }, me, quick);
    await expect(decryptJson(box, { ...me, password: "wrong" })).rejects.toThrow();
    await expect(decryptJson(box, { ...me, username: "you" })).rejects.toThrow();
    const flipped = (box.ciphertext[0] === "A" ? "B" : "A") + box.ciphertext.slice(1);
    await expect(decryptJson({ ...box, ciphertext: flipped }, me)).rejects.toThrow();
  });

  it("never repeats a salt or IV, and shows nothing readable", async () => {
    const [a, b] = await Promise.all([encryptJson("secret", me, quick), encryptJson("secret", me, quick)]);
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(JSON.stringify(a)).not.toContain("secret");
  });
});
