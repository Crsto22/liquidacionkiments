"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth/auth-context";
import {
  ArrowRight,
  Eye,
  EyeClosed,
  Lock,
  Mailbox,
} from "reicon-react";

const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LoginForm() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errores, setErrores] = useState<{
    email?: string;
    password?: string;
  }>({});

  useEffect(() => {
    if (!isAuthLoading && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isAuthLoading, isAuthenticated, router]);

  useEffect(() => {
    try {
      if (
        window.sessionStorage.getItem(
          "auth:liquidaciones-session-expired",
        ) === "1"
      ) {
        window.sessionStorage.removeItem(
          "auth:liquidaciones-session-expired",
        );
        toast.warning("Tu sesión expiró. Vuelve a iniciar sesión.");
      }

      if (
        window.sessionStorage.getItem(
          "auth:liquidaciones-access-denied",
        ) === "1"
      ) {
        window.sessionStorage.removeItem(
          "auth:liquidaciones-access-denied",
        );
        toast.error("No tienes acceso a Liquidaciones");
      }
    } catch {
      // sessionStorage puede no estar disponible.
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const correo = email.trim();
    const nuevos: typeof errores = {};

    if (!correo) {
      nuevos.email = "Ingresa tu correo electrónico.";
    } else if (!emailValido.test(correo)) {
      nuevos.email = "Ingresa un correo válido.";
    }

    if (!password) {
      nuevos.password = "Ingresa tu contraseña.";
    }

    setErrores(nuevos);

    if (Object.keys(nuevos).length > 0) return;

    setEnviando(true);
    const resultado = await login({ email: correo, password });
    setEnviando(false);

    if (resultado.ok) {
      toast.success("Sesión iniciada correctamente");
      router.replace("/dashboard");
      return;
    }

    toast.error(resultado.message ?? "Error al iniciar sesión");
  }

  if (isAuthLoading) {
    return (
      <Card className="w-full max-w-sm gap-5 py-6 ring-0 dark:bg-transparent">
        <CardContent className="flex items-center justify-center px-5 py-12">
          <Spinner className="size-9 text-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm gap-5 py-6 ring-0 dark:bg-transparent">
      <CardHeader className="px-5">
        <CardTitle className="text-center text-xl">Iniciar sesión</CardTitle>
      </CardHeader>

      <CardContent className="px-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Correo electrónico</Label>
            <div className="relative">
              <Mailbox
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="tu@empresa.com"
                className="h-10 pl-9"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrores((prev) => ({
                    ...prev,
                    email: undefined,
                  }));
                }}
                aria-invalid={Boolean(errores.email)}
                required
              />
            </div>
            {errores.email && (
              <p className="text-xs text-destructive">{errores.email}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Lock
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                className="h-10 px-9"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setErrores((prev) => ({
                    ...prev,
                    password: undefined,
                  }));
                }}
                aria-invalid={Boolean(errores.password)}
                required
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
              >
                {showPassword ? <EyeClosed size={16} /> : <Eye size={16} />}
              </Button>
            </div>
            {errores.password && (
              <p className="text-xs text-destructive">{errores.password}</p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={enviando || isAuthLoading}
          >
            {enviando ? (
              <span className="flex items-center gap-2">
                <Spinner className="size-4" />
                Iniciando sesión...
              </span>
            ) : (
              <>
                Iniciar sesión
                <ArrowRight size={16} data-icon="inline-end" />
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
