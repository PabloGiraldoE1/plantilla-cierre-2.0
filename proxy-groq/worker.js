/**
 * Proxy para la API de Claude (Cloudflare Worker).
 *
 * Sirve para que la clave NO viaje dentro del bundle de la aplicación:
 * vive aquí, como secreto del Worker.
 *
 * Rutas:
 *   POST /claude  -> Anthropic, Claude Haiku 5.5 (historia de usuario de raizal)
 *   POST /mejorar -> Anthropic, Claude Haiku 5.5 (reescritura de la solución del incidente)
 *   cualquier otra ruta -> 404
 *
 * Pasos (desde esta carpeta):
 *   1. npm install
 *   2. npm run dev                        (local; lee las claves de .dev.vars,
 *                                          copia .dev.vars.example)
 *   3. wrangler login                     (una sola vez)
 *   4. wrangler secret put ANTHROPIC_API_KEY  (clave sk-ant-...)
 *   5. npm run deploy
 *   6. Copia la URL que imprime wrangler + '/claude' en environment.claudeProxyUrl
 *
 * ORIGENES_PERMITIDOS limita quién puede usar el proxy. Ajusta la lista
 * con el dominio donde publicas la aplicación.
 */

import Anthropic from '@anthropic-ai/sdk';

const ORIGENES_PERMITIDOS = [
  'https://pablogiraldoe1.github.io',
  'http://localhost:4200',
  'http://localhost:4300',
];

export default {
  async fetch(request, env) {
    const origen = request.headers.get('Origin') || '';
    const permitido = ORIGENES_PERMITIDOS.includes(origen);
    const cors = {
      'Access-Control-Allow-Origin': permitido ? origen : ORIGENES_PERMITIDOS[0],
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== 'POST') {
      return json({ error: 'Método no permitido' }, 405, cors);
    }

    if (!permitido) {
      return json({ error: 'Origen no autorizado' }, 403, cors);
    }

    const { pathname } = new URL(request.url);
    if (pathname === '/claude') {
      return manejarClaude(request, env, cors);
    }
    if (pathname === '/mejorar') {
      return manejarMejorar(request, env, cors);
    }
    return json({ error: 'Ruta no encontrada' }, 404, cors);
  },
};

const MODELO_CLAUDE = 'claude-haiku-5-5';
const TIPOS_IMAGEN = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_IMAGENES = 4;
const MAX_BASE64 = 6_990_000; // ~5 MB decodificado

const INSTRUCCIONES = `Actúa como un Líder Técnico y redacta una historia de usuario partiendo del texto de Contexto Técnico (microservicios, base de datos o proceso y el error descrito), usando como referencia los conceptos INVEST y el lenguaje Gherkin.

Estructura de salida (respétala en este orden):

Título Raizal: <exactamente el Título Raizal recibido, sin cambios>

Descripción:
Yo como <rol del analista de operaciones o equipo de soporte>
Quiero <qué se necesita lograr>
Cómo <mediante qué actividad o ajuste técnico>
Para <beneficio o riesgo que se evita>

Criterios de Aceptación:
Escenario 1: <nombre>
Dado que ...
Cuando ...
Entonces ...
(3 escenarios en total: Escenario 1, Escenario 2 y Escenario 3, cada uno con Dado / Cuando / Entonces)

Casos de Prueba (Gherkin):
3 casos en español. El Caso 1 es positivo y los Casos 2 y 3 son complementarios. Cada uno con:
Característica: ...
Escenario: ...
Dado ...
Y ...
Cuando ...
Entonces ...
Y ...

Validación INVEST:
Independiente: ...
Negociable: ...
Valiosa: ...
Estimable: ...
Pequeña: ...
Testeable: ...
(una línea por cada criterio)

Reglas:
- No inventes sistemas, códigos ni datos que no estén en el contexto o en las imágenes.
- Conserva intactos los nombres de microservicios, códigos y siglas.
- Si hay imágenes, úsalas solo como evidencia del error.
- Incidentes y Solución puntual son contexto adicional: úsalos para redactar la descripción y los criterios, pero NO incluyas secciones "Incidentes:" ni "Solución Puntual:" en tu salida (el cliente las agrega).
- El encabezado Criterios de Aceptación: va en su propia línea, exactamente así.
- La salida es TEXTO PLANO: sin markdown (sin #, sin **, sin bloques de código). Cada encabezado de sección va en su propia línea. El texto se muestra en un <pre> y se copia a Azure DevOps.
- Responde solo con la historia, sin preámbulo ni comentarios finales.

Ejemplo de formato (resumido):
Título Raizal: Cotizador educación - Ajuste para cargue de versión de Agente Dynatrace en ms-ayv-rentas en DockerFile del servicio
Descripción:
Yo como equipo de soporte y operación de la plataforma de rentas
Quiero ajustar la imagen base utilizada por el servicio ms-ayv-rentas para controlar la versión del agente Dynatrace
Cómo una actividad de aseguramiento de la configuración del DockerFile
Para garantizar la estabilidad de la Virtual Machine
Criterios de Aceptación:
Escenario 1: Despliegue de imagen con versión controlada del agente
Dado que el DockerFile de ms-ayv-rentas define la versión del agente
Cuando se construye y despliega la imagen
Entonces el servicio carga la versión definida del agente Dynatrace`;

