"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { puedeVerModuloLiquidaciones } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import {
  navegacionPerfil as perfil,
  navegacionPrincipal as items,
  type ItemNavegacion,
} from "@/components/dashboard-navegacion";

function NavLink({
  item,
  active,
  collapsed = false,
}: {
  item: ItemNavegacion;
  active: boolean;
  collapsed?: boolean;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-zinc-400/40",
        collapsed && "mx-auto w-10 justify-center px-0",
        active
          ? "font-semibold text-white"
          : "text-zinc-400 hover:text-zinc-100",
      )}
    >
      <Icon
        size={19}
        weight="Filled"
        className={cn(
          "shrink-0 transition-colors",
          active
            ? "text-white"
            : "text-zinc-500 group-hover:text-zinc-300",
        )}
      />

      <span
        className={cn(
          "overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out",
          collapsed ? "max-w-0 opacity-0" : "max-w-40 opacity-100",
        )}
      >
        {item.label}
      </span>

      {active && !collapsed && (
        <span
          aria-hidden="true"
          className="ml-auto size-1.5 shrink-0 rounded-full bg-blue-500"
        />
      )}

      {active && collapsed && (
        <span
          aria-hidden="true"
          className="absolute top-1/2 right-1 size-1.5 -translate-y-1/2 rounded-full bg-blue-500"
        />
      )}
    </Link>
  );
}

export function DashboardSidebar({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();
  const { user } = useAuth();
  const visibles = items.filter((item) => puedeVerModuloLiquidaciones(item.href, user?.rol));

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-svh shrink-0 flex-col overflow-hidden border-r border-white/10 bg-black p-2 text-white transition-[width] duration-300 ease-in-out lg:flex lg:p-3",
        collapsed ? "lg:w-[3.75rem]" : "lg:w-60",
      )}
    >
      <nav className="flex flex-col gap-0.5">
        {visibles.map((item) => (
          <NavLink
            key={item.href}
            item={item}
            active={pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`))}
            collapsed={collapsed}
          />
        ))}
      </nav>

      <div className="mt-auto pt-4">
        <div className="border-t border-white/10 pt-3">
          <NavLink
            item={perfil}
            active={pathname === perfil.href}
            collapsed={collapsed}
          />
        </div>
      </div>
    </aside>
  );
}
