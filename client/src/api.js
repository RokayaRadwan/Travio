// Small wrapper around fetch for the Travio API.
// The session cookie is sent automatically (same origin via the Vite proxy).
// `body` is sent as JSON, or as it is when it's a FormData (a file upload).
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || "Something went wrong. Please try again.");
    this.status = status;
    this.fields = body?.fields || {};
    this.suspended = Boolean(body?.suspended);
    this.outside = body?.outside; // PUT /trips/:id: plans on days the new dates leave out
  }
}

export const SESSION_ENDED = "travio:session-ended";

export async function api(path, { method = "GET", body } = {}) {
  const isForm = body instanceof FormData; // the browser sets its Content-Type
  const res = await fetch(`/api${path}`, {
    method,
    credentials: "include",
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: isForm ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  // The session ended: it expired, or an admin suspended the account (UC-29).
  // AuthProvider logs the person out and the login page says why. A wrong
  // password on the login form is a 401 too, but not a session ending.
  if (res.status === 401 && path !== "/auth/login") {
    window.dispatchEvent(new CustomEvent(SESSION_ENDED, { detail: { suspended: Boolean(data?.suspended) } }));
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}
