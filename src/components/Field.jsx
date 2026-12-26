import { useId } from "react";

export default function Field({ id, label, value, onChange, type = "text", placeholder, required, as, options, rows }) {
  // The generated id ties <label> to its control, which the previous markup
  // never did — the label was purely visual and announced nothing.
  const reactId = useId();
  const controlId = id || `field-${reactId}`;
  const common = {
    id: controlId,
    className: "field__control",
    value,
    onChange: e => onChange(e.target.value),
    required,
  };
  return (
    <div className="field">
      <label className="field__label" htmlFor={controlId}>
        {label}{required && <span className="field__required" aria-hidden="true"> *</span>}
      </label>
      {as === "select" ? (
        <select {...common}>
          {options.map(o => <option key={o} value={o}>{o || "— None —"}</option>)}
        </select>
      ) : as === "textarea" ? (
        <textarea {...common} placeholder={placeholder} rows={rows || 3} />
      ) : (
        <input {...common} type={type} placeholder={placeholder} />
      )}
    </div>
  );
}
