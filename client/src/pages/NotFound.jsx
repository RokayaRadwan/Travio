import { ButtonLink } from "../components/Button.jsx";
import Logo from "../components/Logo.jsx";
import useTitle from "../lib/useTitle";
import "./NotFound.css";

export default function NotFound() {
  useTitle("Page not found");
  return (
    <main className="not-found">
      <Logo />
      <div className="not-found__code mono-label" aria-hidden="true">404 · Off the map</div>
      <h1 className="not-found__title">We couldn't find that page.</h1>
      <p className="not-found__text">The link may be old or mistyped.</p>
      <ButtonLink to="/">Go to my trips</ButtonLink>
    </main>
  );
}
