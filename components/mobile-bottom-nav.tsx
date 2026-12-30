"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, ShoppingBag, Tiktok, Truck } from "reicon-react";
import { AvatarPerfil } from "@/components/avatar-perfil";
import { useAuth } from "@/lib/auth/auth-context";
import { cn } from "@/lib/utils";

const items = [
  { label: "Inicio", href: "/dashboard", icon: Home, exact: true },
  { label: "Pedidos", href: "/dashboard/pedidos", icon: ShoppingBag },
  { label: "Envíos", href: "/dashboard/envios", icon: Truck },
  { label: "Live", href: "/dashboard/live", icon: Tiktok },
];

function esRutaActiva(pathname: string, href: string, exact = false) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

const botonFlotante =
  "flex shrink-0 items-center justify-center rounded-full bg-background/95 shadow-[0_8px_24px_rgba(0,0,0,0.12)] ring-1 ring-black/5 backdrop-blur transition-transform active:scale-95 dark:bg-[#0f172a]/95 dark:ring-white/10";

export function MobileBottomNav({ onBuscar }: { onBuscar: () => void }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const enPerfil = esRutaActiva(pathname, "/dashboard/perfil");
  const enLive = esRutaActiva(pathname, "/dashboard/live");

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pt-2 sm:px-4 lg:hidden"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="pointer-events-auto flex w-full max-w-[420px] items-center justify-between gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={onBuscar}
          aria-label="Buscar en el sistema"
          aria-haspopup="dialog"
          title="Buscar"
          className={cn(
            botonFlotante,
            "size-11 text-muted-foreground hover:text-foreground sm:size-12",
          )}
        >
          <Search size={20} aria-hidden="true" />
        </button>

        {!enLive && (
          <div className="flex h-12 flex-1 items-center justify-around rounded-full bg-background/95 px-1 shadow-[0_8px_24px_rgba(0,0,0,0.12)] ring-1 ring-black/5 backdrop-blur sm:h-14 sm:px-1.5 dark:bg-[#0f172a]/95 dark:ring-white/10">
            {items.map((item) => {
              const activo = esRutaActiva(pathname, item.href, item.exact);
              const Icono = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={activo ? "page" : undefined}
                  title={item.label}
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full transition-colors sm:size-11",
                    activo
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {activo && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-zinc-100 dark:bg-white/10"
                    />
                  )}
                  <Icono
                    size={20}
                    weight={activo ? "Filled" : "Outline"}
                    aria-hidden="true"
                    className="relative"
                  />
                  {activo && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 h-0.5 w-4 rounded-full bg-foreground"
                    />
                  )}
                </Link>
              );
            })}
          </div>
        )}

        <Link
          href="/dashboard/perfil"
          aria-label="Perfil"
          aria-current={enPerfil ? "page" : undefined}
          title="Perfil"
          className={cn(
            botonFlotante,
            "size-11 sm:size-12",
            enPerfil
              ? "ring-2 ring-foreground/50 dark:ring-foreground/50"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <AvatarPerfil usuario={user} size={32} className="text-[11px]" />
        </Link>
      </div>
    </nav>
  );
}
