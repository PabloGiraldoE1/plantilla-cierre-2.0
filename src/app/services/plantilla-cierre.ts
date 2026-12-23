export const MENSAJE_CIERRE =
  'Ha sido un gusto ayudarte. En breve recibirás un correo con la resolución del incidente y una breve encuesta de satisfacción. Solo tomará 3 minutos y tus comentarios nos ayudan a mejorar. ¡Gracias por tu confianza!';

/** Valores del formulario que intervienen en la plantilla de cierre. */
export interface DatosPlantilla {
  causaError: string;
  raizalTexto: string;
  causaRaiz: string;
  descripcion: string;
  confirmacionUsuario: string;
}

/**
 * Arma el texto de cierre. Suscripción conserva la plantilla completa; los equipos con
 * interfaz unificada solo incluyen Descripción, mensaje de cierre y Operatividad.
 */
export function construirPlantilla(interfazSimple: boolean, d: DatosPlantilla): string {
  if (interfazSimple) {
    return `* Descripción de Solución: ${d.descripcion}

${MENSAJE_CIERRE}

* Confirmar Operatividad del Usuario Afectado: ${d.confirmacionUsuario}`.trim();
  }
  return `* Causa del Error: ${d.causaError}
* HU Raizal / Mejora: ${d.raizalTexto}
* Causa Raíz (Identificada/Sin Identificar): ${d.causaRaiz}
* Descripción de Solución: ${d.descripcion}

${MENSAJE_CIERRE}

* Confirmar Operatividad del Usuario Afectado: ${d.confirmacionUsuario}`.trim();
}
