"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { clearAccessToken, setAccessToken } from "@/lib/auth/token-store";
import { hasLiquidacionesAccess } from "@/lib/auth/roles";
import type { AuthResponse, AuthUser, LoginRequest } from "@/lib/auth/types";

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (
    credentials: LoginRequest,
  ) => Promise<{ ok: boolean; message?: string }>;
  logout: () => Promise<void>;
  actualizarSesion: (usuario: AuthUser, accessToken?: string) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

const SESSION_EXPIRED_KEY = "auth:liquidaciones-session-expired";
const ACCESS_DENIED_KEY = "auth:liquidaciones-access-denied";

function forbiddenResult() {
  return { ok: false, message: "No tienes acceso a Liquidaciones" };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(async () => {
    clearAccessToken();
    setUser(null);

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      // La sesión local ya quedó limpia.
    }
  }, []);

  const fetchCurrentUser = useCallback(
    async (accessToken: string): Promise<AuthUser | null> => {
      try {
        const res = await fetch("/api/auth/me", {
          method: "GET",
          cache: "no-store",
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!res.ok) return null;

        return (await res.json()) as AuthUser;
      } catch {
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    const initAuth = async () => {
      try {
        const res = await fetch("/api/auth/refresh", { method: "POST" });

        if (!res.ok) {
          if (res.status === 403) {
            try {
              window.sessionStorage.setItem(ACCESS_DENIED_KEY, "1");
            } catch {
              // sessionStorage no disponible.
            }
          }

          setUser(null);
          return;
        }

        const data = (await res.json()) as AuthResponse;
        setAccessToken(data.access_token);

        const currentUser = await fetchCurrentUser(data.access_token);
        const resolvedUser = currentUser ?? data.user ?? null;

        if (!hasLiquidacionesAccess(resolvedUser)) {
          clearAccessToken();
          setUser(null);
          return;
        }

        setUser(resolvedUser);
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [fetchCurrentUser]);

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAccessToken();
      setUser(null);

      try {
        window.sessionStorage.setItem(SESSION_EXPIRED_KEY, "1");
      } catch {
        // Continuar con el redirect.
      }

      router.replace("/login");
    };

    const handleAccessDenied = () => {
      clearAccessToken();
      setUser(null);

      try {
        window.sessionStorage.setItem(ACCESS_DENIED_KEY, "1");
      } catch {
        // Continuar con el redirect.
      }

      router.replace("/login");
    };

    window.addEventListener("auth:session-expired", handleSessionExpired);
    window.addEventListener("auth:access-denied", handleAccessDenied);

    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
      window.removeEventListener("auth:access-denied", handleAccessDenied);
    };
  }, [router]);

  const login = useCallback(
    async (
      credentials: LoginRequest,
    ): Promise<{ ok: boolean; message?: string }> => {
      try {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(credentials),
        });

        const data = await res.json();

        if (!res.ok) {
          return {
            ok: false,
            message: data.message ?? "No se pudo iniciar sesión",
          };
        }

        const { access_token, user: userData } = data as AuthResponse;
        setAccessToken(access_token);

        const currentUser = await fetchCurrentUser(access_token);
        const resolvedUser = currentUser ?? userData ?? null;

        if (!hasLiquidacionesAccess(resolvedUser)) {
          clearAccessToken();
          setUser(null);
          return forbiddenResult();
        }

        setUser(resolvedUser);
        return { ok: true };
      } catch {
        return {
          ok: false,
          message: "Error de conexión. Intente nuevamente.",
        };
      }
    },
    [fetchCurrentUser],
  );

  const logout = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const actualizarSesion = useCallback((usuario: AuthUser, accessToken?: string) => {
    if (accessToken) setAccessToken(accessToken);
    setUser(usuario);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, isLoading, login, logout, actualizarSesion }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth debe usarse dentro de un <AuthProvider>");
  }

  return context;
}
