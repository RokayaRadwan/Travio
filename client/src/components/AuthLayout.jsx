import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";
import Logo from "./Logo.jsx";
import "./AuthLayout.css";

// Split layout from Login.dc.html: ink postcard panel + form column.
// The segmented control switches between /login and /register and keeps ?next=.
// mode: "login" | "register" | "reset" (forgot / reset password: no tab selected).
export default function AuthLayout({ mode, next, title, subtitle, chip, children }) {
  const query = next && next !== "/" ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="auth">
      <aside className="auth__panel on-dark">
        <Logo inverse />

        <div className="auth__postcards">
          <figure className="auth__postcard auth__postcard--ist">
            <svg viewBox="0 0 240 150" width="100%" role="img" aria-label="Postcard illustration of domes and minarets at sunset">
              <rect width="240" height="150" fill="#FFB199" />
              <circle cx="180" cy="50" r="24" fill="#FFC857" />
              <path d="M40 110a40 40 0 0 1 80 0z" fill="#10252B" />
              <rect x="40" y="108" width="80" height="42" fill="#10252B" />
              <rect x="24" y="50" width="8" height="100" fill="#10252B" /><path d="M24 50l4-14 4 14z" fill="#10252B" />
              <rect x="128" y="62" width="8" height="88" fill="#10252B" /><path d="M128 62l4-14 4 14z" fill="#10252B" />
              <path d="M140 124a24 24 0 0 1 48 0v26h-48z" fill="#3D5257" />
            </svg>
            <figcaption><span>IST</span><span>5 DAYS</span></figcaption>
          </figure>
          <figure className="auth__postcard auth__postcard--dab">
            <svg viewBox="0 0 200 130" width="100%" role="img" aria-label="Postcard illustration of a Red Sea beach with mountains">
              <rect width="200" height="130" fill="#C9E8F5" />
              <path d="M0 80 50 30l30 30 30-40 40 50 50-20v60H0z" fill="#E8A87C" />
              <rect y="80" width="200" height="50" fill="#0F766E" />
              <path d="M0 110h200v20H0z" fill="#FFE3B8" />
            </svg>
            <figcaption><span>DAB</span><span>4 DAYS</span></figcaption>
          </figure>
        </div>

        <div>
          <h2 className="auth__headline">Every trip your group is planning, in one place.</h2>
          <p className="auth__panel-text">Log in to see your trips, accept invitations and check who owes whom.</p>
        </div>
      </aside>

      <main className="auth__main">
        <div className="auth__box">
          <nav className="auth__switch" aria-label="Log in or create an account">
            <Link to={`/login${query}`} className="auth__switch-link" aria-current={mode === "login" ? "page" : undefined}>Log in</Link>
            <Link to={`/register${query}`} className="auth__switch-link" aria-current={mode === "register" ? "page" : undefined}>Create account</Link>
          </nav>

          {chip && (
            <div className="auth__chip">
              <Icon name="link" size={14} strokeWidth={2} />
              {chip}
            </div>
          )}
          <h1 className={`auth__title${chip ? " auth__title--after-chip" : ""}`}>{title}</h1>
          <p className="auth__subtitle">{subtitle}</p>

          {children}

          {mode !== "reset" && (
            <div className="auth__invite">
              <span className="auth__invite-icon"><Icon name="link" size={20} strokeWidth={2} color="#8A3412" /></span>
              <p><b>Got an invite link?</b> Open it and you'll join the trip right after you log in or sign up.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
