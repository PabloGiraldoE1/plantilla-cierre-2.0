/**
 * Seudonimización de datos personales antes de enviar texto al servicio de IA.
 *
 * Sustituye por marcadores (`[CORREO_1]`, `[TELEFONO_1]`, `[TARJETA_1]`, `[DOCUMENTO_1]`)
 * los datos que se detectan con patrones y los restaura en la respuesta.
 *
 * Limitaciones: es una red de seguridad basada en patrones, NO anonimiza el texto.
 * No detecta nombres, direcciones, placas ni números sin etiqueta (a propósito: los
 * números de HU y los tickets tipo P-26129959 deben quedar intactos).
 */

type Tipo = 'CORREO' | 'TELEFONO' | 'TARJETA' | 'DOCUMENTO';

const CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

/**
 * Tarjeta: 13-19 dígitos seguidos, o grupos 4-4-4-(1 a 7) / 4-6-5 con un mismo
 * separador (espacio o guion).
 */
const TARJETA =
  /(?<!\d)(?:\d{13,19}|\d{4}([ -])\d{4}\1\d{4}\1\d{1,7}|\d{4}([ -])\d{6}\2\d{4,5})(?!\d)/g;

/** Celular colombiano: 3 + 9 dígitos, con +57 / 57 opcional y separadores comunes. */
const TELEFONO = /(?<!\d)(?:\+?57[ -]?)?3\d{2}[ .-]?\d{3}[ .-]?\d{4}(?!\d)/g;

/**
 * Documento / NIT / póliza: solo si el número va precedido de su etiqueta.
 * Grupos: 1 = etiqueta con su separador, 2 = número.
 */
const DOCUMENTO =
  /(?<![\p{L}\d])((?:C\.?C\.?|c[eé]dula(?:\s+de\s+ciudadan[ií]a)?|NIT|N\.I\.T\.?|p[oó]liza)(?![\p{L}])(?:\s*(?:n[uú]mero|nro\.?|no\.?|n°|#))?[\s:.#-]*)(\d[\d.-]{3,}\d)/giu;

const MARCADOR = /\[(CORREO|TELEFONO|TARJETA|DOCUMENTO)_(\d+)\]/g;

/**
 * Convierte datos personales en marcadores y recuerda su valor real.
 * Una misma instancia sirve para varios campos: el mismo valor reutiliza su marcador.
 */
export class Seudonimizador {
  private readonly porMarcador = new Map<string, string>();
  private readonly porValor = new Map<string, string>();
  private readonly contadores: Record<Tipo, number> = {
    CORREO: 0,
    TELEFONO: 0,
    TARJETA: 0,
    DOCUMENTO: 0,
  };

  /** Cantidad de datos sustituidos hasta ahora. */
  get total(): number {
    return this.porMarcador.size;
  }

  /** Devuelve el texto con los datos personales sustituidos por marcadores. */
  aplicar(texto: string): string {
    return texto
      .replace(CORREO, (valor) => this.marcador('CORREO', valor))
      .replace(TARJETA, (valor) => this.marcador('TARJETA', valor))
      .replace(TELEFONO, (valor) => this.marcador('TELEFONO', valor))
      .replace(
        DOCUMENTO,
        (_todo, etiqueta: string, numero: string) =>
          etiqueta + this.marcador('DOCUMENTO', numero),
      );
  }

  /** Reemplaza los marcadores conocidos por su valor original; deja intactos los demás. */
  restaurar(texto: string): string {
    return texto.replace(MARCADOR, (marcador) => this.porMarcador.get(marcador) ?? marcador);
  }

  /** true si algún marcador enviado ya no aparece en el texto devuelto por la IA. */
  perdioMarcadores(texto: string): boolean {
    const presentes = new Set(texto.match(MARCADOR) ?? []);
    for (const marcador of this.porMarcador.keys()) {
      if (!presentes.has(marcador)) return true;
    }
    return false;
  }

  private marcador(tipo: Tipo, valor: string): string {
    const clave = `${tipo}:${valor}`;
    const existente = this.porValor.get(clave);
    if (existente) return existente;
    this.contadores[tipo] += 1;
    const marcador = `[${tipo}_${this.contadores[tipo]}]`;
    this.porValor.set(clave, marcador);
    this.porMarcador.set(marcador, valor);
    return marcador;
  }
}
