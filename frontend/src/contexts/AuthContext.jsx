import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { apiRequest } from "../api/client";

const AuthContext = createContext(null);
const TOKEN_KEY = "event-ticket-token";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || "");
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [initializationError, setInitializationError] = useState("");

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken("");
    setUser(null);
    setInitializationError("");
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) {
      setUser(null);
      return null;
    }
    const response = await apiRequest("/auth/me", { token });
    setUser(response.user);
    return response.user;
  }, [token]);

  useEffect(() => {
    let active = true;
    async function initialize() {
      if (!token) {
        setUser(null);
        setIsInitializing(false);
        return;
      }
      setIsInitializing(true);
      try {
        const response = await apiRequest("/auth/me", { token });
        if (active) {
          setUser(response.user);
          setInitializationError("");
        }
      } catch (error) {
        if (active) {
          if (error.status === 401) {
            clearSession();
          } else {
            setInitializationError(error.message);
          }
        }
      } finally {
        if (active) setIsInitializing(false);
      }
    }
    initialize();
    return () => { active = false; };
  }, [token, clearSession]);

  const authenticate = useCallback(async (mode, credentials) => {
    const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
    const response = await apiRequest(endpoint, {
      method: "POST",
      body: credentials,
    });
    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    setInitializationError("");
    return response;
  }, []);

  const login = useCallback((credentials) => authenticate("login", credentials), [authenticate]);
  const register = useCallback((details) => authenticate("register", details), [authenticate]);
  const logout = useCallback(() => clearSession(), [clearSession]);

  const value = useMemo(() => ({
    token, user, isAuthenticated: Boolean(user), isInitializing, initializationError,
    login, register, logout, refreshUser,
  }), [token, user, isInitializing, initializationError, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
