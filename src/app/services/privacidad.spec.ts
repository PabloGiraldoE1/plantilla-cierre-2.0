import { Seudonimizador } from './privacidad';

describe('Seudonimizador', () => {
  function aplicar(texto: string): { salida: string; s: Seudonimizador } {
    const s = new Seudonimizador();
    return { salida: s.aplicar(texto), s };
  }

  describe('datos que se enmascaran', () => {
    it('correos', () => {
      const { salida } = aplicar('Escribió juan.perez+x@correo.com.co por el caso');
      expect(salida).toBe('Escribió [CORREO_1] por el caso');
    });

    it('celulares colombianos con y sin prefijo y separadores', () => {
      const { salida } = aplicar('3001234567, +57 300 123 4567, 57-310-555-1234 y 320.555.1234');
      expect(salida).toBe('[TELEFONO_1], [TELEFONO_2], [TELEFONO_3] y [TELEFONO_4]');
    });

    it('tarjetas con y sin separadores', () => {
      const { salida } = aplicar('4111111111111111 / 4111 1111 1111 1111 / 4111-1111-1111-1111');
      expect(salida).toBe('[TARJETA_1] / [TARJETA_2] / [TARJETA_3]');
    });

    it('tarjeta de 15 dígitos formato 4-6-5', () => {
      expect(aplicar('3782 822463 10005').salida).toBe('[TARJETA_1]');
    });

    it('documento, NIT y póliza solo con etiqueta, conservando la etiqueta', () => {
      const { salida } = aplicar(
        'CC 1020304050, cédula: 52.123.456, NIT 900.123.456-7, póliza No. 123456789 y poliza 98765432',
      );
      expect(salida).toBe(
        'CC [DOCUMENTO_1], cédula: [DOCUMENTO_2], NIT [DOCUMENTO_3], póliza No. [DOCUMENTO_4] y poliza [DOCUMENTO_5]',
      );
    });

    it('reutiliza el marcador para el mismo valor', () => {
      const { salida, s } = aplicar('a@b.co y de nuevo a@b.co');
      expect(salida).toBe('[CORREO_1] y de nuevo [CORREO_1]');
      expect(s.total).toBe(1);
    });
  });

  describe('datos que NO se enmascaran', () => {
    it('números de HU de 6-7 dígitos', () => {
      const texto = 'Asociado a la HU 1234567 y a la 654321';
      expect(aplicar(texto).salida).toBe(texto);
    });

    it('tickets tipo P-26129959 e INC', () => {
      const texto = 'Ticket P-26129959 relacionado con INC-1234';
      expect(aplicar(texto).salida).toBe(texto);
    });

    it('números sueltos sin etiqueta y fechas', () => {
      const texto = 'Fueron 120000 registros el 2026-12-23 en 4500 ms';
      expect(aplicar(texto).salida).toBe(texto);
    });

    it('10 dígitos que no empiezan por 3', () => {
      const texto = 'Código 1234567890';
      expect(aplicar(texto).salida).toBe(texto);
    });

    it('etiqueta sin número o con número muy corto', () => {
      const texto = 'La póliza vencida y NIT 12';
      expect(aplicar(texto).salida).toBe(texto);
    });

    it('palabras que contienen la etiqueta (ej. "accion")', () => {
      const texto = 'La acción 1234567 se ejecutó';
      expect(aplicar(texto).salida).toBe(texto);
    });
  });

  describe('restaurar', () => {
    it('devuelve los valores originales', () => {
      const original = 'Contactar a ana@x.co al 3001234567 (CC 1020304050)';
      const { salida, s } = aplicar(original);
      expect(salida).not.toContain('ana@x.co');
      expect(s.restaurar(salida)).toBe(original);
    });

    it('deja intactos los marcadores desconocidos', () => {
      const s = new Seudonimizador();
      expect(s.restaurar('hola [CORREO_9]')).toBe('hola [CORREO_9]');
    });
  });

  describe('perdioMarcadores', () => {
    it('es false si la respuesta conserva todos los marcadores', () => {
      const { s } = aplicar('a@b.co y 3001234567');
      expect(s.perdioMarcadores('Se escribió a [CORREO_1] y [TELEFONO_1].')).toBe(false);
    });

    it('es true si falta alguno', () => {
      const { s } = aplicar('a@b.co y 3001234567');
      expect(s.perdioMarcadores('Se escribió a [CORREO_1].')).toBe(true);
    });

    it('es false si no se sustituyó nada', () => {
      const { s } = aplicar('texto sin datos');
      expect(s.perdioMarcadores('otro texto')).toBe(false);
    });
  });
});
