/**
 * Configuración para desarrollo (`ng serve` / `ng build --configuration development`).
 * Reemplaza a environment.ts mediante fileReplacements en angular.json.
 */
export const environment = {
  groqApiKey: '',

  groqProxyUrl: 'https://plantilla-cierre-groq.plantilla-cierre-inc.workers.dev',

  groqModelo: 'openai/gpt-oss-20b',

  /**
   * Worker local de Claude: `wrangler dev` en proxy-groq/ (puerto 8787).
   * La clave de Anthropic vive solo en el Worker, nunca aquí.
   */
  claudeProxyUrl: 'http://localhost:8787/claude',
};
