// Side menu of My trips and Settings (MyTrips.dc.html). `active`: "trips" | "settings".
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../authContext";
import { Avatar } from "./Avatar.jsx";
import Icon from "./Icon.jsx";
import Logo from "./Logo.jsx";
import "../pages/Home.css";

// Balances across trips is not part of the final version: each trip's
// balances are on its Expenses tab (UC-25).
// A page listing your invitations isn't built, so it shows as "Soon".
const LINKS = [
  { id: "trips", to: "/", label: "My trips", icon: "plane" },
  { id: "invitations", label: "Invitations", icon: "mail", soon: true },
  { id: "settings", to: "/settings", label: "Settings", icon: "settings" },
];

export default function HomeSidebar({ active }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <aside className="home-side">
      <div className="home-side__logo"><Logo size={32} /></div>
      <nav className="home-side__nav" aria-label="Main">
        {LINKS.map((link) => link.soon ? (
          <span key={link.id} className="home-side__link home-side__link--soon" aria-disabled="true">
            <Icon name={link.icon} />{link.label}<span className="home-side__soon">Soon</span>
          </span>
        ) : (
          <Link key={link.id} to={link.to}
            className={`home-side__link${link.id === active ? " home-side__link--active" : ""}`}
            aria-current={link.id === active ? "page" : undefined}>
            <Icon name={link.icon} />{link.label}
          </Link>
        ))}
      </nav>
      <div className="home-side__user">
        <Avatar name={user.name} size={38} label={false} />
        <div className="home-side__who">
          <div className="home-side__name">{user.name}</div>
          <div className="home-side__email">{user.email}</div>
        </div>
        <button type="button" className="home-side__logout" onClick={handleLogout} aria-label="Log out">
          <Icon name="logout" size={18} />
        </button>
      </div>
    </aside>
  );
}
