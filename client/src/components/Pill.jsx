import "./Pill.css";

// tone: "ink" (role), "white", "teal" (Approved/Settled), "warn" (Voting), "coral" (counts).
export default function Pill({ tone = "ink", className, ...props }) {
  return <span className={["pill", `pill--${tone}`, className].filter(Boolean).join(" ")} {...props} />;
}
