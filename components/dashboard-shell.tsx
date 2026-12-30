"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "@/lib/toast";
import { BuscarModal } from "@/components/buscar-modal";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { DashboardSidebar } from "@/components/dashboard-sidebar";
import { AvatarPerfil } from "@/components/avatar-perfil";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificacionesSunat } from "@/components/notificaciones-sunat";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth/auth-context";
import { getRoleLabel } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import {
  ChevronDown,
  Logout,
  Profile,
  Search,
  SidebarLeft,
} from "reicon-react";

export function DashboardShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [busquedaAbierta, setBusquedaAbierta] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        setBusquedaAbierta((abierta) => !abierta);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function salir() {
    await logout();
    toast.success("Sesión cerrada");
    router.replace("/login");
  }

  const titles: Record<string, string> = {
    "/dashboard": "Dashboard",
    "/dashboard/live": "Live",
    "/dashboard/pedidos": "Pedidos",
    "/dashboard/clientes": "Clientes",
    "/dashboard/envios": "Envíos",
    "/dashboard/usuarios": "Usuarios",
    "/dashboard/cuentas-cobro": "Cuentas de cobro",
    "/dashboard/metodos-pago": "Métodos de pago",
    "/dashboard/comprobantes": "Comprobantes",
    "/dashboard/series-y-correlativos": "Series y correlativos",
    "/dashboard/perfil": "Perfil",
    "/dashboard/reportes": "Reportes",
  };

  const section = pathname.split("/").slice(0, 3).join("/");
  const title = titles[pathname] ?? titles[section] ?? "Dashboard";
  const nombre = user
    ? `${user.nombre} ${user.apellido}`.trim()
    : "Administrador";
  const rol = getRoleLabel(user?.rol);
  const esLive =
    pathname === "/dashboard/live" || pathname.startsWith("/dashboard/live/");

  return (
    <TooltipProvider>
      <div className="flex min-h-svh bg-background">
        <DashboardSidebar collapsed={collapsed} />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-4">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={
                collapsed
                  ? "Expandir barra lateral"
                  : "Minimizar barra lateral"
              }
              aria-expanded={!collapsed}
              title={
                collapsed
                  ? "Expandir barra lateral"
                  : "Minimizar barra lateral"
              }
            >
              <SidebarLeft size={18} />
            </Button>

            <Separator
              orientation="vertical"
              className="mx-1 hidden h-5 lg:block"
            />

            <h1 className="truncate text-sm font-semibold sm:text-base">
              {title}
            </h1>

            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBusquedaAbierta(true)}
                aria-label="Buscar en el sistema"
                aria-haspopup="dialog"
                title="Buscar (Ctrl+K)"
                className="relative mr-1 hidden h-8 w-52 items-center gap-2 rounded-lg border border-input bg-transparent pr-2 pl-8 text-left text-sm text-muted-foreground transition-colors outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 lg:flex lg:w-64 dark:bg-input/30 dark:hover:bg-input/40"
              >
                <Search
                  size={15}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
                />
                <span className="min-w-0 flex-1 truncate">Buscar...</span>
                <kbd className="pointer-events-none hidden h-5 shrink-0 items-center rounded border bg-muted/50 px-1.5 font-sans text-[10px] font-medium text-muted-foreground lg:inline-flex">
                  Ctrl K
                </kbd>
              </button>
              {user && <NotificacionesSunat key={user.idUsuario} />}
              <ThemeToggle />
              <Separator
                orientation="vertical"
                className="mx-1 hidden h-5 lg:block"
              />

              <div className="hidden lg:block">
                <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 gap-2.5 rounded-full px-1.5 sm:pr-2.5"
                    aria-label="Menú de usuario"
                  >
                    <AvatarPerfil usuario={user} size={32} className="text-xs" />
                    <span className="hidden min-w-0 flex-col items-start text-left sm:flex">
                      <span className="max-w-36 truncate text-[13px] leading-tight font-medium">
                        {nombre}
                      </span>
                      <span className="max-w-36 truncate text-[11px] leading-tight text-muted-foreground">
                        {rol}
                      </span>
                    </span>
                    <ChevronDown
                      size={14}
                      className="hidden shrink-0 text-muted-foreground sm:block"
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-72 gap-0 overflow-hidden rounded-2xl p-0"
                >
                  <div className="flex items-center gap-3 border-b bg-muted/40 p-3.5">
                    <AvatarPerfil
                      usuario={user}
                      size={40}
                      className="text-sm"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-semibold">
                        {nombre}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {user?.correo ?? ""}
                      </p>
                      <div className="flex items-center gap-2 pt-0.5">
                        <span className="shrink-0 rounded-full bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-border">
                          {rol}
                        </span>
                        {user?.telefono && (
                          <span className="truncate text-[11px] text-muted-foreground">
                            {user.telefono}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-1.5">
                    <DropdownMenuItem
                      asChild
                      className="cursor-pointer gap-2.5 rounded-xl px-3 py-2.5"
                    >
                      <Link href="/dashboard/perfil">
                        <Profile size={16} />
                        <span className="flex flex-col">
                          <span className="text-sm font-medium">Mi perfil</span>
                          <span className="text-[11px] text-muted-foreground">
                            Datos de tu cuenta y contraseña
                          </span>
                        </span>
                      </Link>
                    </DropdownMenuItem>
                  </div>

                  <div className="border-t p-1.5">
                    <DropdownMenuItem
                      variant="destructive"
                      onSelect={salir}
                      className="cursor-pointer gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium"
                    >
                      <Logout size={16} />
                      Cerrar sesión
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </header>

          <main
            className={cn("min-w-0 flex-1", !esLive && "pb-24 lg:pb-0")}
          >
            {children}
          </main>
        </div>
      </div>

      <MobileBottomNav onBuscar={() => setBusquedaAbierta(true)} />

      <BuscarModal
        open={busquedaAbierta}
        onOpenChange={setBusquedaAbierta}
      />
    </TooltipProvider>
  );
}
