import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { startWith } from 'rxjs';
import { Icon, IconName } from '../icon/icon';
import { ClaudeError, ClaudeService, ImagenAnalisis } from '../../services/claude';
import { PageHeader } from '../ui/page-header/page-header';
import { Toast as ToastUi } from '../ui/toast/toast';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';
import { armarDescripcion, dividirHistoria, plantillaBase } from './texto-historia';
import { TiltDirective } from '../../directives/tilt';

interface ImagenCargada extends ImagenAnalisis {
  nombre: string;
}

interface Toast {
  mensaje: string;
  tipo: 'exito' | 'error';
}

const MAX_IMAGENES = 4;
const MAX_BYTES_ORIGINAL = 10 * 1024 * 1024;
const LADO_MAXIMO_PX = 1568;
const CALIDAD_JPEG = 0.85;
const TIPOS_IMAGEN = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_CAMPO = 200;
const MAX_CONTEXTO = 6000;
const MAX_INCIDENTES = 1000;
const MAX_SOLUCION = 6000;

/** Prefijo obligatorio del título: "<aplicación> - ". Vacío si no hay aplicación. */
function prefijoTitulo(aplicacion: string): string {
  const app = aplicacion.trim();
  return app ? `${app} - ` : '';
}

/** El título debe empezar con "<Aplicación Afectada> - " y tener texto después. */
function validarTitulo(control: AbstractControl<string>): ValidationErrors | null {
  const valor = control.value ?? '';
  if (!valor.trim()) return null; // lo cubre `required`

  const prefijo = prefijoTitulo(control.parent?.get('aplicacionAfectada')?.value ?? '');
  if (!prefijo) return null; // sin aplicación aún: el error está en ese campo
  if (!valor.startsWith(prefijo) || !valor.slice(prefijo.length).trim()) {
    return { formatoTitulo: true };
  }
  return null;
}

