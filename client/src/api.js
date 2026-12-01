// Small wrapper around fetch for the Travio API.
// The session cookie is sent automatically (same origin via the Vite proxy).
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || "Something went wrong. Please try again.");
    this.status = status;
    this.fields = body?.fields || {};
  }
}

export async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

// Dates come back as ISO strings at UTC midnight; show them without shifting a day.
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
