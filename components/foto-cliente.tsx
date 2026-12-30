"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { authFetch } from "@/lib/auth/auth-fetch";
import { cn } from "@/lib/utils";

export function FotoCliente({
  id,
  nombre,
  disponible,
  fotoDirecta,
  size = 36,
  className,
}: {
  id?: string;
  nombre: string;
  disponible?: boolean;
  fotoDirecta?: string;
  size?: number;
  className?: string;
}) {
  const [foto, setFoto] = useState<{ id: string; fuente: string } | null>(null);
  const [fuenteFallida, setFuenteFallida] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !disponible) return;
    const controller = new AbortController();
    let fuente: string | undefined;

    async function cargar(clienteId: string) {
      try {
        const respuesta = await authFetch("/api/clientes/" + encodeURIComponent(clienteId) + "/foto", {
          signal: controller.signal,
        });
        if (!respuesta.ok) return;
        const imagen = await respuesta.blob();
        if (controller.signal.aborted) return;
        fuente = URL.createObjectURL(imagen);
        setFoto({ id: clienteId, fuente });
      } catch {
        // Las iniciales siguen visibles si la foto no está disponible.
      }
    }

    void cargar(id);
    return () => {
      controller.abort();
      if (fuente) URL.revokeObjectURL(fuente);
    };
  }, [id, disponible]);

  const iniciales = nombre.trim().split(/\s+/).slice(0, 2)
    .map((parte) => parte.charAt(0).toUpperCase()).join("");

  const fuente = fotoDirecta || (disponible && foto?.id === id ? foto?.fuente : undefined);

  return (
    <span
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-900 text-[11px] font-semibold text-white dark:bg-zinc-700",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {iniciales}
      {fuente && fuente !== fuenteFallida && (
        <Image
          src={fuente}
          referrerPolicy="no-referrer"
          alt=""
          width={size}
          height={size}
          unoptimized
          className="absolute inset-0 size-full object-cover"
          onError={() => setFuenteFallida(fuente)}
        />
      )}
    </span>
  );
}
