import { Link } from "react-router-dom";
import { useAuth } from "../authContext";
import { Avatar } from "./Avatar.jsx";
import Icon from "./Icon.jsx";
import Logo from "./Logo.jsx";
import NotificationBell from "./NotificationBell.jsx";
import "./AppHeader.css";

// White top bar used by the trip, create-trip and join pages (Trip.dc.html).
export default function AppHeader({ back }) {
  const { user } = useAuth();
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <div className="app-header__left">
          <Logo size={32} />
          {back && (
            <Link to={back.to} className="app-header__back">
              <Icon name="chevronLeft" size={16} strokeWidth={2} />
              {back.label}
            </Link>
          )}
        </div>
        {user && (
          <div className="app-header__right">
            <NotificationBell />
            <Link to="/settings" className="app-header__me" aria-label="Settings">
              <Avatar name={user.name} size={38} label={false} />
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
