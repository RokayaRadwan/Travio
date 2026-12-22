import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

// { user, loading, ended, login, register, logout, updateUser }
// ended: why the session ended on its own, "expired" or "suspended", else null.
export function useAuth() {
  return useContext(AuthContext);
}
