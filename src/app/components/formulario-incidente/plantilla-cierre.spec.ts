import { construirPlantilla } from './formulario-incidente';

describe('construirPlantilla', () => {
  it('solo incluye descripción, mensaje de cierre y operatividad', () => {
    const texto = construirPlantilla({
      descripcion: 'Se reinició el servicio.',
      confirmacionUsuario: 'Si',
    });
    expect(texto.startsWith('* Descripción de Solución: Se reinició el servicio.')).toBe(true);
    expect(texto).toContain('Ha sido un gusto ayudarte.');
    expect(texto.endsWith('* Confirmar Operatividad del Usuario Afectado: Si')).toBe(true);
    expect(texto).not.toContain('Causa del Error');
    expect(texto).not.toContain('HU Raizal');
    expect(texto).not.toContain('Causa Raíz');
  });
});
