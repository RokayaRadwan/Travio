// Small wrapper around fetch for the Travio API.
// The session cookie is sent automatically (same origin via the Vite proxy).
// `body` is sent as JSON, or as it is when it's a FormData (a file upload).
export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error || "Something went wrong. Please try again.");
    this.status = status;
    this.fields = body?.fields || {};
  }
}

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
  // An admin suspended this account (UC-29): the server ended the session.
  // Send the person to the login page with an explanation.
  if (res.status === 401 && data?.suspended && !path.startsWith("/auth/")) {
    window.location.assign("/login?suspended=1");
  }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}
