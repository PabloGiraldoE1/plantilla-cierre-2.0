/** Las dos secciones en que se muestra y copia el texto generado. */
export interface SeccionesHistoria {
  descripcion: string;
  criterios: string;
}

/** Línea que abre la sección de criterios (tolera espacios y tilde opcional). */
const MARCADOR_CRITERIOS = /^[ \t]*criterios[ \t]+de[ \t]+aceptaci[oó]n/im;

/**
 * Divide el texto de Claude en la primera línea que empiece por "Criterios de Aceptación".
 * Sin marcador, todo va a la descripción y los criterios quedan vacíos.
 */
export function dividirHistoria(texto: string): SeccionesHistoria {
  const indice = texto.search(MARCADOR_CRITERIOS);
  if (indice === -1) return { descripcion: texto.trim(), criterios: '' };
  return {
    descripcion: texto.slice(0, indice).trim(),
    criterios: texto.slice(indice).trim(),
  };
}

/** Agrega al final de la descripción los valores literales del formulario. */
export function armarDescripcion(
  descripcion: string,
  incidentes: string,
  solucionPuntual?: string,
): string {
  const partes = [descripcion.trim(), `Incidentes:\n${incidentes.trim()}`];
  const solucion = solucionPuntual?.trim();
  if (solucion) partes.push(`Solución Puntual:\n${solucion}`);
  return partes.filter(Boolean).join('\n\n');
}

/** Plantilla local de respaldo, ya dividida en ambas secciones. */
export function plantillaBase(
  titulo: string,
  contexto: string,
  incidentes: string,
  solucionPuntual?: string,
): SeccionesHistoria {
  const descripcion = [
    titulo,
    '',
    'Yo como Analista de Operaciones,',
    'Quiero ',
    'Cómo ',
    'Para ',
    '',
    'Contexto técnico:',
    contexto,
  ].join('\n');
  const criterios = ['Criterios de Aceptación:', 'Escenario 1:', 'Dado ', 'Cuando ', 'Entonces '];
  return {
    descripcion: armarDescripcion(descripcion, incidentes, solucionPuntual),
    criterios: criterios.join('\n'),
  };
}
