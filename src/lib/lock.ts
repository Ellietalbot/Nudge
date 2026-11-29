import { createContext, useContext } from "react";

// Lets screens inside Grown-ups lock it again.
export const LockContext = createContext<() => void>(() => {});

export function useLock() {
  return useContext(LockContext);
}
