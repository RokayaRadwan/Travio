import "./Field.css";

// Label above input. Pass `as="textarea"` for multi-line. Errors and hints are
// linked to the input with aria-describedby so screen readers announce them.
export default function Field({ id, label, error, hint, as: Tag = "input", aside, icon, className, ...inputProps }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={["field", className].filter(Boolean).join(" ")}>
      <div className="field__top">
        <label htmlFor={id} className="field__label">{label}</label>
        {aside}
      </div>
      {icon ? (
        <div className="field__control">
          <span className="field__icon" aria-hidden="true">{icon}</span>
          <Tag id={id} className="field__input field__input--icon" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...inputProps} />
        </div>
      ) : (
        <Tag id={id} className="field__input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...inputProps} />
      )}
      {hint && <span id={hintId} className="field__hint">{hint}</span>}
      {error && <span id={errorId} className="field__error">{error}</span>}
    </div>
  );
}