async function manejarClaude(request, env, cors) {
  if (!env.ANTHROPIC_API_KEY) {
    return json({ error: 'La clave de Anthropic no está configurada en el proxy.' }, 500, cors);
  }

  let cuerpo;
  try {
    cuerpo = await request.json();
  } catch {
    return json({ error: 'Cuerpo inválido' }, 400, cors);
  }

  const invalido = validarEntradaClaude(cuerpo);
  if (invalido) {
    return json({ error: invalido }, 400, cors);
  }

  const imagenes = cuerpo.imagenes ?? [];
  const bloquesImagen = imagenes.map((img) => ({
    type: 'image',
    source: { type: 'base64', media_type: img.mediaType, data: img.data },
  }));

  let texto =
    `Aplicación afectada: ${cuerpo.aplicacionAfectada}\n` +
    `Título Raizal: ${cuerpo.tituloRaizal}\n` +
    `Incidentes:\n${cuerpo.incidentes}\n` +
    `Contexto técnico del error:\n${cuerpo.contextoTecnico}`;
  if (typeof cuerpo.solucionPuntual === 'string' && cuerpo.solucionPuntual.trim() !== '') {
    texto += `\nSolución puntual:\n${cuerpo.solucionPuntual}`;
  }
  if (imagenes.length > 0) {
    texto += `\n(Se adjuntan ${imagenes.length} imágenes de evidencia)`;
  }

  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    const response = await client.messages.create({
      model: MODELO_CLAUDE,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      system: INSTRUCCIONES,
      messages: [{ role: 'user', content: [...bloquesImagen, { type: 'text', text: texto }] }],
    });

    if (response.stop_reason === 'refusal') {
      return json({ error: 'El modelo no pudo atender esta solicitud.' }, 422, cors);
    }

    const resultado = response.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
      .trim();

    if (!resultado) {
      return json({ error: 'El servicio de IA devolvió una respuesta vacía.' }, 502, cors);
    }
    return json({ texto: resultado }, 200, cors);
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return json(
        { error: 'La clave de Anthropic configurada en el proxy fue rechazada.' },
        401,
        cors,
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      return json(
        { error: 'Se alcanzó el límite de uso de la IA. Intenta de nuevo en un momento.' },
        429,
        cors,
      );
    }
    if (error instanceof Anthropic.BadRequestError) {
      console.error('Anthropic BadRequestError:', error.message);
      return json({ error: 'La solicitud a la IA no fue válida.' }, 400, cors);
    }
    if (error instanceof Anthropic.APIError) {
      console.error('Anthropic APIError:', error.status, error.message);
      return json({ error: 'El servicio de IA no está disponible en este momento.' }, 502, cors);
    }
    console.error('Error inesperado en /claude:', error);
    return json({ error: 'Ocurrió un error inesperado al generar la historia.' }, 502, cors);
  }
}

/** Devuelve un mensaje en español si la entrada no cumple el contrato; si es válida, null. */
function validarEntradaClaude(c) {
  if (!c || typeof c !== 'object') return 'Cuerpo inválido';
  const campos = [
    ['aplicacionAfectada', 200],
    ['tituloRaizal', 200],
    ['incidentes', 1000],
    ['contextoTecnico', 6000],
  ];
  for (const [campo, max] of campos) {
    const v = c[campo];
    if (typeof v !== 'string' || v.trim() === '') return `El campo ${campo} es obligatorio.`;
    if (v.length > max) return `El campo ${campo} supera los ${max} caracteres.`;
  }
  if (c.solucionPuntual !== undefined && c.solucionPuntual !== null) {
    if (typeof c.solucionPuntual !== 'string') return 'El campo solucionPuntual debe ser texto.';
    if (c.solucionPuntual.length > 6000)
      return 'El campo solucionPuntual supera los 6000 caracteres.';
  }
  if (c.imagenes === undefined || c.imagenes === null) return null;
  if (!Array.isArray(c.imagenes)) return 'El campo imagenes debe ser una lista.';
  if (c.imagenes.length > MAX_IMAGENES) return `Máximo ${MAX_IMAGENES} imágenes.`;
  for (const img of c.imagenes) {
    if (!img || typeof img !== 'object') return 'Imagen inválida.';
    if (!TIPOS_IMAGEN.includes(img.mediaType)) return 'Tipo de imagen no soportado.';
    if (typeof img.data !== 'string' || img.data === '') return 'Imagen vacía o inválida.';
    if (img.data.length > MAX_BASE64) return 'Cada imagen debe pesar máximo 5 MB.';
  }
  return null;
}

