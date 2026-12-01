import { useToast } from "../lib/toastContext";
import { Button } from "./Button.jsx";
import "./CopyLink.css";

// Dashed box with a link in mono and a Copy button (invite links).
export default function CopyLink({ link, label = "Invite link" }) {
  const toast = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      toast("Invite link copied");
    } catch {
      toast("Couldn't copy. Select the link and copy it yourself.");
    }
  }

  return (
    <div className="copy-link">
      <input className="copy-link__text" value={link.replace(/^https?:\/\//, "")} readOnly aria-label={label}
        onFocus={(e) => e.target.select()} />
      <Button size="sm" className="copy-link__btn" onClick={copy}>Copy</Button>
    </div>
  );
}
