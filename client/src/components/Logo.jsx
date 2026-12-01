import { Link } from "react-router-dom";
import "./Logo.css";

// 36px rounded-square tile, coral swoosh, sun dot + "Travio".
// `inverse` = white tile for dark panels.
export default function Logo({ to = "/", inverse = false, size = 36 }) {
  return (
    <Link to={to} className={`logo${inverse ? " logo--inverse" : ""}`} style={{ "--logo-size": `${size}px` }}>
      <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
        <rect width="36" height="36" rx="10" fill={inverse ? "#FFFFFF" : "#10252B"} />
        <path d="M9 22c5-1 9-4 13-10l2 2c-3 6-7 9-13 11z" fill="#E8552F" />
        <circle cx="25" cy="11" r="3" fill="#FFC857" />
      </svg>
      <span className="logo__word">Travio</span>
    </Link>
  );
}
