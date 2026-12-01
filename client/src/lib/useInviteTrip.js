import { useEffect, useState } from "react";
import { api } from "../api";

// When the visitor came from an invite link (?next=/join/<token>), returns the
// trip name so the auth pages can say "You're joining …". Otherwise null.
export default function useInviteTrip(next) {
  const token = /^\/join\/([\w-]+)$/.exec(next || "")?.[1];
  const [tripName, setTripName] = useState(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api(`/invitations/${token}`)
      .then((data) => !cancelled && data.invitation.status === "valid" && setTripName(data.invitation.trip.name))
      .catch(() => {});
    return () => { cancelled = true; };
  }, [token]);

  return token ? tripName : null;
}
