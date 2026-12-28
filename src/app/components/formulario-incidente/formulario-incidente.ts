import {
  Component,
  OnInit,
  OnDestroy,
  effect,
  inject,
  signal,
  computed,
  untracked,
  ChangeDetectionStrategy,
} from '@angular/core';

import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { IncidenteService } from '../../services/incidente';
import { Storage } from '../../services/storage';
import { IncidenteCompartido } from '../../services/incidente-compartido';
import { Incidente, LONGITUD_MAXIMA_NOMBRE } from '../../models/incidente';
import { AgrupadorItem } from '../../models/equipo';
import { BackendApiService, HURaizal } from '../../services/backend-api';
import { Icon } from '../icon/icon';
import { EquipoService } from '../../services/equipo';
import { ClaudeError, ClaudeService } from '../../services/claude';
import { construirPlantilla } from '../../services/plantilla-cierre';
import { PageHeader } from '../ui/page-header/page-header';
import { Toast, TipoToast } from '../ui/toast/toast';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';
import { TiltDirective } from '../../directives/tilt';

// La plantilla vive en un servicio compartido; se re-exporta por compatibilidad.
export { construirPlantilla, MENSAJE_CIERRE } from '../../services/plantilla-cierre';
export type { DatosPlantilla } from '../../services/plantilla-cierre';

