export interface Incidente {
  id?: string;
  fecha?: Date;
  causaError: string;
  huRaizal: string;
  huRaizalOtro?: string;
  causaRaiz: string;
  descripcionSolucion: string;
  confirmacionUsuario: string;
  /** Agrupador elegido ('ID|Nombre'); solo en equipos con interfaz unificada. Opcional por retrocompatibilidad. */
  agrupador?: string;
  /** Nombre libre puesto por el analista para localizar el registro. Nunca va en la plantilla. */
  nombre?: string;
}

export const LONGITUD_MAXIMA_NOMBRE = 80;

/** Recorta espacios y limita la longitud; '' significa "sin nombre". */
export function normalizarNombre(nombre: string | null | undefined): string {
  return (nombre ?? '').trim().slice(0, LONGITUD_MAXIMA_NOMBRE).trimEnd();
}
