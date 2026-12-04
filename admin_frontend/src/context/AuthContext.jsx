import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { adminApi, getStoredToken, setStoredToken } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCurrentUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const res = await adminApi.auth.me();
      setUser(res.data);
    } catch {
      setStoredToken("");
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCurrentUser();

    const handleUnauthorized = () => {
      setStoredToken("");
      setUser(null);
    };
    window.addEventListener("rt-admin-unauthorized", handleUnauthorized);
    return () => window.removeEventListener("rt-admin-unauthorized", handleUnauthorized);
  }, [loadCurrentUser]);

  const login = async (identifier, password) => {
    const isEmail = identifier.includes("@");
    const payload = isEmail
      ? { email: identifier.trim(), password }
      : { mobile_number: identifier.trim(), password };

    const res = await adminApi.auth.login(payload);
    const { token, ...userData } = res.data;
    setStoredToken(token);
    setUser(userData);
    return userData;
  };

  const logout = () => {
    setStoredToken("");
    setUser(null);
  };

  const hasPermission = useCallback(
    (perm) => {
      if (!user) return false;
      if (user.roleKey === "super_admin") return true;
      if (!perm) return true;
      const perms = user.permissions || [];
      if (Array.isArray(perm)) {
        return perm.some((p) => perms.includes(p));
      }
      return perms.includes(perm);
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        roleKey: user?.roleKey || "",
        permissions: user?.permissions || [],
        login,
        logout,
        hasPermission,
        refreshProfile: loadCurrentUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
