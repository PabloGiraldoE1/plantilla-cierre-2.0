import { construirPlantilla } from './formulario-incidente';

describe('construirPlantilla', () => {
  it('solo incluye descripción, mensaje de cierre y operatividad', () => {
    const texto = construirPlantilla({
      descripcion: 'Se reinició el servicio.',
      confirmacionUsuario: 'Si',
    });
    expect(texto.startsWith('Solución: Se reinició el servicio.')).toBe(true);
    expect(texto).toContain('Ha sido un gusto ayudarte.');
    expect(texto.endsWith('Confirmar operatividad del usuario Afectado (SI/NO): SI')).toBe(true);
    expect(texto).not.toContain('Causa del Error');
    expect(texto).not.toContain('HU Raizal');
    expect(texto).not.toContain('Causa Raíz');
  });
});
