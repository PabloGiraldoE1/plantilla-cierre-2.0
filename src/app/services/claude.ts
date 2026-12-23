import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '../../environments/environment';
import { Seudonimizador } from './privacidad';

/** Error de la generación con Claude, con un mensaje listo para mostrar al analista. */
export class ClaudeError extends Error {
  constructor(
    message: string,
    readonly codigo:
      | 'sin-configurar'
      | 'clave'
      | 'limite'
      | 'red'
      | 'tiempo'
      | 'respuesta'
      | 'rechazo'
      | 'entrada'
      | 'truncado',
  ) {
    super(message);
    this.name = 'ClaudeError';
  }
}

/** Imagen ya procesada: JPEG en base64 sin el prefijo `data:`. */
export interface ImagenAnalisis {
  mediaType: 'image/jpeg';
  data: string;
}

export interface DatosHistoria {
  aplicacionAfectada: string;
  tituloRaizal: string;
  incidentes: string;
  solucionPuntual?: string;
  contextoTecnico: string;
  imagenes?: ImagenAnalisis[];
}

const TIEMPO_MAXIMO_MS = 90000;
/** Cubre el reintento del proxy cuando la respuesta sale cortada. */
const TIEMPO_MAXIMO_MEJORAR_MS = 45000;
const LARGO_MAXIMO_MEJORAR = 4000;

/** Rutas del proxy; la configuración puede apuntar a cualquiera de ellas o a la raíz. */
const RUTAS_PROXY = ['claude', 'mejorar'] as const;
type RutaProxy = (typeof RUTAS_PROXY)[number];

/** Construye la URL de una ruta del proxy a partir de la URL configurada. */
function urlProxy(ruta: RutaProxy): string {
  const base = environment.claudeProxyUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(new RegExp(`/(?:${RUTAS_PROXY.join('|')})$`), '');
  return `${base}/${ruta}`;
}

/**
 * Genera la historia de un Raizal a través de un proxy propio.
 * La clave de Anthropic vive solo en el Worker: este servicio nunca envía
 * cabeceras de autorización ni claves.
 */
@Injectable({ providedIn: 'root' })
export class ClaudeService {
  private platformId = inject(PLATFORM_ID);
  private isBrowser = isPlatformBrowser(this.platformId);

  /** Indica si hay una URL de proxy configurada. */
  get estaConfigurado(): boolean {
    return !!environment.claudeProxyUrl;
  }

  /**
   * Devuelve la historia generada.
   * @throws ClaudeError con un mensaje ya listo para mostrar al usuario.
   */
  async generarHistoria(datos: DatosHistoria): Promise<string> {
    if (!this.isBrowser) {
      throw new ClaudeError('La generación con IA solo está disponible en el navegador.', 'red');
    }

    if (!this.estaConfigurado) {
      throw new ClaudeError(
        'La generación con IA no está configurada. Revisa src/environments/environment.ts',
        'sin-configurar',
      );
    }

    const seudonimizador = new Seudonimizador();
    const datosSeguros: DatosHistoria = {
      ...datos,
      aplicacionAfectada: seudonimizador.aplicar(datos.aplicacionAfectada),
      tituloRaizal: seudonimizador.aplicar(datos.tituloRaizal),
      incidentes: seudonimizador.aplicar(datos.incidentes),
      solucionPuntual:
        datos.solucionPuntual === undefined
          ? undefined
          : seudonimizador.aplicar(datos.solucionPuntual),
      contextoTecnico: seudonimizador.aplicar(datos.contextoTecnico),
    };

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TIEMPO_MAXIMO_MS);

    try {
      const respuesta = await fetch(urlProxy('claude'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controlador.signal,
        body: JSON.stringify(datosSeguros),
      });

      if (!respuesta.ok) {
        const mensaje = await this.leerError(respuesta);
        throw this.traducirEstado(respuesta.status, mensaje);
      }

      const cuerpo: unknown = await respuesta.json().catch(() => null);
      const texto =
        typeof cuerpo === 'object' && cuerpo !== null
          ? (cuerpo as { texto?: unknown }).texto
          : undefined;

      if (typeof texto !== 'string' || !texto.trim()) {
        throw new ClaudeError('El servicio no devolvió texto. Inténtalo de nuevo.', 'respuesta');
      }

      return seudonimizador.restaurar(texto.trim());
    } catch (error) {
      if (error instanceof ClaudeError) throw error;

      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ClaudeError('El servicio tardó demasiado en responder.', 'tiempo');
      }

