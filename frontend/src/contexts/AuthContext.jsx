import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { apiClient, tokenStore, ApiError } from "../services/apiClient.js";
import { resetSession } from "../services/session.js";
import { superKeyStore } from "../services/superKeyStore.js";

const AuthContext = createContext(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(undefined);
  const queryClient = useQueryClient();

  const clearSession = useCallback(() => {
    tokenStore.clear();
    superKeyStore.clear();
    resetSession();
    queryClient.clear();
    setUser(null);
  }, [queryClient]);

  useEffect(() => {
    const token = tokenStore.get();
    const cached = tokenStore.getUser();
    if (!token) {
      setUser(null);
      return;
    }
    setUser(cached);

    apiClient
      .get("/me")
      .then((data) => {
        tokenStore.setUser(data);
        setUser(data);
      })
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          clearSession();
        } else {
          console.warn("[Auth] getMe failed, keeping session:", error?.message);
        }
      });
  }, [clearSession]);

  const login = useCallback((token, userData) => {
    tokenStore.set(token);
    tokenStore.setUser(userData);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiClient.get("/me");
      tokenStore.setUser(data);
      setUser(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  const isLoggedIn = !!user;
  const authReady = user !== undefined;
  const isSuperAdmin = !!user?.is_super_admin;
  const businessRoles = user?.roles?.businesses || [];
  const isDriver = !!user?.roles?.driver?.active;
  const reputation = user?.reputation || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn,
        authReady,
        isSuperAdmin,
        businessRoles,
        isDriver,
        reputation,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};