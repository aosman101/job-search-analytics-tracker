import { describe, expect, it } from "vitest";
import { prepProblems } from "./prepContent";

const prep = (change = {}) => ({
  profile: {},
  keyNumbers: [],
  coreTips: [],
  projects: [],
  questions: [{ id: "intro", structure: ["Who", "Why"], points: ["a", "b"] }],
  stagePlaybook: [{ stage: "1st Interview", questions: ["intro"] }],
  ...change,
});

describe("interview prep content", () => {
  it("accepts a complete file", () => {
    expect(prepProblems(prep())).toEqual([]);
  });

  it("wants one speaking point per step", () => {
    expect(prepProblems(prep({ questions: [{ id: "intro", structure: ["Who", "Why"], points: ["a"] }] }))[0]).toMatch(/intro/);
    expect(prepProblems(prep({ questions: [{ id: "intro", structure: ["Who"], points: [" "] }] }))[0]).toMatch(/intro/);
  });

  it("catches stages pointing at missing questions, and repeated ids", () => {
    expect(prepProblems(prep({ stagePlaybook: [{ stage: "Final", questions: ["gone"] }] }))[0]).toMatch(/gone/);
    const [question] = prep().questions;
    expect(prepProblems(prep({ questions: [question, question] }))[0]).toMatch(/twice/);
  });

  it("names missing sections", () => {
    expect(prepProblems({ questions: [] })).toContain('"profile" is missing.');
    expect(prepProblems(null)).toHaveLength(6);
  });
});
