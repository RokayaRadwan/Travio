import { Link } from "react-router-dom";
import "./Button.css";

// Pill button. variant: "primary" (ink), "outline", "sun" (on dark panels), "ghost".
// size: "sm" | "md" | "lg". `block` = full width.
function classes({ variant = "primary", size = "md", block, className }) {
  return ["btn", `btn--${variant}`, `btn--${size}`, block && "btn--block", className].filter(Boolean).join(" ");
}

export function Button({ variant, size, block, className, type = "button", ...props }) {
  return <button type={type} className={classes({ variant, size, block, className })} {...props} />;
}

export function ButtonLink({ variant, size, block, className, ...props }) {
  return <Link className={classes({ variant, size, block, className })} {...props} />;
}
