import StatusBadge, { StagePill } from "../../components/StatusBadge";
import { FOLLOWUP_STATUS, SECURED_STATUS } from "../../constants";
import { daysUntilGhost } from "../../utils/applicationMetrics";
import { daysBetween, formatDate, relativeDay } from "../../utils/dates";
import { employmentSummary } from "../../utils/employment";
import { buildTimeline } from "../../utils/timeline";

/** Everything recorded about one application, with its follow-up buttons and timeline. */
export default function ApplicationDetail({ app: a, today, onFollowUp, onEdit, onSecured, onClose }) {
  const dLeft = daysUntilGhost(a);
  const facts = [
    ["Date Applied",formatDate(a.dateApplied)],
    ["Days Since Applied",daysBetween(a.dateApplied, today)+" days"],
    ["Source",a.source||"—"],
    ["Salary",a.salary||"—"],
    ["Follow-Up",a.followUpDate?`${formatDate(a.followUpDate)} (${relativeDay(a.followUpDate, today)})`:"—"],
    ["Interview Date",a.interviewDate?`${formatDate(a.interviewDate)} (${relativeDay(a.interviewDate, today)})`:"—"],
    ["Hiring Manager",a.hiringManager||"—"],
  ];

  return (
    <>
      <div className="modal-header">
        <div className="modal-header__row">
          <h2 className="modal-title">{a.company}</h2>
          <StatusBadge status={a.status} interviewStage={a.interviewStage}/>
          <StagePill status={a.status} interviewStage={a.interviewStage}/>
        </div>
        <p className="modal-subtitle">{a.role}{a.location?` · ${a.location}`:""}</p>
        {dLeft!==null&&dLeft<=7&&dLeft>0&&<p className="modal-warning"><span aria-hidden="true">⏳ </span>Auto-ghosted in {dLeft} day{dLeft!==1?"s":""} if no update</p>}
      </div>
      <div className="modal-body kv-grid">
        {facts.map(([l,v])=>(
          <div key={l}>
            <div className="kv-label">{l}</div>
            <div className="kv-value">{v}</div>
          </div>
        ))}
        {a.status===SECURED_STATUS&&<>
          <div><div className="kv-label">Started</div><div className="kv-value">{a.startDate||"—"}</div></div>
          <div><div className="kv-label">Finished</div><div className="kv-value">{a.endDate||(a.startDate?"Current job":"—")}</div></div>
          <div className="kv-item--full">
            <div className="kv-label">Time Worked</div>
            <div className="kv-value">{employmentSummary(a, today)}</div>
          </div>
        </>}
        {a.jobUrl&&<div className="kv-item--full"><div className="kv-label">Job Posting</div><a href={a.jobUrl} target="_blank" rel="noreferrer" className="kv-link">Open ↗</a></div>}
        {a.hmLinkedIn&&<div className="kv-item--full"><div className="kv-label">HM LinkedIn</div><a href={a.hmLinkedIn} target="_blank" rel="noreferrer" className="kv-link">Open LinkedIn ↗</a></div>}
        {a.followUpDate&&<div className="kv-item--full">
          <div className="kv-label">Follow-Up Status</div>
          <div className="chip-row">
            {Object.entries(FOLLOWUP_STATUS).filter(([k])=>k!=="").map(([k,fs])=>(
              <button
                key={k}
                type="button"
                className="chip-button"
                data-status={fs.statusToken}
                style={{ "--c-ink": "var(--s-ink)", "--c-bg": "var(--s-bg)", "--c-border": "var(--s-border)" }}
                aria-pressed={a.followUpStatus===k}
                onClick={()=>onFollowUp(a.id,k)}
              >
                <span aria-hidden="true">{fs.emoji}</span> {fs.label}
              </button>
            ))}
          </div>
        </div>}
        {Array.isArray(a.followUpHistory) && a.followUpHistory.length > 0 && (
          <div className="kv-item--full">
            <div className="kv-label">Follow-Up History</div>
            <div className="stack">
              {a.followUpHistory.slice(0, 5).map((item) => (
                <div key={item.id || `${item.date}-${item.method}`} className="history-item">
                  <div className="history-item__head">
                    <span>{item.method || "Follow-up"} · {item.outcome || "Recorded"}</span>
                    <span className="history-item__date">{formatDate(item.date)}</span>
                  </div>
                  {item.note && <div className="history-item__note">{item.note}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
        {Array.isArray(a.emailLog) && a.emailLog.length > 0 && (
          <div className="kv-item--full">
            <div className="kv-label">Email Activity</div>
            <div className="stack">
              {a.emailLog.slice(0, 5).map((item) => (
                <div key={item.messageId} className="history-item">
                  <div className="history-item__head">
                    <span>{item.type === "rejected" ? "Rejection" : item.type === "interview" ? "Interview invite" : "Application confirmation"}</span>
                    <a className="history-item__date kv-link" href={`https://mail.google.com/mail/u/0/#all/${item.messageId}`} target="_blank" rel="noreferrer">{formatDate(item.date)} ↗</a>
                  </div>
                  {item.subject && <div className="history-item__note">{item.subject}</div>}
                </div>
              ))}
            </div>
          </div>
        )}
        {a.notes&&<div className="kv-item--full"><div className="kv-label">Notes</div><div className="kv-note">{a.notes}</div></div>}
        <div className="kv-item--full">
          <div className="kv-label">Timeline</div>
          <ol className="timeline">
            {buildTimeline(a).map((event, i) => (
              <li key={`${event.date}-${event.label}-${i}`} className="timeline__item">
                <span className="timeline__date">{formatDate(event.date)}</span>
                <span className="timeline__label">{event.label}{event.detail ? <span className="timeline__detail"> · {event.detail}</span> : null}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="modal-actions">
        {(a.status==="Offer"||a.status===SECURED_STATUS)&&(
          <button type="button" className="modal-button modal-button--secondary" onClick={()=>{onSecured(a.id);}}>
            {a.status===SECURED_STATUS?(a.endDate?"Edit employment dates":"Record finish date"):"Mark job secured"}
          </button>
        )}
        <button type="button" className="modal-button modal-button--secondary" onClick={()=>{onEdit(a.id);}}>Edit</button>
        <button type="button" className="modal-button modal-button--primary" onClick={onClose}>Close</button>
      </div>
    </>
  );
}
