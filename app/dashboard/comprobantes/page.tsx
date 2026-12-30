import { Suspense } from "react";
import Comprobantes from "./comprobantes-client";

export const instant = false;

export default function ComprobantesPage() {
  return (
    <Suspense
      fallback={
        <p className="p-4 text-sm text-muted-foreground sm:p-6">
          Cargando comprobantes…
        </p>
      }
    >
      <Comprobantes />
    </Suspense>
  );
}
