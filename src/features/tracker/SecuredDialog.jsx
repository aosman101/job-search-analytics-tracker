import { useState } from "react";
import Field from "../../components/Field";
import { SECURED_STATUS } from "../../constants";
import { formatTenure, tenureDays, validateEmploymentDates } from "../../utils/employment";

/** Asks for employment dates, which the time-worked analytics depend on. */
export default function SecuredDialog({ app, today, onSave, onClose }) {
  const [draft, setDraft] = useState(() => ({ startDate: app.startDate || today, endDate: app.endDate || "", stillWorking: !app.endDate, error: "" }));
  const update = (patch) => setDraft((current) => ({ ...current, ...patch, error: "" }));
  const endDate = draft.stillWorking ? "" : draft.endDate;
  const preview = draft.startDate && draft.startDate <= today ? tenureDays({ startDate: draft.startDate, endDate }, today) : null;

  const save = () => {
    const error = validateEmploymentDates({ startDate: draft.startDate, endDate })
      || (!draft.stillWorking && !endDate ? "Add the date you finished, or tick that you still work there." : "");
    if (error) setDraft((current) => ({ ...current, error }));
    else onSave({ startDate: draft.startDate, endDate });
  };

  return (
    <>
      <div className="modal-header">
        <h2 className="modal-title"><span aria-hidden="true">🏆 </span>{apdraft.status===SECURED_STATUS?"Employment Details":"Job Secured"}</h2>
        <p className="modal-subtitle">
          {apdraft.company}{apdraft.role?` — ${target.role}`:""}. Add your dates so analytics can track how long you worked there.
        </p>
      </div>
      <div className="modal-body--flush">
        <div className="form-grid">
          <Field label="Start Date" value={draft.startDate} onChange={v=>update({startDate:v})} type="date" required/>
          <div className="field">
            <span className="field__label">Still working there?</span>
            <label className="field__check">
              <input type="checkbox" checked={draft.stillWorking}
                onChange={e=>update({stillWorking:e.target.checked,endDate:e.target.checked?draft.endDate:(draft.endDate||today)})}/>
              Yes, this is my current job
            </label>
          </div>
          {!draft.stillWorking&&<Field label="Finish Date" value={draft.endDate} onChange={v=>update({endDate:v})} type="date" required/>}
          {preview!==null&&(
            <div className="field">
              <span className="field__label">Time Worked</span>
              <div className="field__check">{formatTenure(preview)}</div>
            </div>
          )}
        </div>
        {draft.error&&<p className="form-error" role="alert"><span aria-hidden="true">⚠️ </span>{draft.error}</p>}
      </div>
      <div className="modal-footer">
        <button type="button" className="modal-button modal-button--neutral" onClick={onClose}>Cancel</button>
        <button type="button" className="modal-button modal-button--primary" onClick={save}>Save</button>
      </div>
    </>
  );
}
