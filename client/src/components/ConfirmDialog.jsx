import { useId } from "react";
import { Button } from "./Button.jsx";
import Dialog from "./Dialog.jsx";
import Icon from "./Icon.jsx";

// Destructive confirm (Overlays.dc.html: remove member, delete activity).
// Coral primary button; Cancel gets focus first so Enter doesn't destroy anything.
export default function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel, busy, icon, error }) {
  const id = useId();
  return (
    <Dialog labelledBy={id} onClose={busy ? undefined : onCancel} role="alertdialog">
      {icon && <span className="dialog__icon"><Icon name={icon} size={24} strokeWidth={2} /></span>}
      <h2 id={id} className="dialog__title">{title}</h2>
      {children && <p className="dialog__text">{children}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      <div className="dialog__actions">
        <Button variant="danger" onClick={onConfirm} disabled={busy}>{busy ? "Working…" : confirmLabel}</Button>
        <Button variant="outline" onClick={onCancel} disabled={busy} data-autofocus>Cancel</Button>
      </div>
    </Dialog>
  );
}
