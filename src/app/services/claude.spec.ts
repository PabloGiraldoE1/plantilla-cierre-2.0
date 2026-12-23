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
  });
});
