// Money helpers for the client. The API works in Int piastres (EGP 15.50 = 1550);
// these convert to and from what people type and read.

export const CATEGORIES = [
  { id: "accommodation", label: "Accommodation" },
  { id: "food", label: "Food" },
  { id: "transport", label: "Transport" },
  { id: "entertainment", label: "Entertainment" },
  { id: "other", label: "Other" },
];

export const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? "Whole trip";

/** "1,500.50" -> 150050. Returns null if it isn't a valid amount. */
export function toPiastres(value) {
  const text = String(value ?? "").trim().replace(/,/g, "");
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
}

/** 150050 -> "EGP 1,500.50" */
export function formatEGP(piastres) {
  const sign = piastres < 0 ? "-" : "";
  const abs = Math.abs(piastres);
  return `${sign}EGP ${Math.floor(abs / 100).toLocaleString("en-US")}.${String(abs % 100).padStart(2, "0")}`;
}

/** 150050 -> "1500.50", for filling an input. */
export const toInput = (piastres) => `${Math.floor(piastres / 100)}.${String(piastres % 100).padStart(2, "0")}`;

/** Same rule as the server: leftover piastres go to the first members. */
export function equalShares(total, count) {
  if (!count) return [];
  const base = Math.floor(total / count);
  return Array.from({ length: count }, (_, i) => base + (i < total % count ? 1 : 0));
}

/** Today's date as yyyy-mm-dd in local time, for a date input. */
export function todayInput() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