@Component({
  selector: 'app-formulario-incidente',
  imports: [
    TiltDirective,
    ReactiveFormsModule,
    RouterLink,
    Icon,
    PageHeader,
    Toast,
    EstadoVacio,
    TooltipDirective,
  ],
  templateUrl: './formulario-incidente.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './formulario-incidente.scss',
})
export class FormularioIncidente implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();
  formulario!: FormGroup;
  textoGenerado: string = '';
  toastMessage: string = '';
  mostrarToast: boolean = false;
  /** Define el icono y el color del toast. */
  tipoToast: TipoToast = 'exito';
  readonly longitudMaximaNombre = LONGITUD_MAXIMA_NOMBRE;
  private temporizadorToast: ReturnType<typeof setTimeout> | undefined;

  private readonly fb = inject(FormBuilder);
  readonly incidenteService = inject(IncidenteService);
  private readonly storageService = inject(Storage);
  private readonly incidenteCompartido = inject(IncidenteCompartido);
  private readonly backendApi = inject(BackendApiService);
  private readonly equipoService = inject(EquipoService);
  private readonly claude = inject(ClaudeService);
  /** true mientras Claude reescribe la descripción, antes de armar el texto final. */
  readonly generandoTexto = signal<boolean>(false);

  readonly equipo = this.equipoService.equipo;
  /** El equipo consulta su catálogo de raizales en un panel junto al formulario. */
  readonly tieneRaizales = computed(() => !!this.equipo().panelRaizales);
  readonly tieneAgrupadores = computed(() => (this.equipo().agrupadores?.length ?? 0) > 0);

  // Selector de agrupador
  readonly busquedaAgrupador = signal<string>('');
  readonly agrupadorSeleccionado = signal<AgrupadorItem | null>(null);
  readonly agrupadoresFiltrados = computed(() => {
    this.equipoService.equipoId();
    return this.incidenteService.filtrarCatalogo(this.busquedaAgrupador());
  });
  readonly totalAgrupadores = computed(() => this.equipo().agrupadores?.length ?? 0);
  /** Texto 'ID|Nombre' del agrupador elegido, listo para copiar. */
  readonly agrupadorTexto = computed(() => {
    const item = this.agrupadorSeleccionado();
    return item ? this.incidenteService.formatearAgrupador(item) : '';
  });
  // Panel de consulta de raizales: no forma parte del formulario ni del texto generado.
  readonly raizalesDisponibles = signal<HURaizal[]>([]);
  readonly busquedaRaizal = signal<string>('');
  /** Número de la última raizal copiada (se resalta en la lista). */
  readonly raizalCopiada = signal<string>('');
  readonly raizalesFiltradas = computed(() => {
    const term = this.incidenteService.normalizar(this.busquedaRaizal());
    return this.raizalesDisponibles()
      .filter((r) =>
        this.incidenteService
          .normalizar(`${r.numero_historia} ${r.descripcion}`)
          .includes(term),
      )
      .sort((a, b) => Number(a.numero_historia) - Number(b.numero_historia));
  });
  private equipoPrevio = this.equipoService.equipoId();

  constructor() {
    // Al cambiar de equipo: se descarta el formulario y se relee el catálogo.
    effect(() => {
      const id = this.equipoService.equipoId();
      if (id === this.equipoPrevio) return;
      this.equipoPrevio = id;
      untracked(() => {
        // Se conserva el borrador persistido de cada equipo: se reinicia el formulario
        // en silencio y se restaura el borrador del equipo recién activado (si existe).
        this.reiniciarFormulario(false);
        this.cargarBorrador();
        this.cargarRaizales();
      });
    });
  }

  ngOnInit(): void {
    this.inicializarFormulario();
    this.cargarBorrador();
    this.cargarIncidenteRecuperado();
    this.cargarRaizales();
    this.formulario.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((valores) => this.incidenteCompartido.setBorrador(valores));
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizadorToast);
    this.destroy$.next();
    this.destroy$.complete();
  }

  cargarBorrador(): void {
    // No pisa un incidente recuperado del historial.
    if (this.incidenteCompartido.getIncidente()) return;
    const borrador = this.incidenteCompartido.getBorrador();
    if (!borrador) return;
    this.formulario.patchValue(borrador, { emitEvent: false });
    this.restaurarAgrupador(borrador.agrupador);
  }

  cargarIncidenteRecuperado(): void {
    const incidente = this.incidenteCompartido.getIncidente();
    if (incidente) {
      this.formulario.patchValue(incidente);
      this.restaurarAgrupador(incidente.agrupador);
      this.incidenteCompartido.limpiarIncidente();
      // La suscripción a cambios aún no existe: se fija el borrador para no perder lo recuperado.
      this.incidenteCompartido.setBorrador(this.formulario.value);
      this.showToast('Incidente recuperado en el formulario', 'exito');
    }
  }

  inicializarFormulario(): void {
    this.formulario = this.fb.group({
      descripcionSolucion: ['', Validators.required],
      confirmacionUsuario: ['Si', Validators.required],
      agrupador: [''],
      nombre: [''],
    });
  }

  // ===== GENERAR TEXTO =========================================
  async generarTexto(): Promise<void> {
    // Guarda de reentrada: evita generar dos veces en paralelo (doble clic mientras la IA responde).
    if (this.generandoTexto()) return;

    if (this.formulario.invalid) {
      this.showToast('Por favor completa todos los campos obligatorios');
      this.marcarCamposComoTocados();
      return;
    }

    const v = this.formulario.value;
    const equipoAlIniciar = this.equipoService.equipoId();
    this.generandoTexto.set(true);
    try {
      const descripcion = await this.mejorarDescripcionSiAplica(v.descripcionSolucion);
      // Si durante la espera se cambió de equipo o se limpió el formulario, el resultado ya no aplica.
      if (
        this.equipoService.equipoId() !== equipoAlIniciar ||
        !this.formulario.get('descripcionSolucion')?.value
      ) {
        return;
      }
      this.textoGenerado = construirPlantilla({
        descripcion,
        confirmacionUsuario: v.confirmacionUsuario,
      });
    } finally {
      this.generandoTexto.set(false);
    }
  }

  /**
   * Mejora la redacción con Claude. Si el servicio no está disponible o falla,
   * devuelve el texto original: nunca bloquea la generación del cierre.
   */
  private async mejorarDescripcionSiAplica(
    descripcionOriginal: string | null | undefined,
  ): Promise<string> {
    const original = (descripcionOriginal || '').trim();
    if (!original || !this.claude.estaConfigurado) return original;

    try {
      return await this.claude.mejorarTexto(original);
    } catch (error) {
      this.showToast(
        error instanceof ClaudeError
          ? error.message
          : 'No se pudo mejorar el texto; se usó la redacción original.',
      );
      return original;
    }
  }

  guardarIncidente(): void {
    if (this.formulario.invalid) {
      this.showToast('Completa el formulario antes de guardar');
      return;
    }
    const incidente: Incidente = { ...this.formulario.value };
    // Registros sin agrupador no llevan el campo (retrocompatible con el historial existente).
    if (!incidente.agrupador) delete incidente.agrupador;
    // `=== false`: tolera versiones de Storage que devuelven void.
    if (this.storageService.guardarIncidente(incidente) === false) {
      this.showToast('No se pudo guardar el incidente. Revisa el almacenamiento del navegador.', 'error');
      return;
    }
    this.showToast('Incidente guardado exitosamente', 'exito');
    this.limpiarFormulario();
  }

  async copiarAlPortapapeles(): Promise<void> {
    if (!this.textoGenerado) {
      this.showToast('Primero genera el texto');
      return;
    }
    await this.copiarTexto(this.textoGenerado, 'Texto copiado al portapapeles');
  }

  async copiarAgrupador(): Promise<void> {
    const texto = this.agrupadorTexto();
    if (!texto) {
      this.showToast('Selecciona un agrupador primero');
      return;
    }
    await this.copiarTexto(texto, 'Agrupador copiado: ' + texto);
  }

  /** Escribe en el portapapeles; si el navegador lo rechaza (permisos, contexto inseguro) avisa. */
  private async copiarTexto(texto: string, mensajeExito: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(texto);
      this.showToast(mensajeExito, 'exito');
      return true;
    } catch (error) {
      console.error('No se pudo copiar al portapapeles:', error);
      this.showToast('No se pudo copiar. Selecciona el texto y cópialo manualmente (Ctrl+C).');
      return false;
    }
  }

  // ===== AGRUPADORES ==========================================
  filtrarAgrupadores(event: Event): void {
    this.busquedaAgrupador.set((event.target as HTMLInputElement).value);
  }

  seleccionarAgrupador(item: AgrupadorItem): void {
    this.agrupadorSeleccionado.set(item);
    this.formulario.patchValue({ agrupador: this.incidenteService.formatearAgrupador(item) });
  }

  quitarAgrupador(): void {
    this.agrupadorSeleccionado.set(null);
    this.formulario.patchValue({ agrupador: '' });
  }

  /** Restaura la selección desde un valor 'ID|Nombre' guardado (borrador o historial). */
  private restaurarAgrupador(valor: string | undefined): void {
    this.agrupadorSeleccionado.set(valor ? this.incidenteService.buscarAgrupador(valor) : null);
  }

  /** Limpieza manual o tras guardar: además descarta el borrador persistido del equipo. */
  limpiarFormulario(): void {
    this.reiniciarFormulario();
    this.incidenteCompartido.descartarBorrador();
  }

  /** Reinicia campos y estado de UI sin tocar el borrador persistido. */
  private reiniciarFormulario(emitEvent = true): void {
    this.formulario.reset(
      { descripcionSolucion: '', confirmacionUsuario: 'Si', agrupador: '', nombre: '' },
      { emitEvent },
    );
    this.textoGenerado = '';
    this.agrupadorSeleccionado.set(null);
    this.busquedaAgrupador.set('');
    this.busquedaRaizal.set('');
    this.raizalCopiada.set('');
  }

  private marcarCamposComoTocados(): void {
    Object.keys(this.formulario.controls).forEach((k) => this.formulario.get(k)?.markAsTouched());
  }

  showToast(message: string, tipo: TipoToast = 'aviso'): void {
    this.toastMessage = message;
    this.tipoToast = tipo;
    this.mostrarToast = true;
    const duration = message.length > 100 ? 6000 : 3500;
    clearTimeout(this.temporizadorToast);
    this.temporizadorToast = setTimeout(() => {
      this.mostrarToast = false;
    }, duration);
  }

  isFieldInvalid(fieldName: string): boolean {
    const f = this.formulario.get(fieldName);
    return !!(f && f.invalid && f.touched);
  }

  // ===== RAIZALES =============================================
  cargarRaizales(): void {
    this.backendApi
      .obtenerTodasLasRaizales()
      .pipe(takeUntil(this.destroy$))
      .subscribe((r) => this.raizalesDisponibles.set(r));
  }

  filtrarRaizales(event: Event): void {
    this.busquedaRaizal.set((event.target as HTMLInputElement).value);
  }

  /** Copia solo el número, que es lo que se pega en el campo Raizal de BMC. */
  async copiarRaizal(raizal: HURaizal): Promise<void> {
    const numero = raizal.numero_historia;
    if (!(await this.copiarTexto(numero, 'Raizal copiada: ' + numero))) return;
    this.raizalCopiada.set(numero);
    this.backendApi.incrementarUsoRaizal(numero).subscribe();
  }
}
