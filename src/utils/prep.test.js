import { describe, expect, it } from "vitest";
import { activeInterviews, buildDeck, detectRoleType } from "./prep";

describe("active interviews", () => {
  it("lists dated upcoming interviews first and leaves out closed applications", () => {
    const apps = [
      { id: 1, status: "Interview", role: "Data Analyst" },
      { id: 2, status: "Interview", role: "Data Engineer", interviewDate: "2026-05-30" },
      { id: 3, status: "Applied", role: "Analytics Engineer", interviewStage: "1st Interview", interviewDate: "2026-05-28" },
      { id: 4, status: "Rejected", interviewStage: "2nd Interview" },
      { id: 5, status: "Interview", interviewDate: "2026-05-01" },
      { id: 6, status: "Applied" },
    ];
    expect(activeInterviews(apps, "2026-05-26").map((app) => app.id)).toEqual([3, 2, 1, 5]);
  });

  it("recognises analytics engineering before data engineering", () => {
    expect(detectRoleType("Senior Analytics Engineer")).toBe("AE");
    expect(detectRoleType("Data Engineer")).toBe("DE");
    expect(detectRoleType("Chef")).toBeNull();
  });
});

describe("practice deck", () => {
  const questions = [
    { id: "a", roles: ["DE", "DA"] },
    { id: "b", roles: ["DE"] },
    { id: "c", roles: ["DE", "DA"] },
    { id: "d", roles: ["DE", "DA"] },
  ];

  it("keeps to the stage and the role", () => {
    expect(buildDeck(questions, { stage: { questions: ["b", "c"] }, roleType: "DA" }).map((q) => q.id)).toEqual(["c"]);
    expect(buildDeck(questions, {}).map((q) => q.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("puts weak answers first and known ones last", () => {
    expect(buildDeck(questions, { ratings: { a: "ready", c: "weak" } }).map((q) => q.id)).toEqual(["c", "b", "d", "a"]);
  });
});