      throw new ClaudeError('No se pudo conectar con el servicio de generación.', 'red');
    } finally {
      clearTimeout(temporizador);
    }
  }

  /**
   * Devuelve la descripción de la solución reescrita (ruta `/mejorar` del proxy).
   * @throws ClaudeError con un mensaje ya listo para mostrar al usuario.
   */
  async mejorarTexto(texto: string): Promise<string> {
    if (!this.isBrowser) {
      throw new ClaudeError('La mejora de texto solo está disponible en el navegador.', 'red');
    }
    if (!this.estaConfigurado) {
      throw new ClaudeError(
        'La mejora con IA no está configurada. Revisa src/environments/environment.ts',
        'sin-configurar',
      );
    }

    const original = texto.trim();
    if (!original) {
      throw new ClaudeError('Escribe la solución antes de mejorarla.', 'entrada');
    }

    if (original.length > LARGO_MAXIMO_MEJORAR) {
      throw new ClaudeError(
        `La solución supera los ${LARGO_MAXIMO_MEJORAR} caracteres; acórtala para mejorarla con IA.`,
        'entrada',
      );
    }

    const seudonimizador = new Seudonimizador();
    const textoSeguro = seudonimizador.aplicar(original);
    const url = urlProxy('mejorar');
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), TIEMPO_MAXIMO_MEJORAR_MS);

    try {
      const respuesta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controlador.signal,
        body: JSON.stringify({ texto: textoSeguro }),
      });

      if (!respuesta.ok) {
        const cuerpoError: unknown = await respuesta.json().catch(() => null);
        const datosError =
          typeof cuerpoError === 'object' && cuerpoError !== null
            ? (cuerpoError as { codigo?: unknown; error?: unknown })
            : {};
        if (datosError.codigo === 'truncado') {
          throw new ClaudeError(
            'La IA no pudo completar el texto. Se conservó tu texto original; inténtalo de nuevo.',
            'truncado',
          );
        }
        const mensaje = typeof datosError.error === 'string' ? datosError.error.trim() : '';
        throw this.traducirEstado(respuesta.status, mensaje);
      }

      const cuerpo: unknown = await respuesta.json().catch(() => null);
      const mejorado =
        typeof cuerpo === 'object' && cuerpo !== null
          ? (cuerpo as { texto?: unknown }).texto
          : undefined;

      if (typeof mejorado !== 'string' || !mejorado.trim()) {
        throw new ClaudeError('El servicio no devolvió texto. Inténtalo de nuevo.', 'respuesta');
      }

      // Si la IA descartó algún marcador, restaurar dejaría datos incompletos: se conserva el original.
      if (seudonimizador.perdioMarcadores(mejorado)) {
        throw new ClaudeError(
          'La IA no conservó todos los datos del texto. Se conservó tu texto original.',
          'respuesta',
        );
      }
      return seudonimizador.restaurar(mejorado.trim());
    } catch (error) {
      if (error instanceof ClaudeError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ClaudeError('El servicio tardó demasiado en responder.', 'tiempo');
      }
      throw new ClaudeError('No se pudo conectar con el servicio de mejora de texto.', 'red');
    } finally {
      clearTimeout(temporizador);
    }
  }

  /** Extrae el `error` en español que envía el proxy, si existe. */
  private async leerError(respuesta: Response): Promise<string> {
    try {
      const cuerpo: unknown = await respuesta.json();
      const mensaje =
        typeof cuerpo === 'object' && cuerpo !== null
          ? (cuerpo as { error?: unknown }).error
          : undefined;
      return typeof mensaje === 'string' ? mensaje.trim() : '';
    } catch {
      return '';
    }
  }

  private traducirEstado(estado: number, mensaje: string): ClaudeError {
    switch (estado) {
      case 400:
        return new ClaudeError(
          mensaje || 'Los datos enviados no son válidos. Revísalos e inténtalo de nuevo.',
          'entrada',
        );
      case 422:
        return new ClaudeError(
          mensaje || 'El servicio no pudo procesar la información enviada.',
          'rechazo',
        );
      case 401:
      case 403:
        return new ClaudeError(mensaje || 'El servicio de IA no tiene acceso autorizado.', 'clave');
      case 429:
        return new ClaudeError(
          mensaje || 'Se alcanzó el límite de uso del servicio. Intenta de nuevo en unos minutos.',
          'limite',
        );
      default:
        return new ClaudeError(mensaje || `El servicio respondió con un error (${estado}).`, 'red');
    }
  }
}
