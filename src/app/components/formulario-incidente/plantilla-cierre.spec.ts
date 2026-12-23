import { construirPlantilla } from './formulario-incidente';

const DATOS = {
  causaError: '6. Errores de la aplicación',
  raizalTexto: '12345',
  causaRaiz: 'Identificada',
  descripcion: 'Se reinició el servicio.',
  confirmacionUsuario: 'Si',
};

describe('construirPlantilla', () => {
  it('Suscripción incluye causa del error, HU raizal y causa raíz', () => {
    const texto = construirPlantilla(false, DATOS);
    expect(texto).toContain('* Causa del Error: 6. Errores de la aplicación');
    expect(texto).toContain('* HU Raizal / Mejora: 12345');
    expect(texto).toContain('* Causa Raíz (Identificada/Sin Identificar): Identificada');
    expect(texto).toContain('* Descripción de Solución: Se reinició el servicio.');
    expect(texto.endsWith('* Confirmar Operatividad del Usuario Afectado: Si')).toBe(true);
  });

  it('la interfaz unificada solo incluye descripción, mensaje de cierre y operatividad', () => {
    const texto = construirPlantilla(true, DATOS);
    expect(texto.startsWith('* Descripción de Solución: Se reinició el servicio.')).toBe(true);
    expect(texto).toContain('Ha sido un gusto ayudarte.');
    expect(texto.endsWith('* Confirmar Operatividad del Usuario Afectado: Si')).toBe(true);
    expect(texto).not.toContain('Causa del Error');
    expect(texto).not.toContain('HU Raizal');
    expect(texto).not.toContain('Causa Raíz');
  });
});
