import { initials } from "../lib/format";
import "./Avatar.css";

const COLORS = ["var(--sun)", "var(--peach)", "var(--mint)", "var(--periwinkle)"];

// One person. `index` picks the colour (sun, peach, mint, periwinkle, repeating).
export function Avatar({ name, index = 0, size = 38, ring, label = true }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: COLORS[index % COLORS.length], borderColor: ring, fontSize: size < 36 ? 12 : 13 }}
      role={label ? "img" : undefined}
      aria-label={label ? name : undefined}
      aria-hidden={label ? undefined : "true"}
    >
      {initials(name)}
    </span>
  );
}

// Overlapping circles. `ring` = the parent's background colour.
export function AvatarStack({ names, max = 4, size = 40, ring = "var(--surface)" }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <div className="avatar-stack" role="img" aria-label={`Members: ${names.join(", ")}`}>
      {shown.map((name, i) => (
        <Avatar key={`${name}-${i}`} name={name} index={i} size={size} ring={ring} label={false} />
      ))}
      {extra > 0 && (
        <span className="avatar avatar--more" style={{ width: size, height: size, borderColor: ring }} aria-hidden="true">
          +{extra}
        </span>
      )}
    </div>
  );
}
