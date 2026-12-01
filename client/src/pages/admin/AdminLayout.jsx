// Separate layout for the system administrator (Admin.dc.html): ink sidebar
// with the sections of the admin page, and the account box with Log out.
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../authContext";
import { Avatar } from "../../components/Avatar.jsx";
import Icon from "../../components/Icon.jsx";
import Logo from "../../components/Logo.jsx";
import "./Admin.css";

const SECTIONS = [
  { id: "health", label: "System health" },
  { id: "users", label: "Users" },
  // Reports (UC-30) wait for open question 3: where reports come from.
];

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="admin">
      <aside className="admin-side on-dark">
        <div className="admin-side__brand">
          <Logo to="/admin" inverse size={32} />
          <span className="admin-side__tag">Admin</span>
        </div>
        <nav className="admin-side__nav" aria-label="Admin sections">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="admin-side__link">{s.label}</a>
          ))}
        </nav>
        <div className="admin-side__user">
          <Avatar name={user.name} size={36} label={false} />
          <div className="admin-side__who">
            <div className="admin-side__name">{user.name}</div>
            <div className="admin-side__email">{user.email}</div>
          </div>
          <button type="button" className="admin-side__logout" onClick={handleLogout} aria-label="Log out">
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
