/**
 * Configuración de producción.
 *
 * La clave de Anthropic vive SOLO en el Worker: no existe ni debe existir un
 * campo de clave en este archivo.
 */
export const environment = {
  /**
   * Proxy (Cloudflare Worker) que llama a Claude Haiku 5.5 para generar la
   * historia de Raizales.
   */
  claudeProxyUrl: 'https://plantilla-cierre-groq.plantilla-cierre-inc.workers.dev/claude',
};
