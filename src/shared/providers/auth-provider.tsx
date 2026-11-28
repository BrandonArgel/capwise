"use client";

import type React from "react";
import { createContext } from "react";

const AuthContext = createContext<boolean>(false);

export function AuthProvider({
  children,
  isAuthenticated,
}: {
  children: React.ReactNode;
  isAuthenticated: boolean;
}) {
  return (
    <AuthContext.Provider value={isAuthenticated}>
      {children}
    </AuthContext.Provider>
  );
}
