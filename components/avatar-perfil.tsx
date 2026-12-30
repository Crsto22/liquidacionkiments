"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { authFetch } from "@/lib/auth/auth-fetch";
import type { AuthUser } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

export function AvatarPerfil({ usuario, size, className }: { usuario: AuthUser | null; size: number; className?: string }) {
  const referencia = usuario?.fotoPerfilUrl;
  const id = usuario?.idUsuario;
  const clave = referencia && id ? `${id}:${referencia}` : null;
  const [local, setLocal] = useState<{ clave: string; url: string }>();
  const [fallida, setFallida] = useState<string>();
  const directo = referencia?.startsWith("https://") ? referencia : undefined;

  useEffect(() => {
    if (!clave || directo) return;
    const control = new AbortController();
    let url: string | undefined;
    void authFetch("/api/auth/perfil/foto", { signal: control.signal, cache: "no-store" })
      .then(async (respuesta) => {
        if (!respuesta.ok) return;
        const archivo = await respuesta.blob();
        if (control.signal.aborted) return;
        url = URL.createObjectURL(archivo);
        setLocal({ clave, url });
      }).catch(() => {
        // Las iniciales siguen visibles si el archivo no está disponible.
      });
    return () => {
      control.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [clave, directo]);

  const fuente = directo ?? (local?.clave === clave ? local?.url : undefined);
  const inicial = (usuario?.nombre || usuario?.apellido || "?").charAt(0).toUpperCase();
  return (
    <span style={{ width: size, height: size }}
      className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-semibold text-secondary-foreground", className)}>
      {fuente && fuente !== fallida
        ? <Image src={fuente} alt="" unoptimized width={size} height={size} className="size-full object-cover"
            onError={() => setFallida(fuente)} />
        : inicial}
    </span>
  );
}
