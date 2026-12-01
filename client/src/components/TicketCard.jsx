import { Link } from "react-router-dom";
import { bandFor } from "../lib/bands.jsx";
import Pill from "./Pill.jsx";
import ProgressBar from "./ProgressBar.jsx";
import "./TicketCard.css";

// Trip "boarding pass": tinted band with city code and role pill, title and
// dates, a tear line, then members and (if the trip has one) the budget bar.
// Rendered as a link when `to` is given.
export default function TicketCard({ to, tripId, code, role, title, dates, members, budget, footer, headingLevel = 3 }) {
  const band = bandFor(tripId);
  const Heading = `h${headingLevel}`;
  const Root = to ? Link : "div";

  return (
    <Root to={to} className={`ticket${to ? " ticket--link" : ""}`}>
      <div className="ticket__band" style={{ background: band.tint }}>
        <span className="ticket__code" aria-hidden="true">{code}</span>
        {role && <Pill tone={role === "organizer" ? "ink" : "white"}>{role === "organizer" ? "Organizer" : "Participant"}</Pill>}
        <svg className="ticket__skyline" viewBox="0 0 300 50" aria-hidden="true" focusable="false">{band.skyline}</svg>
      </div>
      <div className="ticket__body">
        <Heading className="ticket__title">{title}</Heading>
        <div className="ticket__dates">{dates}</div>
      </div>
      <div className="ticket__tear" aria-hidden="true" />
      <div className="ticket__foot">
        {footer ?? (
          <>
            <div className="ticket__foot-row">
              <span className="ticket__meta">{members} {members === 1 ? "member" : "members"}</span>
              {budget && <span className="ticket__budget">EGP {(budget.spent / 100).toLocaleString()} / {(budget.total / 100).toLocaleString()}</span>}
            </div>
            {budget && <ProgressBar value={budget.spent} max={budget.total} label="Budget spent" />}
          </>
        )}
      </div>
    </Root>
  );
}
