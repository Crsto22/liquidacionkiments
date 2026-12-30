import type { AuthUser } from "./types";

export const ADMIN_ROLE = "ADMINISTRADOR";
export const SYSTEM_ROLE = "SISTEMA";

const modulosOperativosLiquidaciones = new Set([
  "live", "pedidos", "comprobantes", "clientes", "envios", "perfil",
]);

export function puedeVerModuloLiquidaciones(pathname: string, rol: string | null | undefined): boolean {
  if (esRolAdministrador(rol)) return true;
  if (pathname === "/dashboard" || pathname === "/dashboard/") return true;
  const [, panel, modulo] = pathname.split("/");
  return panel === "dashboard" && modulosOperativosLiquidaciones.has(modulo);
}

export function esRolAdministrador(role: string | null | undefined): boolean {
  return role?.trim().toUpperCase() === ADMIN_ROLE;
}

export function isAdminRole(role: string | null | undefined): boolean {
  const normalized = role?.trim().toUpperCase();
  return normalized === ADMIN_ROLE || normalized === SYSTEM_ROLE;
}

export function hasLiquidacionesAccess(
  user: Pick<AuthUser, "rol" | "estado" | "accesoLiquidaciones"> | null | undefined,
): boolean {
  if (!user) return false;
  if (user.estado?.toUpperCase() === "INACTIVO") return false;
  return isAdminRole(user.rol) || user.accesoLiquidaciones === true;
}

export function getRoleLabel(role: string | null | undefined): string {
  const normalized = role?.trim().toUpperCase();

  if (normalized === ADMIN_ROLE) return "Administrador";
  if (normalized === SYSTEM_ROLE) return "Sistema";
  if (normalized === "VENTAS") return "Ventas";
  if (normalized === "ALMACEN") return "Almacén";
  if (normalized === "VENTAS_ALMACEN") return "Ventas y Almacén";

  return role?.trim() || "Usuario";
}
