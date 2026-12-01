import { createContext, useContext } from "react";

export const ToastContext = createContext(() => {});

// const toast = useToast(); toast("Activity added");
export function useToast() {
  return useContext(ToastContext);
}
