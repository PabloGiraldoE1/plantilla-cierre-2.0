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
});
