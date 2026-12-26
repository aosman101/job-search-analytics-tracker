import { STATUS_CONFIG } from "../constants";

const ENDED = ["Rejected", "Withdrawn", "Ghosted"];

export default function StatusBadge({ status, interviewStage }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.Applied;
  return (
    <span className="status-badge" data-status={status}>
      <span aria-hidden="true">{config.emoji}</span> {status.toUpperCase()}
      {interviewStage && ENDED.includes(status) ? ` · ${interviewStage.toUpperCase()}` : ""}
    </span>
  );
}

/** The interview stage of an application that is still going. */
export function StagePill({ status, interviewStage }) {
  if (!interviewStage || ENDED.includes(status)) return null;
  return <span className="stage-pill">{interviewStage}</span>;
}
