"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Role } from "@/lib/domain/types";

const ROLES: readonly Role[] = ["exchange", "mine", "lab", "border", "buyer"];
const KEY = "black-ledger:role";

interface RoleState {
  role: Role;
  setRole: (r: Role) => void;
}

const RoleContext = createContext<RoleState | null>(null);

export function RoleProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("buyer");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && (ROLES as readonly string[]).includes(saved)) setRoleState(saved as Role);
    } catch {
      // storage unavailable: keep the default
    }
  }, []);

  const setRole = (r: Role) => {
    setRoleState(r);
    try {
      localStorage.setItem(KEY, r);
    } catch {
      // ignore
    }
  };

  return <RoleContext.Provider value={{ role, setRole }}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleState {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used inside RoleProvider");
  return ctx;
}

export { ROLES };
