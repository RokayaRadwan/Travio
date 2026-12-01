import { useCallback, useEffect, useState } from "react";
import { ToastContext } from "../lib/toastContext";
import Icon from "./Icon.jsx";
import "./Toast.css";

// One toast at a time, bottom-centre, gone after 4 seconds (Overlays.dc.html).
// The live region stays mounted so screen readers announce each new message.
export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null); // { text, key }

  const show = useCallback((text) => setToast({ text, key: Date.now() }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <div key={toast.key} className="toast">
            <Icon name="check" size={18} strokeWidth={2.4} color="var(--mint)" />
            {toast.text}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
