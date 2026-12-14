"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "moonys_noel_enabled";

interface NoelThemeContextValue {
  noelEnabled: boolean;
  hydrated: boolean;
  toggleNoel: () => void;
  setNoelEnabled: (next: boolean) => void;
}

const NoelThemeContext = createContext<NoelThemeContextValue>({
  noelEnabled: false,
  hydrated: false,
  toggleNoel: () => undefined,
  setNoelEnabled: () => undefined,
});

export function NoelThemeProvider({ children }: { children: React.ReactNode }) {
  const [noelEnabled, setNoelEnabledState] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "true") {
        setNoelEnabledState(true);
      } else if (saved === "false") {
        setNoelEnabledState(false);
      } else {
        const prefersReduced =
          typeof window.matchMedia === "function" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        setNoelEnabledState(!prefersReduced);
      }
    } catch {
      setNoelEnabledState(true);
    } finally {
      setHydrated(true);
    }
  }, []);

  const setNoelEnabled = useCallback((next: boolean) => {
    setNoelEnabledState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "true" : "false");
    } catch {
      // Ignore storage quota / iframe restrictions
    }
  }, []);

  const toggleNoel = useCallback(() => {
    setNoelEnabledState((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "true" : "false");
      } catch {
        // Ignore storage quota / iframe restrictions
      }
      return next;
    });
  }, []);

  return (
    <NoelThemeContext.Provider value={{ noelEnabled, hydrated, toggleNoel, setNoelEnabled }}>
      {children}
    </NoelThemeContext.Provider>
  );
}

export function useNoelTheme(): NoelThemeContextValue {
  return useContext(NoelThemeContext);
}
