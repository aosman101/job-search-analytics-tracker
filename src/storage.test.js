import { describe, expect, it } from "vitest";
import { decodeStoredApps, exportPayload, readNewerSave } from "./storage";

describe("storage decoding", () => {
  it("decodes raw array backups", () => {
    expect(decodeStoredApps(JSON.stringify([{ id: 1 }]))).toMatchObject({
      apps: [{ id: 1 }],
      format: "array",
    });
  });

  it("decodes versioned export envelopes", () => {
    const payload = exportPayload([{ id: 1 }]);
    expect(decodeStoredApps(JSON.stringify(payload))).toMatchObject({
      apps: [{ id: 1 }],
      format: "envelope",
    });
  });
});

describe("picking up saves from another tab", () => {
  const saved = (exportedAt, id = 1) => async () => JSON.stringify({ ...exportPayload([{ id }]), exportedAt });

  it("returns a save newer than the one this tab holds", async () => {
    const newer = await readNewerSave("2026-12-26T10:00:00.000Z", saved("2026-12-26T10:00:01.000Z", 7));
    expect(newer.apps).toEqual([{ id: 7 }]);
  });

  it("ignores its own save and older ones", async () => {
    expect(await readNewerSave("2026-12-26T10:00:00.000Z", saved("2026-12-26T10:00:00.000Z"))).toBeNull();
    expect(await readNewerSave("2026-12-26T10:00:00.000Z", saved("2026-12-25T10:00:00.000Z"))).toBeNull();
  });

  it("never adopts unreadable or undated data", async () => {
    expect(await readNewerSave("", async () => { throw new Error("blocked"); })).toBeNull();
    expect(await readNewerSave("", async () => "{ broken")).toBeNull();
    expect(await readNewerSave("", async () => JSON.stringify([{ id: 1 }]))).toBeNull();
    expect(await readNewerSave("", async () => null)).toBeNull();
  });
});
