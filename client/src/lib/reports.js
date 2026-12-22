// UC-30 report reasons, matching REPORT_REASONS in server/src/lib/validate.js.
export const REPORT_REASONS = [
  { id: "harassment", label: "Harassment or threats" },
  { id: "spam", label: "Spam or scams" },
  { id: "inappropriate", label: "Inappropriate content" },
  { id: "other", label: "Something else" },
];

export const reasonLabel = (id) => REPORT_REASONS.find((r) => r.id === id)?.label ?? id;
