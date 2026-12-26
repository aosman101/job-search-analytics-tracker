/**
 * Problems in the interview prep file that would break the practice screens,
 * as readable messages. Checked before encrypting, because the published copy
 * can't be inspected afterwards.
 */
export function prepProblems(prep) {
  const missing = ["profile", "keyNumbers", "coreTips", "stagePlaybook", "questions", "projects"].filter((key) => !prep?.[key]);
  if (missing.length > 0) return missing.map((key) => `"${key}" is missing.`);
  if (prep.questions.length === 0 || prep.stagePlaybook.length === 0) return ["There must be at least one question and one stage."];

  const problems = [];
  const ids = new Set();
  for (const question of prep.questions) {
    if (ids.has(question.id)) problems.push(`Question id "${question.id}" is used twice.`);
    ids.add(question.id);
    if (question.points?.length !== question.structure?.length || !question.points?.every((point) => point.trim())) {
      problems.push(`"${question.id}" needs one speaking point for each step in its structure.`);
    }
  }
  for (const stage of prep.stagePlaybook) {
    for (const id of stage.questions) if (!ids.has(id)) problems.push(`Stage "${stage.stage}" uses a question that doesn't exist: "${id}".`);
  }
  return problems;
}
