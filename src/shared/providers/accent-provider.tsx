"use client";

import type React from "react";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from "react";
import {
  ACCENT_COLOR_COOKIE,
  type AccentColor,
  DEFAULT_ACCENT_COLOR,
  isAccentColor,
} from "@/shared/config/colors";

interface AccentContextValue {
  color: AccentColor;
  setColor: (color: AccentColor) => void;
}

const AccentContext = createContext<AccentContextValue | undefined>(undefined);

function readStoredAccentColor(): AccentColor | null {
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${ACCENT_COLOR_COOKIE}=([^;]*)`),
    );
    const cookieValue = match?.[1] ? decodeURIComponent(match[1]) : null;
    if (isAccentColor(cookieValue)) {
      return cookieValue;
    }

    const localValue = window.localStorage.getItem(ACCENT_COLOR_COOKIE);
    if (isAccentColor(localValue)) {
      return localValue;
    }
  } catch {
    // Ignore storage access errors in restricted browser contexts.
  }
  return null;
}

export function AccentProvider({
  children,
  initialColor = DEFAULT_ACCENT_COLOR,
}: {
  children: React.ReactNode;
  initialColor?: AccentColor;
}) {
  const [color, setColorState] = useState<AccentColor>(initialColor);

  useLayoutEffect(() => {
    const resolved = readStoredAccentColor() ?? initialColor;
    document.documentElement.setAttribute("data-color", resolved);
    setColorState(resolved);
  }, [initialColor]);

  const setColor = useCallback((next: AccentColor) => {
    setColorState(next);
    document.documentElement.setAttribute("data-color", next);

    try {
      window.localStorage.setItem(ACCENT_COLOR_COOKIE, next);
    } catch {
      // Ignore storage access errors.
    }

    if ("cookieStore" in window) {
      void window.cookieStore.set({
        name: ACCENT_COLOR_COOKIE,
        value: next,
        path: "/",
        expires: Date.now() + 31_536_000_000,
        sameSite: "lax",
      });
    }
  }, []);

  return (
    <AccentContext.Provider value={{ color, setColor }}>
      {children}
    </AccentContext.Provider>
  );
}

export function useAccent(): AccentContextValue {
  const context = useContext(AccentContext);
  if (!context) {
    throw new Error(
      "useAccent must be used within an AccentProvider. Make sure AccentProvider is rendered inside AppProvider.",
    );
  }
  return context;
}
