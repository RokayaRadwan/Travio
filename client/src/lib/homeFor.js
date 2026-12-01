// Where to go after logging in: admins only use the admin area (UC-29 to UC-31),
// and everyone else never lands there.
export default function homeFor(user, next = "/") {
  if (user?.role === "admin") return next.startsWith("/admin") ? next : "/admin";
  return next.startsWith("/admin") ? "/" : next;
}
