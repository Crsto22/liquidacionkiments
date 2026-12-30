export type EstadoAvisoSunat = "ACEPTADO" | "OBSERVADO" | "RECHAZADO";

export interface AvisoSunat {
  id: string;
  tipo: "EMISION" | "BAJA";
  comprobanteId: string;
  estado: EstadoAvisoSunat;
  numero: string;
  mensaje: string | null;
  creadoEn: string;
  leido: boolean;
}

export interface AvisosSunat {
  avisos: AvisoSunat[];
  sinLeer: number;
}
