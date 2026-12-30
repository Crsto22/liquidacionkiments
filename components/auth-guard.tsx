"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { hasLiquidacionesAccess, puedeVerModuloLiquidaciones } from "@/lib/auth/roles";
import { useAuth } from "@/lib/auth/auth-context";

export function CargandoAcceso() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <Spinner className="size-12 text-foreground" />
    </div>
  );
}

export function AuthGuard({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = isAuthenticated && hasLiquidacionesAccess(user);
  const puedeVerModulo = puedeVerModuloLiquidaciones(pathname, user?.rol);

  useEffect(() => {
    if (isLoading) return;
    if (!allowed) router.replace("/login");
    else if (!puedeVerModulo) router.replace("/dashboard");
  }, [allowed, isLoading, puedeVerModulo, router]);

  if (isLoading) return <CargandoAcceso />;

  if (!allowed || !puedeVerModulo) return null;

  return <>{children}</>;
}
