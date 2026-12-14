import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { authApi, TOKEN_KEY } from "../api/client";

interface User {
  id: string;
  email: string;
  full_name: string;
  preferred_language: string;
  timezone_name: string;
  notification_preferences: Record<string, boolean | string>;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    email: string;
    full_name: string;
    password: string;
    preferred_language: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (payload: Record<string, unknown>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem(TOKEN_KEY);
        if (token) {
          const me = await authApi.me();
          setUser(me);
        }
      } catch {
        await AsyncStorage.removeItem(TOKEN_KEY);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    await AsyncStorage.setItem(TOKEN_KEY, res.access_token);
    setUser(res.user);
  };

  const register = async (payload: {
    email: string;
    full_name: string;
    password: string;
    preferred_language: string;
  }) => {
    const res = await authApi.register(payload);
    await AsyncStorage.setItem(TOKEN_KEY, res.access_token);
    setUser(res.user);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore offline error
    } finally {
      await AsyncStorage.removeItem(TOKEN_KEY);
      setUser(null);
    }
  };

  const updateProfile = async (payload: Record<string, unknown>) => {
    const updated = await authApi.updateMe(payload);
    setUser(updated);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
