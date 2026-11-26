import { armarDescripcion, dividirHistoria, plantillaBase } from './texto-historia';

describe('dividirHistoria', () => {
  it('separa en la línea "Criterios de Aceptación:"', () => {
    const r = dividirHistoria(
      'Título\nDescripción:\nYo como X\n\nCriterios de Aceptación:\nEscenario 1',
    );
    expect(r.descripcion).toBe('Título\nDescripción:\nYo como X');
    expect(r.criterios).toBe('Criterios de Aceptación:\nEscenario 1');
  });

  it('tolera mayúsculas, espacios y falta de tilde', () => {
    const r = dividirHistoria('Intro\n  CRITERIOS  DE   ACEPTACION\nEscenario 1');
    expect(r.descripcion).toBe('Intro');
    expect(r.criterios).toBe('CRITERIOS  DE   ACEPTACION\nEscenario 1');
  });

  it('usa solo la primera coincidencia', () => {
    const r = dividirHistoria('A\nCriterios de Aceptación:\nB\nCriterios de Aceptación: otra');
    expect(r.criterios).toBe('Criterios de Aceptación:\nB\nCriterios de Aceptación: otra');
  });

  it('sin marcador deja todo en descripción y criterios vacío', () => {
    const r = dividirHistoria('Solo descripción');
    expect(r).toEqual({ descripcion: 'Solo descripción', criterios: '' });
  });

  it('ignora menciones a mitad de línea', () => {
    const r = dividirHistoria('Ver los Criterios de Aceptación más abajo');
    expect(r.criterios).toBe('');
  });
});

describe('armarDescripcion', () => {
  it('agrega Incidentes y Solución Puntual literales', () => {
    expect(armarDescripcion('Desc', ' INC1 ', ' Reinicio ')).toBe(
      'Desc\n\nIncidentes:\nINC1\n\nSolución Puntual:\nReinicio',
    );
  });

  it('omite Solución Puntual si viene vacía o en blanco', () => {
    expect(armarDescripcion('Desc', 'INC1')).toBe('Desc\n\nIncidentes:\nINC1');
    expect(armarDescripcion('Desc', 'INC1', '   ')).toBe('Desc\n\nIncidentes:\nINC1');
  });
});

describe('plantillaBase', () => {
  it('produce ambas secciones con los campos nuevos', () => {
    const r = plantillaBase('AUS - Falla', 'ctx', 'INC1', 'Fix');
    expect(r.descripcion).toContain('Incidentes:\nINC1');
    expect(r.descripcion).toContain('Solución Puntual:\nFix');
    expect(r.criterios.startsWith('Criterios de Aceptación:')).toBe(true);
  });
});
