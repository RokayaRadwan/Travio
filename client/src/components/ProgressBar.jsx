import "./ProgressBar.css";

// Plain bar: `value` of `max`, teal fill. Budget variant: pass `segments`
// ([{ value, color, label }]) to split the fill by category with 3px gaps.
export default function ProgressBar({ value = 0, max = 100, segments, label, height = 8 }) {
  const pct = (v) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const total = segments ? segments.reduce((sum, s) => sum + s.value, 0) : value;

  return (
    <div
      className={`progress${segments ? " progress--segmented" : ""}`}
      style={{ height }}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(total, max)}
    >
      {segments ? (
        <>
          {segments.map((s) => <span key={s.label} className="progress__fill" style={{ width: pct(s.value), background: s.color }} />)}
          <span className="progress__rest" />
        </>
      ) : (
        <span className="progress__fill" style={{ width: pct(value) }} />
      )}
    </div>
  );
}