@Component({
  selector: 'app-plantilla-tecnica',
  imports: [
    TiltDirective,
    ReactiveFormsModule,
    Icon,
    PageHeader,
    ToastUi,
    EstadoVacio,
    TooltipDirective,
  ],
  templateUrl: './plantilla-tecnica.html',
  styleUrl: './plantilla-tecnica.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlantillaTecnicaComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly claude = inject(ClaudeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly maxCampo = MAX_CAMPO;
  protected readonly maxContexto = MAX_CONTEXTO;
  protected readonly maxIncidentes = MAX_INCIDENTES;
  protected readonly maxSolucion = MAX_SOLUCION;
  protected readonly maxImagenes = MAX_IMAGENES;

  readonly formulario = this.fb.group({
    aplicacionAfectada: ['', [Validators.required, Validators.maxLength(MAX_CAMPO)]],
    tituloRaizal: ['', [Validators.required, Validators.maxLength(MAX_CAMPO), validarTitulo]],
    incidentes: ['', [Validators.required, Validators.maxLength(MAX_INCIDENTES)]],
    solucionPuntual: ['', [Validators.maxLength(MAX_SOLUCION)]],
    contextoTecnico: ['', [Validators.required, Validators.maxLength(MAX_CONTEXTO)]],
  });

  readonly descripcionGenerada = signal('');
  readonly criteriosGenerados = signal('');
  readonly hayTexto = computed(() => !!this.descripcionGenerada() || !!this.criteriosGenerados());
  readonly generando = signal(false);
  readonly procesandoImagenes = signal(false);
  readonly toast = signal<Toast | null>(null);
  readonly imagenes = signal<ImagenCargada[]>([]);

  protected readonly iconoToast = computed<IconName>(() =>
    this.toast()?.tipo === 'error' ? 'alert' : 'check-circle',
  );
  protected readonly puedeAgregarImagenes = computed(() => this.imagenes().length < MAX_IMAGENES);

  private readonly aplicacion = toSignal(
    this.formulario.controls.aplicacionAfectada.valueChanges.pipe(
      startWith(this.formulario.controls.aplicacionAfectada.value),
    ),
    { initialValue: '' },
  );
  private readonly titulo = toSignal(
    this.formulario.controls.tituloRaizal.valueChanges.pipe(
      startWith(this.formulario.controls.tituloRaizal.value),
    ),
    { initialValue: '' },
  );
  private readonly incidentes = toSignal(
    this.formulario.controls.incidentes.valueChanges.pipe(
      startWith(this.formulario.controls.incidentes.value),
    ),
    { initialValue: '' },
  );
  private readonly solucion = toSignal(
    this.formulario.controls.solucionPuntual.valueChanges.pipe(
      startWith(this.formulario.controls.solucionPuntual.value),
    ),
    { initialValue: '' },
  );
  private readonly contexto = toSignal(
    this.formulario.controls.contextoTecnico.valueChanges.pipe(
      startWith(this.formulario.controls.contextoTecnico.value),
    ),
    { initialValue: '' },
  );

  protected readonly largoAplicacion = computed(() => this.aplicacion().length);
  protected readonly largoTitulo = computed(() => this.titulo().length);
  protected readonly largoIncidentes = computed(() => this.incidentes().length);
  protected readonly largoSolucion = computed(() => this.solucion().length);
  protected readonly largoContexto = computed(() => this.contexto().length);

  /** Aviso para lectores de pantalla: solo habla cuando quedan pocos caracteres. */
  private avisoLimite(largo: number, max: number): string {
    const restantes = max - largo;
    return restantes <= 20 ? `Quedan ${restantes} caracteres` : '';
  }

  protected readonly avisoLimiteAplicacion = computed(() =>
    this.avisoLimite(this.largoAplicacion(), MAX_CAMPO),
  );
  protected readonly avisoLimiteTitulo = computed(() =>
    this.avisoLimite(this.largoTitulo(), MAX_CAMPO),
  );
  protected readonly avisoLimiteIncidentes = computed(() =>
    this.avisoLimite(this.largoIncidentes(), MAX_INCIDENTES),
  );
  protected readonly avisoLimiteSolucion = computed(() =>
    this.avisoLimite(this.largoSolucion(), MAX_SOLUCION),
  );
  protected readonly avisoLimiteContexto = computed(() =>
    this.avisoLimite(this.largoContexto(), MAX_CONTEXTO),
  );

  private temporizadorToast: ReturnType<typeof setTimeout> | undefined;
  private prefijoAnterior = '';

  constructor() {
    this.destroyRef.onDestroy(() => clearTimeout(this.temporizadorToast));

    // Mantiene el prefijo "<app> - " del título sincronizado con la aplicación.
    this.formulario.controls.aplicacionAfectada.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((app) => this.sincronizarPrefijo(app));
  }

  private sincronizarPrefijo(app: string): void {
    const controlTitulo = this.formulario.controls.tituloRaizal;
    const actual = controlTitulo.value;
    const nuevoPrefijo = prefijoTitulo(app);
    const anterior = this.prefijoAnterior;

    if (actual === '' || (anterior && actual.startsWith(anterior))) {
      const resto = actual.slice(anterior.length);
      controlTitulo.setValue(nuevoPrefijo + (actual === '' ? '' : resto));
    } else {
      controlTitulo.updateValueAndValidity();
    }
    this.prefijoAnterior = nuevoPrefijo;
  }

  protected isFieldInvalid(
    nombre:
      'aplicacionAfectada' | 'tituloRaizal' | 'incidentes' | 'solucionPuntual' | 'contextoTecnico',
  ): boolean {
    const campo = this.formulario.controls[nombre];
    return campo.invalid && (campo.touched || campo.dirty);
  }

  protected async alSeleccionarImagenes(evento: Event): Promise<void> {
    if (!this.isBrowser) return;

    const input = evento.target as HTMLInputElement;
    const archivos = Array.from(input.files ?? []);
    input.value = ''; // permite volver a elegir el mismo archivo
    if (archivos.length === 0) return;

    const cupo = MAX_IMAGENES - this.imagenes().length;
    if (cupo <= 0) {
      this.mostrarToast(`Máximo ${MAX_IMAGENES} imágenes.`, 'error');
      return;
    }

    this.procesandoImagenes.set(true);
    const nuevas: ImagenCargada[] = [];
    let omitidasPorCupo = false;

    try {
      for (const archivo of archivos) {
        if (!TIPOS_IMAGEN.includes(archivo.type)) {
          this.mostrarToast(`"${archivo.name}" no es una imagen PNG, JPEG o WebP.`, 'error');
          continue;
        }
        if (archivo.size > MAX_BYTES_ORIGINAL) {
          this.mostrarToast(`"${archivo.name}" supera los 10 MB.`, 'error');
          continue;
        }
        if (nuevas.length >= cupo) {
          omitidasPorCupo = true;
          continue;
        }
        try {
          nuevas.push({ nombre: archivo.name, ...(await this.procesarImagen(archivo)) });
        } catch {
          this.mostrarToast(`No se pudo leer "${archivo.name}".`, 'error');
        }
      }
    } finally {
      this.procesandoImagenes.set(false);
    }

    if (nuevas.length > 0) this.imagenes.update((lista) => [...lista, ...nuevas]);
    if (omitidasPorCupo) this.mostrarToast(`Máximo ${MAX_IMAGENES} imágenes.`, 'error');
  }

  protected quitarImagen(indice: number): void {
    this.imagenes.update((lista) => lista.filter((_, i) => i !== indice));
  }

  /** Redimensiona (lado mayor <= 1568 px) y convierte a JPEG en base64 sin prefijo. */
  private async procesarImagen(archivo: File): Promise<ImagenAnalisis> {
    const url = URL.createObjectURL(archivo);
    try {
      const imagen = await new Promise<HTMLImageElement>((resolver, rechazar) => {
        const el = new Image();
        el.onload = () => resolver(el);
        el.onerror = () => rechazar(new Error('imagen ilegible'));
        el.src = url;
      });

      const escala = Math.min(1, LADO_MAXIMO_PX / Math.max(imagen.width, imagen.height));
      const ancho = Math.max(1, Math.round(imagen.width * escala));
      const alto = Math.max(1, Math.round(imagen.height * escala));

      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      const contexto = lienzo.getContext('2d');
      if (!contexto) throw new Error('canvas no disponible');

      // JPEG no admite transparencia: se rellena de blanco.
      contexto.fillStyle = '#ffffff';
      contexto.fillRect(0, 0, ancho, alto);
      contexto.drawImage(imagen, 0, 0, ancho, alto);

      const data = lienzo.toDataURL('image/jpeg', CALIDAD_JPEG).split(',')[1] ?? '';
      if (!data) throw new Error('conversión vacía');
      return { mediaType: 'image/jpeg', data };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  protected async generarTexto(): Promise<void> {
    if (this.generando()) return;

    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      this.mostrarToast('Por favor completa todos los campos obligatorios', 'error');
      return;
    }

    const { aplicacionAfectada, tituloRaizal, incidentes, solucionPuntual, contextoTecnico } =
      this.formulario.getRawValue();
    const solucion = solucionPuntual.trim();
    const datos = {
      aplicacionAfectada: aplicacionAfectada.trim(),
      tituloRaizal: tituloRaizal.trim(),
      incidentes: incidentes.trim(),
      ...(solucion ? { solucionPuntual: solucion } : {}),
      contextoTecnico: contextoTecnico.trim(),
      ...(this.imagenes().length > 0
        ? { imagenes: this.imagenes().map(({ mediaType, data }) => ({ mediaType, data })) }
        : {}),
    };

    this.generando.set(true);
    try {
      const partes = dividirHistoria(await this.claude.generarHistoria(datos));
      this.asignarSecciones({
        descripcion: armarDescripcion(partes.descripcion, datos.incidentes, solucion),
        criterios: partes.criterios,
      });
    } catch (error) {
      // Nunca bloquea: genera el texto base local y avisa del motivo.
      this.asignarSecciones(
        plantillaBase(datos.tituloRaizal, datos.contextoTecnico, datos.incidentes, solucion),
      );
      const mensaje = error instanceof ClaudeError ? error.message : 'No se pudo generar con IA.';
      this.mostrarToast(`${mensaje} Se generó el texto base.`, 'error');
    } finally {
      this.generando.set(false);
    }
  }

  private asignarSecciones(secciones: { descripcion: string; criterios: string }): void {
    this.descripcionGenerada.set(secciones.descripcion);
    this.criteriosGenerados.set(secciones.criterios);
  }

  protected copiarSeccion(seccion: 'descripcion' | 'criterios'): void {
    const nombre = seccion === 'descripcion' ? 'Descripción' : 'Criterios de Aceptación';
    const texto =
      seccion === 'descripcion' ? this.descripcionGenerada() : this.criteriosGenerados();
    if (!texto) {
      this.mostrarToast(`No hay texto en la sección ${nombre}`, 'error');
      return;
    }
    if (!this.isBrowser || !navigator.clipboard) {
      this.mostrarToast('No se pudo copiar: el portapapeles no está disponible.', 'error');
      return;
    }
    navigator.clipboard
      .writeText(texto)
      .then(() => this.mostrarToast(`Sección ${nombre} copiada al portapapeles`, 'exito'))
      .catch(() => this.mostrarToast(`No se pudo copiar la sección ${nombre}.`, 'error'));
  }

  protected limpiarFormulario(): void {
    this.formulario.reset();
    this.prefijoAnterior = '';
    this.imagenes.set([]);
    this.descripcionGenerada.set('');
    this.criteriosGenerados.set('');
  }

  private mostrarToast(mensaje: string, tipo: Toast['tipo']): void {
    clearTimeout(this.temporizadorToast);
    this.toast.set({ mensaje, tipo });
    // Los errores se muestran más tiempo para que el usuario pueda leer la causa.
    const duracion = tipo === 'error' ? 8000 : 3500;
    this.temporizadorToast = setTimeout(() => this.toast.set(null), duracion);
  }
}
