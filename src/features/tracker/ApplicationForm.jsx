import { useMemo, useState } from "react";
import Field from "../../components/Field";
import { APPLICATION_SOURCES, EMPTY_FORM, INTERVIEW_STAGES, SECURED_STATUS, STATUS_CONFIG } from "../../constants";
import { findDuplicates } from "../../utils/applicationFilters";
import { addDays, formatDate } from "../../utils/dates";
import { formatTenure, tenureDays, validateEmploymentDates } from "../../utils/employment";

// Most applications are logged the day they're sent, and a follow-up a week
// later is the usual next step, so a new one starts from those.
function initialForm(app, today) {
  if (!app) return { ...EMPTY_FORM, dateApplied: today, followUpDate: addDays(today, 7) };
  return {
    ...EMPTY_FORM,
    ...app,
    hmAvailable: app.hmAvailable !== false && app.hiringManager !== "Not Available",
    hmLinkedInAvailable: app.hmLinkedInAvailable !== false,
  };
}

function validate(form) {
  if (!form.company.trim() || !form.role.trim() || !form.dateApplied) return "Please fill in Company, Role and Date Applied before saving.";
  return form.status === SECURED_STATUS ? validateEmploymentDates(form) : "";
}

/**
 * Add or edit an application. The draft lives here rather than in the tracker,
 * so typing redraws this dialog and not every application behind it.
 */
export default function ApplicationForm({ app = null, apps, today, onSave, onClose }) {
  const [form, setForm] = useState(() => initialForm(app, today));
  const [formError, setFormError] = useState("");
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  // Other applications at the company being typed in.
  const duplicates = useMemo(
    () => findDuplicates(apps, { company: form.company, role: form.role }, app?.id ?? null),
    [apps, form.company, form.role, app],
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    const error = validate(form);
    setFormError(error);
    if (!error) onSave(form);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="modal-header">
        <h2 className="modal-title">{app ? "Edit Application" : "New Application"}</h2>
      </div>
      <div className="modal-body--flush">
        <div className="form-grid">
          <Field label="Company" value={form.company} onChange={set("company")} placeholder="e.g. Google" required/>
          <Field label="Role" value={form.role} onChange={set("role")} placeholder="e.g. Data Engineer" required/>
          <Field label="Location" value={form.location} onChange={set("location")} placeholder="London / Remote"/>
          <Field label="Source" value={form.source} onChange={set("source")} as="select" options={APPLICATION_SOURCES}/>
          <Field label="Date Applied" value={form.dateApplied} onChange={set("dateApplied")} type="date" required/>
          <Field label="Status" value={form.status} onChange={set("status")} as="select" options={Object.keys(STATUS_CONFIG)}/>
          <Field label="Interview Stage" value={form.interviewStage} onChange={set("interviewStage")} as="select" options={INTERVIEW_STAGES}/>
          <Field label="Interview Date" value={form.interviewDate} onChange={set("interviewDate")} type="date"/>
          <Field label="Salary" value={form.salary} onChange={set("salary")} placeholder="e.g. £55k–£65k"/>
          <Field label="Job URL" value={form.jobUrl} onChange={set("jobUrl")} placeholder="https://..."/>
          <Field label="Follow-Up Date" value={form.followUpDate} onChange={set("followUpDate")} type="date"/>
          <Field label="Follow-Up Note" value={form.followUpNote} onChange={set("followUpNote")} placeholder="What should you mention next?"/>

          {/* Hiring Manager — inline availability dropdown */}
          <div className="field">
            <label className="field__label" htmlFor="hm-name">Hiring Manager</label>
            <div className="field__split">
              <select className="field__control" aria-label="Hiring manager availability" value={form.hmAvailable?"available":"na"}
                onChange={e=>{const avail=e.target.value==="available";setForm(p=>({...p,hmAvailable:avail,hiringManager:avail?(p.hiringManager==="Not Available"?"":p.hiringManager):"Not Available"}));}}>
                <option value="available">Known</option>
                <option value="na">N/A</option>
              </select>
              <input id="hm-name" className="field__control" value={form.hmAvailable?form.hiringManager:""} onChange={e=>set("hiringManager")(e.target.value)}
                placeholder={form.hmAvailable?"e.g. Sarah Jones":"Not available"}
                disabled={!form.hmAvailable}/>
            </div>
          </div>

          {/* HM LinkedIn — inline availability dropdown */}
          <div className="field">
            <label className="field__label" htmlFor="hm-linkedin">HM LinkedIn</label>
            <div className="field__split">
              <select className="field__control" aria-label="Hiring manager LinkedIn availability" value={form.hmLinkedInAvailable?"available":"na"}
                onChange={e=>{const avail=e.target.value==="available";setForm(p=>({...p,hmLinkedInAvailable:avail,hmLinkedIn:avail?p.hmLinkedIn:""}));}}>
                <option value="available">Available</option>
                <option value="na">N/A</option>
              </select>
              <input id="hm-linkedin" className="field__control" value={form.hmLinkedInAvailable?form.hmLinkedIn:""} onChange={e=>set("hmLinkedIn")(e.target.value)}
                placeholder={form.hmLinkedInAvailable?"https://linkedin.com/in/...":"Not available"}
                disabled={!form.hmLinkedInAvailable}/>
            </div>
          </div>
        </div>
        {form.status === SECURED_STATUS && (
          <div className="employment-panel" role="group" aria-label="Employment">
            <p className="employment-panel__title"><span aria-hidden="true">🏆 </span>Employment</p>
            <div className="form-grid">
              <Field label="Start Date" value={form.startDate} onChange={set("startDate")} type="date" required/>
              <div className="field">
                <span className="field__label">Still working there?</span>
                <label className="field__check">
                  <input type="checkbox" checked={!form.endDate}
                    onChange={e=>setForm(p=>({...p,endDate:e.target.checked?"":today}))}/>
                  Yes, this is my current job
                </label>
              </div>
              {form.endDate && <Field label="Finish Date" value={form.endDate} onChange={set("endDate")} type="date"/>}
              {form.startDate && form.startDate <= today && (
                <div className="field">
                  <span className="field__label">Time Worked</span>
                  <div className="field__check">{formatTenure(tenureDays(form, today))}</div>
                </div>
              )}
            </div>
          </div>
        )}
        <Field label="Notes" value={form.notes} onChange={set("notes")} as="textarea" placeholder="Interview feedback, key contacts, how you found the role…" rows={3}/>
        {duplicates.length > 0 && (
          <p className="form-notice" role="status">
            <span aria-hidden="true">👀 </span>
            You already have {duplicates.length} application{duplicates.length !== 1 ? "s" : ""} at {duplicates[0].app.company}
            {duplicates.some(d => d.sameRole) ? ", including this role" : ""}:{" "}
            {duplicates.slice(0, 3).map(d => `${d.app.role} (${d.app.status}, applied ${formatDate(d.app.dateApplied)})`).join("; ")}
            {duplicates.length > 3 ? "…" : ""}
          </p>
        )}
        {formError && (
          <p className="form-error" role="alert">
            <span aria-hidden="true">⚠️ </span>{formError}
          </p>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="modal-button modal-button--neutral" onClick={onClose}>Cancel</button>
        <button type="submit" className="modal-button modal-button--primary">{app ? "Save Changes" : "Add Application"}</button>
      </div>
    </form>
  );
}
