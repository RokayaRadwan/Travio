import { useEffect } from "react";

// Sets the browser tab title, so screen-reader users hear which page loaded.
export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Travio` : "Travio";
  }, [title]);
}
