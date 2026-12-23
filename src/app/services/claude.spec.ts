import { TestBed } from '@angular/core/testing';
import { ClaudeError, ClaudeService } from './claude';
import { environment } from '../../environments/environment';

describe('ClaudeService', () => {
  let servicio: ClaudeService;
  const fetchOriginal = globalThis.fetch;
  const urlOriginal = environment.claudeProxyUrl;
  const datos = {
    aplicacionAfectada: 'AUS',
    tituloRaizal: 'AUS - Falla',
    incidentes: 'INC-1234 lentitud en reportes',
    solucionPuntual: 'Reinicio del pod',
    contextoTecnico: 'ms-reportes lanza error 500',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    servicio = TestBed.inject(ClaudeService);
    environment.claudeProxyUrl = 'https://proxy.ejemplo.dev/claude';
  });

  afterEach(() => {
    globalThis.fetch = fetchOriginal;
    environment.claudeProxyUrl = urlOriginal;
  });

  function responder(cuerpo: unknown, ok = true, status = 200): void {
    globalThis.fetch = (() =>
      Promise.resolve({
        ok,
        status,
        json: () => Promise.resolve(cuerpo),
      })) as unknown as typeof fetch;
  }

  it('devuelve la historia generada y no envía autorización', async () => {
    let cabeceras: Record<string, string> = {};
    globalThis.fetch = ((_url: string, opciones: RequestInit) => {
      cabeceras = opciones.headers as Record<string, string>;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ texto: '  Historia lista.  ' }),
      });
    }) as unknown as typeof fetch;

    await expect(servicio.generarHistoria(datos)).resolves.toBe('Historia lista.');
    expect(cabeceras['Authorization']).toBeUndefined();
  });

  it('envía incidentes y solución puntual en el cuerpo', async () => {
    let cuerpo: Record<string, unknown> = {};
    globalThis.fetch = ((_url: string, opciones: RequestInit) => {
      cuerpo = JSON.parse(opciones.body as string);
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ texto: 'ok' }),
      });
    }) as unknown as typeof fetch;

    await servicio.generarHistoria(datos);
    expect(cuerpo['incidentes']).toBe('INC-1234 lentitud en reportes');
    expect(cuerpo['solucionPuntual']).toBe('Reinicio del pod');
  });

  it('avisa cuando no hay proxy configurado', async () => {
    environment.claudeProxyUrl = '';

    await expect(servicio.generarHistoria(datos)).rejects.toMatchObject({
      codigo: 'sin-configurar',
    });
  });

  it('traduce el límite de peticiones (429)', async () => {
    responder({}, false, 429);

    await expect(servicio.generarHistoria(datos)).rejects.toMatchObject({ codigo: 'limite' });
  });

  it('usa el mensaje de error que envía el proxy', async () => {
    responder({ error: 'La imagen es demasiado grande.' }, false, 422);

    await expect(servicio.generarHistoria(datos)).rejects.toMatchObject({
      message: 'La imagen es demasiado grande.',
      codigo: 'rechazo',
    });
  });

  it('falla con código tiempo cuando se aborta la petición', async () => {
    globalThis.fetch = (() =>
      Promise.reject(new DOMException('abortado', 'AbortError'))) as unknown as typeof fetch;

    const error = await servicio.generarHistoria(datos).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ClaudeError);
    expect(error).toMatchObject({ codigo: 'tiempo' });
  });

  it('falla con código respuesta si el cuerpo no es JSON válido', async () => {
    globalThis.fetch = (() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.reject(new SyntaxError('JSON inválido')),
      })) as unknown as typeof fetch;

    const error = await servicio.generarHistoria(datos).catch((e: unknown) => e);
    expect(error).toMatchObject({ codigo: 'respuesta' });
  });

  it('envía los datos personales como marcadores y los restaura en la historia', async () => {
    let cuerpo: Record<string, unknown> = {};
    globalThis.fetch = ((_url: string, opciones: RequestInit) => {
      cuerpo = JSON.parse(opciones.body as string);
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ texto: 'Se contactó a [CORREO_1] por el P-26129959.' }),
      });
    }) as unknown as typeof fetch;

    const texto = await servicio.generarHistoria({
      ...datos,
      incidentes: 'INC-1 de ana@x.co, ticket P-26129959',
    });
    expect(cuerpo['incidentes']).toBe('INC-1 de [CORREO_1], ticket P-26129959');
    expect(texto).toBe('Se contactó a ana@x.co por el P-26129959.');
  });

  it('usa la ruta /claude aunque la URL configurada sea la raíz o termine en barra', async () => {
    const urls: string[] = [];
    globalThis.fetch = ((url: string) => {
      urls.push(url);
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ texto: 'ok' }) });
    }) as unknown as typeof fetch;

    environment.claudeProxyUrl = 'https://proxy.ejemplo.dev/';
    await servicio.generarHistoria(datos);
    environment.claudeProxyUrl = 'https://proxy.ejemplo.dev/claude/';
    await servicio.generarHistoria(datos);
    expect(urls).toEqual(['https://proxy.ejemplo.dev/claude', 'https://proxy.ejemplo.dev/claude']);
  });

  describe('mejorarTexto', () => {
    it('llama a /mejorar y devuelve el texto reescrito', async () => {
      let urlLlamada = '';
      let cuerpoEnviado = '';
      globalThis.fetch = ((url: string, opciones: RequestInit) => {
        urlLlamada = url;
        cuerpoEnviado = opciones.body as string;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ texto: ' Se reinició el pod. ' }),
        });
      }) as unknown as typeof fetch;

      const texto = await servicio.mejorarTexto('  se reinicio el pod ');
      expect(texto).toBe('Se reinició el pod.');
      expect(urlLlamada).toBe('https://proxy.ejemplo.dev/mejorar');
      expect(JSON.parse(cuerpoEnviado)).toEqual({ texto: 'se reinicio el pod' });
    });

    it('falla con código entrada si el texto está vacío', async () => {
      const error = await servicio.mejorarTexto('   ').catch((e: unknown) => e);
      expect(error).toMatchObject({ codigo: 'entrada' });
    });

    it('traduce el error del proxy', async () => {
      responder({ error: 'Se alcanzó el límite de uso de la IA.' }, false, 429);
      const error = await servicio.mejorarTexto('texto').catch((e: unknown) => e);
      expect(error).toMatchObject({ codigo: 'limite' });
    });

    it('traduce el código truncado del proxy sin devolver texto parcial', async () => {
      responder({ codigo: 'truncado', error: 'cortado' }, false, 502);
      const error = await servicio.mejorarTexto('texto').catch((e: unknown) => e);
      expect(error).toMatchObject({ codigo: 'truncado' });
    });

    it('no corta en silencio un texto demasiado largo', async () => {
      const error = await servicio.mejorarTexto('a'.repeat(4001)).catch((e: unknown) => e);
      expect(error).toMatchObject({ codigo: 'entrada' });
    });

    it('falla con código respuesta si el cuerpo no es JSON válido', async () => {
      globalThis.fetch = (() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.reject(new SyntaxError('JSON inválido')),
        })) as unknown as typeof fetch;
      const error = await servicio.mejorarTexto('texto').catch((e: unknown) => e);
      expect(error).toMatchObject({ codigo: 'respuesta' });
    });

    it('seudonimiza el texto enviado y restaura los datos en la respuesta', async () => {
      let cuerpoEnviado = '';
      globalThis.fetch = ((_url: string, opciones: RequestInit) => {
        cuerpoEnviado = opciones.body as string;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({ texto: 'Se escribió a [CORREO_1] y se llamó al [TELEFONO_1].' }),
        });
      }) as unknown as typeof fetch;

      const texto = await servicio.mejorarTexto('escribi a ana@x.co y llame al 3001234567');
      expect(JSON.parse(cuerpoEnviado)).toEqual({
        texto: 'escribi a [CORREO_1] y llame al [TELEFONO_1]',
      });
      expect(texto).toBe('Se escribió a ana@x.co y se llamó al 3001234567.');
    });

    it('lanza ClaudeError si la IA pierde un marcador, para conservar el texto original', async () => {
      responder({ texto: 'Se escribió al usuario.' });
      const error = await servicio.mejorarTexto('escribi a ana@x.co').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ClaudeError);
      expect(error).toMatchObject({ codigo: 'respuesta' });
    });

    it('no altera números de HU ni tickets', async () => {
      let cuerpoEnviado = '';
      globalThis.fetch = ((_url: string, opciones: RequestInit) => {
        cuerpoEnviado = opciones.body as string;
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ texto: 'ok' }) });
      }) as unknown as typeof fetch;
      await servicio.mejorarTexto('HU 1234567 y P-26129959');
      expect(JSON.parse(cuerpoEnviado)).toEqual({ texto: 'HU 1234567 y P-26129959' });
    });
  });
});