function json(datos, estado, cors) {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}

const LARGO_MAXIMO_MEJORAR = 4000;

const INSTRUCCIONES_MEJORAR = [
  'Eres un editor técnico de una mesa de servicio de seguros.',
  'Reescribe la descripción de la solución de un incidente para que quede clara,',
  'profesional y bien redactada, lista para enviarse al usuario final.',
  '',
  'Reglas estrictas:',
  '- No inventes información: no agregues causas, fechas, sistemas ni acciones que no estén en el texto original.',
  '- Conserva intactos los datos técnicos: códigos, números de HU, nombres de aplicativos, colas, servicios y siglas.',
  '- Corrige ortografía, tildes, puntuación y gramática.',
  '- Usa un tono formal e impersonal, en pasado ("se identificó", "se aplicó", "se validó").',
  '- Escribe en español de Colombia, entre 1 y 2 párrafos, sin viñetas ni encabezados.',
  '- No agregues saludos, despedidas ni frases de cierre: eso lo añade la plantilla.',
  '- Si el texto original está vacío o no describe una solución, devuélvelo tal cual.',
  '',
  'Responde ÚNICAMENTE con el texto reescrito, sin comillas ni comentarios.',
].join('\n');

const MAX_TOKENS_MEJORAR = 4096;

/** Heurística anti-truncamiento: largo razonable y cierre de frase. */
function pareceCompleto(resultado, original) {
  if (!resultado) return true; // lo vacío se trata aparte
  // Si la entrada es sustancial, una salida muy corta indica corte.
  if (original.length >= 200 && resultado.length < original.length * 0.3) return false;
  // Debe terminar en signo de cierre (permitiendo comillas/paréntesis finales).
  return /[.!?…:;)"'»\]]$/.test(resultado) || original.length < 40;
}

async function manejarMejorar(request, env, cors) {
  if (!env.ANTHROPIC_API_KEY) {
    return json({ error: 'La clave de Anthropic no está configurada en el proxy.' }, 500, cors);
  }

  let cuerpo;
  try {
    cuerpo = await request.json();
  } catch {
    return json({ error: 'Cuerpo inválido' }, 400, cors);
  }

  const original = typeof cuerpo?.texto === 'string' ? cuerpo.texto.trim() : '';
  if (!original) {
    return json({ error: 'Escribe la solución antes de mejorarla.' }, 400, cors);
  }
  if (original.length > LARGO_MAXIMO_MEJORAR) {
    return json({ error: `El texto supera los ${LARGO_MAXIMO_MEJORAR} caracteres.` }, 400, cors);
  }

  try {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 1, timeout: 20000 });

    // Primer intento con margen amplio; si se corta, un segundo con el doble.
    // Nunca se devuelve una respuesta parcial.
    const presupuestos = [MAX_TOKENS_MEJORAR, MAX_TOKENS_MEJORAR * 2];
    for (let intento = 0; intento < presupuestos.length; intento++) {
      const response = await client.messages.create({
        model: MODELO_CLAUDE,
        max_tokens: presupuestos[intento],
        system: INSTRUCCIONES_MEJORAR,
        messages: [{ role: 'user', content: original }],
      });

      console.log(
        `/mejorar intento=${intento + 1} stop_reason=${response.stop_reason} output_tokens=${response.usage?.output_tokens}`,
      );

      if (response.stop_reason === 'refusal') {
        return json({ error: 'El modelo no pudo atender esta solicitud.' }, 422, cors);
      }

      const resultado = response.content
        .filter((b) => b.type === 'text')
        .map((b) => b.text)
        .join('')
        .trim();

      if (response.stop_reason === 'max_tokens' || !pareceCompleto(resultado, original)) {
        continue;
      }
      if (!resultado) {
        return json({ error: 'El servicio de IA devolvió una respuesta vacía.' }, 502, cors);
      }
      return json({ texto: resultado }, 200, cors);
    }

    return json(
      {
        codigo: 'truncado',
        error: 'La IA no pudo completar el texto. Se conservará el texto original.',
      },
      502,
      cors,
    );
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return json(
        { error: 'La clave de Anthropic configurada en el proxy fue rechazada.' },
        401,
        cors,
      );
    }
    if (error instanceof Anthropic.RateLimitError) {
      return json(
        { error: 'Se alcanzó el límite de uso de la IA. Intenta de nuevo en un momento.' },
        429,
        cors,
      );
    }
    if (error instanceof Anthropic.APIError) {
      console.error('Anthropic APIError en /mejorar:', error.status, error.message);
      return json({ error: 'El servicio de IA no está disponible en este momento.' }, 502, cors);
    }
    console.error('Error inesperado en /mejorar:', error);
    return json({ error: 'Ocurrió un error inesperado al mejorar el texto.' }, 502, cors);
  }
}
