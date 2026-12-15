import { describe, expect, it } from "vitest";
import { applyStatusTransition, autoGhost, normalizeApplication, recordFollowUp, rescheduleFollowUp } from "./applicationLifecycle";

describe("application lifecycle", () => {
  it("adds lifecycle fields to existing applications", () => {
    const app = normalizeApplication({
      id: 1,
      company: "Acme",
      dateApplied: "2026-04-01",
      status: "Rejected",
    }, "2026-05-13");

    expect(app.createdAt).toBe("2026-04-01");
    expect(app.rejectedAt).toBe("2026-04-01");
    expect(app.followUpHistory).toEqual([]);
  });

  it("sets stable status transition timestamps", () => {
    const app = applyStatusTransition({
      id: 1,
      status: "Applied",
      dateApplied: "2026-05-01",
    }, "Interview", "2026-05-13");

    expect(app.status).toBe("Interview");
    expect(app.statusUpdatedAt).toBe("2026-05-13");
    expect(app.interviewStartedAt).toBe("2026-05-13");
  });

  it("auto-ghosts old applied applications", () => {
    const [app] = autoGhost([{ id: 1, status: "Applied", dateApplied: "2026-04-01" }], "2026-05-13");

    expect(app.status).toBe("Ghosted");
    expect(app.ghostedAt).toBe("2026-05-13");
    expect(app.autoGhosted).toBe(true);
  });
});

describe("follow-ups", () => {
  const app = { id: 1, status: "Applied", dateApplied: "2026-05-01", followUpDate: "2026-05-10", followUpNote: "Ask about the team" };

  it("logs a sent message and books the next reminder a week out", () => {
    const next = recordFollowUp(app, "messaged", "2026-05-12", 99);
    expect(next).toMatchObject({ followUpDate: "2026-05-19", followUpStatus: "", lastFollowUpStatus: "messaged", updatedAt: "2026-05-12" });
    expect(next.followUpHistory).toEqual([{ id: 99, date: "2026-05-12", dueDate: "2026-05-10", method: "LinkedIn message", outcome: "Messaged", note: "Ask about the team" }]);
  });

  it("clears the reminder when the message couldn't be sent", () => {
    expect(recordFollowUp(app, "no_linkedin", "2026-05-12", 99)).toMatchObject({ followUpDate: "", followUpStatus: "no_linkedin" });
  });

  it("moves a reminder a number of days from today", () => {
    expect(rescheduleFollowUp(app, 3, "2026-05-12")).toMatchObject({ followUpDate: "2026-05-15", followUpStatus: "", updatedAt: "2026-05-12" });
  });
});
