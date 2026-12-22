import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon.jsx";
import "./Dialog.css";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Centred modal on desktop (max 520px), bottom sheet on phones (Overlays.dc.html).
// Focus moves into the dialog and stays there, Esc closes it, and focus goes
// back to whatever opened it. Render it only while it's open.
// variant="drawer": a panel on the right on desktop, full screen on phones.
export default function Dialog({ labelledBy, onClose, role = "dialog", wide = false, variant, className, children }) {
  const panel = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const opener = document.activeElement;
    const node = panel.current;
    const first = node.querySelector("[data-autofocus]") || node.querySelector(FOCUSABLE) || node;
    first.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";

    function onKey(e) {
      // An open suggestion list (DestinationField) closes itself on Escape, not the dialog.
      if (e.key === "Escape" && e.target.getAttribute?.("aria-expanded") === "true") return;
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current?.();
      } else if (e.key === "Tab") {
        const items = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (items.length === 0) return e.preventDefault();
        const firstItem = items[0];
        const lastItem = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstItem) { e.preventDefault(); lastItem.focus(); }
        else if (!e.shiftKey && document.activeElement === lastItem) { e.preventDefault(); firstItem.focus(); }
      }
    }
    node.addEventListener("keydown", onKey);
    return () => {
      node.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      if (opener && typeof opener.focus === "function") opener.focus();
    };
  }, []);

  return createPortal(
    <div className={`dialog-backdrop${variant === "drawer" ? " dialog-backdrop--drawer" : ""}`} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div
        ref={panel}
        className={["dialog", wide && "dialog--wide", variant === "drawer" && "dialog--drawer", className].filter(Boolean).join(" ")}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function DialogHeader({ id, title, onClose }) {
  return (
    <div className="dialog__head">
      <h2 id={id} className="dialog__title">{title}</h2>
      {onClose && (
        <button type="button" className="dialog__close" onClick={onClose} aria-label="Close">
          <Icon name="close" size={18} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}
