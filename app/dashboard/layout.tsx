import { Suspense } from "react";
import { AuthGuard, CargandoAcceso } from "@/components/auth-guard";
import { PedidosProvider } from "@/lib/pedidos-provider";
import { DashboardShell } from "@/components/dashboard-shell";

export const instant = false;

export default function DashboardLayout({
  children,
}: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<CargandoAcceso />}>
      <AuthGuard>
        <PedidosProvider>
          <DashboardShell>{children}</DashboardShell>
        </PedidosProvider>
      </AuthGuard>
    </Suspense>
  );
}
