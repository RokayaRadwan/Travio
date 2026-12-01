// Marketing page at "/" for visitors who aren't logged in (Main.dc.html).
// Static: the illustrations are the design's inline SVGs.
import { Avatar } from "../components/Avatar.jsx";
import { ButtonLink } from "../components/Button.jsx";
import Icon from "../components/Icon.jsx";
import Logo from "../components/Logo.jsx";
import Pill from "../components/Pill.jsx";
import ProgressBar from "../components/ProgressBar.jsx";
import useTitle from "../lib/useTitle";
import "./Landing.css";

const BUDGET = [
  { label: "Stay", value: 3200, color: "var(--teal)" },
  { label: "Food", value: 1600, color: "var(--sun)" },
  { label: "Transport", value: 960, color: "var(--coral)" },
  { label: "Tickets", value: 480, color: "var(--mint)" },
];

function Check({ children }) {
  return (
    <li className="landing__check">
      <Icon name="check" size={18} strokeWidth={2} color="var(--teal)" />
      {children}
    </li>
  );
}

function Tear() {
  return <div className="landing-pass__tear" aria-hidden="true" />;
}

export default function Landing() {
  useTitle("Plan group trips and split the bill");

  return (
    <div className="landing">
      <header className="landing__nav">
        <Logo />
        <nav className="landing__links" aria-label="Page sections">
          <a href="#features">Features</a>
          <a href="#splits">Splitting</a>
          <a href="#how">How it works</a>
        </nav>
        <div className="landing__auth">
          <ButtonLink to="/login" variant="ghost">Log in</ButtonLink>
          <ButtonLink to="/register">Get started</ButtonLink>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="landing__hero landing__wrap">
          <div className="landing__hero-copy">
            <div className="landing__eyebrow mono-label"><span className="landing__dot" aria-hidden="true" />Group travel, sorted</div>
            <h1 className="landing__title">Plan the trip together.<br /><span className="landing__accent">Split the bill</span> fairly.</h1>
            <p className="landing__lead">Travio puts your group's itinerary, budget and shared expenses in one place, so nobody has to keep the spreadsheet or chase people for money after the trip.</p>
            <div className="landing__ctas">
              <ButtonLink to="/register" size="lg">Start a trip <Icon name="arrowRight" size={18} strokeWidth={2} /></ButtonLink>
              <ButtonLink to="/login" size="lg" variant="outline">I have an invite link</ButtonLink>
            </div>
            <ul className="landing__checks">
              <Check>Free for your group</Check>
              <Check>Join with one link</Check>
              <Check>Private to trip members</Check>
            </ul>
          </div>

          <div className="landing__hero-art">
            <div className="landing-pass">
              <svg viewBox="0 0 440 190" width="100%" style={{ display: "block" }} role="img" aria-label="Illustration of the Alexandria seafront with a citadel and the sun">
                <rect width="440" height="190" fill="#FFE3B8" />
                <circle cx="330" cy="70" r="38" fill="#FFC857" />
                <rect x="70" y="80" width="120" height="60" fill="#E8552F" />
                <rect x="110" y="52" width="40" height="30" fill="#E8552F" />
                <rect x="124" y="36" width="12" height="18" fill="#E8552F" />
                <rect x="80" y="70" width="14" height="12" fill="#E8552F" /><rect x="166" y="70" width="14" height="12" fill="#E8552F" />
                <rect x="122" y="104" width="16" height="36" rx="8" fill="#FFE3B8" />
                <path d="M0 140h440v50H0z" fill="#0F766E" />
                <path d="M0 150c30-8 50 8 80 0s50-8 80 0 50 8 80 0 50-8 80 0 50 8 80 0 40-6 40-6" fill="none" stroke="#7FD1C4" strokeWidth="4" />
                <path d="M0 170c30-8 50 8 80 0s50-8 80 0 50 8 80 0 50-8 80 0 50 8 80 0 40-6 40-6" fill="none" stroke="#7FD1C4" strokeWidth="4" opacity="0.6" />
              </svg>
              <div className="landing-pass__body">
                <div className="landing-pass__route">
                  <div><div className="landing-pass__k">FROM</div><div className="landing-pass__v">CAI</div></div>
                  <span className="landing-pass__dash" aria-hidden="true" />
                  <Icon name="plane" size={22} />
                  <span className="landing-pass__dash" aria-hidden="true" />
                  <div className="landing-pass__to"><div className="landing-pass__k">TO</div><div className="landing-pass__v">ALY</div></div>
                </div>
                <h3 className="landing-pass__title">Alexandria weekend</h3>
                <div className="landing-pass__meta">Thu 11 – Sat 13 Dec · 4 travellers</div>
                <div className="landing-pass__budget">
                  <div className="landing-pass__budget-row"><span>Budget</span><span>EGP 6,240 / 8,000</span></div>
                  <ProgressBar value={78} height={10} label="Example budget spent" />
                </div>
              </div>
              <Tear />
              <div className="landing-pass__foot">
                <div className="landing-pass__avatars" aria-hidden="true">
                  {["Mariam A", "Youssef S", "Nour K", "Fouad H"].map((n, i) => (
                    <Avatar key={n} name={n} index={[0, 2, 1, 3][i]} size={34} label={false} />
                  ))}
                </div>
                <div className="landing-pass__owed"><div>Nour owes you</div><b>EGP 360</b></div>
              </div>
            </div>

            <div className="landing-chip landing-chip--clash">
              <span className="landing-chip__icon"><Icon name="warning" size={16} strokeWidth={2} color="var(--coral-text)" /></span>
              <div><div className="landing-chip__title">Two plans at 14:00</div><div className="landing-chip__sub">Fish market overlaps Qaitbay</div></div>
            </div>
            <div className="landing-chip landing-chip--vote">
              <div className="landing-chip__title">Vote: Dinner at Kadoura</div>
              <div className="landing-chip__votes">
                <span /><span /><span /><span className="landing-chip__no" />
                <span className="landing-chip__count">3/4 yes</span>
              </div>
            </div>
          </div>
        </section>

        {/* Strip */}
        <section className="landing__strip" aria-label="What Travio covers">
          <div className="landing__wrap landing__strip-inner mono-label">
            {["Itinerary", "Budget", "Expense splitting", "Group votes", "Map", "Invite links"].map((item, i) => (
              <span key={item} className="landing__strip-item">
                {i > 0 && <span className="landing__star" aria-hidden="true">✦</span>}
                {item}
              </span>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="landing__wrap landing__features">
          <div className="landing__section-head">
            <h2 className="landing__h2">Everything the group chat was trying to do.</h2>
            <p className="landing__section-lead">Instead of a chat for plans, a notes app for the schedule and a calculator for the bill, Travio keeps it in one trip everyone can see.</p>
          </div>
          <div className="landing__feature-grid">
            <article className="landing-feature">
              <div className="landing-feature__kicker mono-label">01 · Itinerary</div>
              <h3 className="landing-feature__title">A day-by-day plan that catches clashes</h3>
              <p className="landing-feature__text">Add activities with times, places, notes and links. If two of them overlap, Travio warns you before you double-book the afternoon, and anyone can propose an idea for the group to vote on.</p>
              <div className="landing-feature__demo">
                <div className="landing-row"><span className="landing-row__time">10:00</span><span className="landing-row__name">Bibliotheca Alexandrina</span><span className="landing-row__end">2 h 30 min</span></div>
                <div className="landing-row landing-row--clash"><span className="landing-row__time">14:00</span><span className="landing-row__name">Qaitbay Citadel</span><span className="landing-row__warn">Overlaps</span></div>
                <div className="landing-row landing-row--clash"><span className="landing-row__time">14:30</span><span className="landing-row__name">Fish market lunch</span><span className="landing-row__warn">Overlaps</span></div>
              </div>
            </article>

            <article className="landing-feature">
              <div className="landing-feature__kicker mono-label">02 · Budget</div>
              <h3 className="landing-feature__title">Know what's left before you order dessert</h3>
              <p className="landing-feature__text">Set one budget for the trip and log spending by category. Everyone gets a heads-up as you get close to the limit.</p>
              <div className="landing-feature__demo landing-feature__demo--budget">
                <ProgressBar segments={BUDGET} max={8000} height={14} label="Example budget by category" />
                <ul className="landing-legend">
                  {BUDGET.map((b) => (
                    <li key={b.label}><i style={{ background: b.color }} aria-hidden="true" />{b.label} · EGP {b.value.toLocaleString()}</li>
                  ))}
                </ul>
                <div className="landing-feature__strong">EGP 1,760 left of 8,000</div>
              </div>
            </article>

            <article className="landing-feature">
              <div className="landing-feature__kicker mono-label">03 · Decisions</div>
              <h3 className="landing-feature__title">Suggest, vote, decide</h3>
              <p className="landing-feature__text">Anyone can suggest a hotel, restaurant or activity. The group votes and comments, and the organizer makes the final call.</p>
              <div className="landing-feature__demo">
                <div className="landing-row"><span className="landing-row__name">Sunset boat ride</span><span className="landing-row__votes">▲ 4</span><Pill tone="teal">Approved</Pill></div>
                <div className="landing-row"><span className="landing-row__name">Montaza gardens picnic</span><span className="landing-row__votes">▲ 2</span><Pill tone="warn">Voting</Pill></div>
              </div>
            </article>

            <article className="landing-feature">
              <div className="landing-feature__kicker mono-label">04 · Map</div>
              <h3 className="landing-feature__title">See the whole plan on a map</h3>
              <p className="landing-feature__text">Pin every stop, group nearby activities on the same day and open directions straight from the plan.</p>
              <svg viewBox="0 0 460 150" width="100%" className="landing-feature__map" role="img" aria-label="Map sketch with three pinned stops joined by a route">
                <path d="M0 110c80-20 140 10 220-10s150-40 240-20v70H0z" fill="#9ED8CC" />
                <path d="M70 60 C150 30, 220 100, 300 70 S 400 40, 410 50" fill="none" stroke="#10252B" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
                <circle cx="70" cy="60" r="12" fill="#E8552F" /><circle cx="300" cy="70" r="12" fill="#10252B" /><circle cx="410" cy="50" r="12" fill="#FFC857" />
                <text x="70" y="65" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFF" fontFamily="Inter">1</text>
                <text x="300" y="75" textAnchor="middle" fontSize="12" fontWeight="700" fill="#FFF" fontFamily="Inter">2</text>
                <text x="410" y="55" textAnchor="middle" fontSize="12" fontWeight="700" fill="#10252B" fontFamily="Inter">3</text>
              </svg>
            </article>
          </div>
        </section>

        {/* Fair splits */}
        <section id="splits" className="landing__wrap landing__splits-wrap">
          <div className="landing__splits">
            <div className="landing__splits-copy">
              <div className="mono-label landing__splits-kicker">Fair splits</div>
              <h2 className="landing__h2 landing__h2--splits">Down to the last piastre.</h2>
              <p className="landing__splits-text">Record who paid, split equally or by custom amounts, and log repayments. Travio keeps a running balance of who owes whom, so settling up takes one look.</p>
            </div>
            <div className="landing-split">
              <div className="landing-split__head">
                <div><div className="landing-split__name">Hotel, 2 nights</div><div className="landing-split__meta">Paid by Ahmed · split 5 ways</div></div>
                <div className="landing-split__amount">EGP 5,000</div>
              </div>
              <div className="landing-split__rule" aria-hidden="true" />
              <dl className="landing-split__math">
                <div><dt>Each share</dt><dd>5,000 ÷ 5 = 1,000</dd></div>
                <div><dt>Ahmed's own share</dt><dd>1,000</dd></div>
                <div className="landing-split__total"><dt>Owed to Ahmed</dt><dd>4,000</dd></div>
              </dl>
              <ul className="landing-split__people">
                <li>Sara → Ahmed <b>EGP 1,000</b></li>
                <li>Omar → Ahmed <b>EGP 1,000</b></li>
                <li className="landing-split__settled">Laila → Ahmed <b>Settled ✓</b></li>
                <li>Karim → Ahmed <b>EGP 1,000</b></li>
              </ul>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="landing__wrap landing__how">
          <h2 className="landing__h2 landing__h2--center">Three steps to wheels up</h2>
          <ol className="landing__steps">
            <li className="landing-step">
              <span className="landing-step__n" aria-hidden="true">1</span>
              <h3 className="landing-step__title">Create a trip</h3>
              <p className="landing-step__text">Name it and set the destination and dates. You become its organizer.</p>
            </li>
            <li className="landing-step">
              <span className="landing-step__n" aria-hidden="true">2</span>
              <h3 className="landing-step__title">Share the invite link</h3>
              <p className="landing-step__text">Friends open the link, sign up and they're in. No hunting for usernames.</p>
            </li>
            <li className="landing-step">
              <span className="landing-step__n" aria-hidden="true">3</span>
              <h3 className="landing-step__title">Plan, spend, settle</h3>
              <p className="landing-step__text">Build the plan, log expenses as you go, and settle balances when you're home.</p>
            </li>
          </ol>
        </section>

        {/* CTA */}
        <section className="landing__wrap landing__cta-wrap">
          <div className="landing__cta on-dark">
            <h2 className="landing__cta-title">Your next trip starts with <span className="landing__sun">one link.</span></h2>
            <ButtonLink to="/register" variant="sun" size="lg">Create your first trip</ButtonLink>
          </div>
        </section>
      </main>

      <footer className="landing__footer">
        <div className="landing__wrap landing__footer-inner">
          <span><b className="landing__footer-brand">Travio</b> · Software Engineering course project</span>
          <span>Built by Fouad, Jana &amp; Rokaya</span>
        </div>
      </footer>
    </div>
  );
}
