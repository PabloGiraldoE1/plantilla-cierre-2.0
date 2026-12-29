export const MENSAJE_CIERRE =
  'Ha sido un gusto ayudarte. En breve recibirás un correo con la resolución del incidente y una breve encuesta de satisfacción. Solo tomará 3 minutos y tus comentarios nos ayudan a mejorar. ¡Gracias por tu confianza!';

/** Valores del formulario que intervienen en la plantilla de cierre. */
export interface DatosPlantilla {
  descripcion: string;
  confirmacionUsuario: string;
}

/** Arma el texto de cierre, igual para todos los equipos. */
export function construirPlantilla(d: DatosPlantilla): string {
  return `Solución: ${d.descripcion}

${MENSAJE_CIERRE}

Confirmar operatividad del usuario Afectado (SI/NO): ${d.confirmacionUsuario.toUpperCase()}`.trim();
}
