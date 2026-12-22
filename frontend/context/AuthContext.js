"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi, tokens } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!tokens.get()) {
      setReady(true);
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => tokens.clear())
      .finally(() => setReady(true));
  }, []);

  const startSession = useCallback((res) => {
    tokens.set({ access: res.access, refresh: res.refresh });
    setUser(res.user);
    return res;
  }, []);

  const login = useCallback(async (email, password) => startSession(await authApi.login(email, password)), [startSession]);
  const register = useCallback(async (body) => startSession(await authApi.register(body)), [startSession]);
  const resetPassword = useCallback(async (uid, token, password) => startSession(await authApi.reset(uid, token, password)), [startSession]);

  const updateProfile = useCallback(async (patch) => {
    const u = await authApi.updateMe(patch);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback((to = "/") => {
    setLeaving(true);
    tokens.clear();
    setUser(null);
    window.location.assign(typeof to === "string" ? to : "/");
  }, []);

  return (
    <AuthContext.Provider value={{ user, ready, leaving, login, register, resetPassword, updateProfile, logout }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export const isPartner = (user) => !!user?.account_type && user.account_type !== "customer";

export const homeFor = (user) => (isPartner(user) ? "/partner" : "/dashboard");
