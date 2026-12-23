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

import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  FormsModule,
} from '@angular/forms';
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
import { Dialogo } from '../ui/dialogo/dialogo';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';

const PREFIJO_FALLA = 'Falla en el Microservicio o Proceso de ';
const PREFIJO_CAPACITACION = 'Capacitación de usuario o proceso';

// La plantilla vive en un servicio compartido; se re-exporta por compatibilidad.
export { construirPlantilla, MENSAJE_CIERRE } from '../../services/plantilla-cierre';
export type { DatosPlantilla } from '../../services/plantilla-cierre';

@Component({
  selector: 'app-formulario-incidente',
  imports: [
    ReactiveFormsModule,
    FormsModule,
    Icon,
    PageHeader,
    Toast,
    Dialogo,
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

  // Signals HU Raizales
  raizalesDisponibles = signal<HURaizal[]>([]);
  busquedaRaizal = signal<string>('');
  raizalSeleccionada = signal<string>('');
  mostrarSugerenciasRaizal = signal<boolean>(false);
  mostrarCampoOtro = signal<boolean>(false);
  mostrarModalRaizales = signal<boolean>(false);
  filtroModalRaizales = signal<string>('');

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
  /** Equipos con interfaz unificada (cierre + agrupadores) y solo Descripción / Operatividad. */
  readonly interfazSimple = computed(() => !!this.equipo().interfazSimple);
  readonly tieneAgrupadores = computed(() => (this.equipo().agrupadores?.length ?? 0) > 0);

  // Selector de agrupador (solo interfaz unificada)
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
  /** Equipo sin catálogo de raizales: se muestra un aviso, pero se puede escribir manualmente. */
  readonly sinRaizales = computed(() => this.raizalesDisponibles().length === 0);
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
        this.aplicarValidadoresPorEquipo();
        this.cargarBorrador();
        this.cargarRaizales();
      });
    });
  }

  // Modales
  mostrarModalCapacitacion = signal<boolean>(false);
  mostrarModalAzureDevops = signal<boolean>(false);
  raizalParaAzure = signal<string>('');

  // Prefijo fijo OTRO
  prefijoCampoOtro = signal<string>('');
  esCapacitacion = signal<boolean>(false);
  // sufijo que escribe el usuario (solo para modo "falla")
  sufijoCampoOtro = '';

  // Sugerencias raizales
  sugerenciasRaizal = computed(() => {
    const busqueda = this.busquedaRaizal().toLowerCase().trim();
    if (!busqueda) return [];
    return this.raizalesDisponibles()
      .filter(
        (r) =>
          r.numero_historia.toLowerCase().includes(busqueda) ||
          r.descripcion.toLowerCase().includes(busqueda),
      )
      .slice(0, 15);
  });

  // Listado del modal "Ver": filtrado por búsqueda y ordenado por columna
  ordenModalRaizales = signal<{ col: 'numero' | 'tipo' | 'descripcion' | 'uso'; dir: 1 | -1 }>({
    col: 'numero',
    dir: 1,
  });

  raizalesModal = computed(() => {
    const busqueda = this.filtroModalRaizales().toLowerCase().trim();
    const lista = busqueda
      ? this.raizalesDisponibles().filter(
          (r) =>
            r.numero_historia.toLowerCase().includes(busqueda) ||
            r.descripcion.toLowerCase().includes(busqueda),
        )
      : this.raizalesDisponibles();

    const { col, dir } = this.ordenModalRaizales();
    return [...lista].sort((a, b) => {
      switch (col) {
        case 'numero':
          return dir * (Number(a.numero_historia) - Number(b.numero_historia));
        case 'tipo':
          return dir * a.tipo.localeCompare(b.tipo);
        case 'descripcion':
          return dir * a.descripcion.localeCompare(b.descripcion);
        case 'uso':
          return dir * ((a.usado_contador || 0) - (b.usado_contador || 0));
      }
    });
  });

  ordenarModalRaizalesPor(col: 'numero' | 'tipo' | 'descripcion' | 'uso'): void {
    this.ordenModalRaizales.update((actual) =>
      actual.col === col ? { col, dir: actual.dir === 1 ? -1 : 1 } : { col, dir: 1 },
    );
  }

  causasError = [
    {
      value: '1. Capacitación - Tiene la opción pero no sabe cómo hacerlo',
      label: '1. Capacitación - Tiene la opción pero no sabe cómo hacerlo',
    },
    {
      value: '2. Capacitación - Desconoce el proceso de Negocio',
      label: '2. Capacitación - Desconoce el proceso de Negocio',
    },
    {
      value: '3. Capacitación - Desconoce el uso del aplicativo',
      label: '3. Capacitación - Desconoce el uso del aplicativo',
    },
    {
      value: '4. Mejoras - Redefinición de Políticas y/o Procesos de negocio',
      label: '4. Mejoras - Redefinición de Políticas',
    },
    {
      value: '5. Mejoras - Se requiere una nueva funcionalidad',
      label: '5. Mejoras - Nueva funcionalidad',
    },
    { value: '6. Errores de la aplicación', label: '6. Errores de la aplicación' },
    {
      value: '7. Perfilacion / Accesos - El usuario no cuenta con los permisos',
      label: '7. Perfilación / Accesos',
    },
    { value: '8. Degradación de Servicios', label: '8. Degradación de Servicios' },
    { value: '9. Datos errados', label: '9. Datos errados' },
    {
      value: '10. Solucionado sin acciones - Fue un error Momentaneo',
      label: '10. Error Momentáneo',
    },
    {
      value: '11. Modificacion Dato - Se modifica un Valor el cual era incorrecto',
      label: '11. Modificación Dato',
    },
    {
      value: '12. Modificacion De Codigo - Se Modifica Algo del codigo',
      label: '12. Modificación De Código',
    },
    { value: '13. Usuario desincronizado', label: '13. Usuario desincronizado' },
    {
      value: '14. No detectada (Usuario ya no tiene póliza para confirmar)',
      label: '14. No detectada',
    },
    { value: '15. Error masivo en salud', label: '15. Error masivo en salud' },
    { value: '16. Actualización APP', label: '16. Actualización APP' },
    { value: '17. Intermitencia servicio externo', label: '17. Intermitencia servicio externo' },
    { value: '18. Error de autenticación SEUS - salud', label: '18. Error autenticación SEUS' },
    { value: '19. Error del dispositivo', label: '19. Error del dispositivo' },
    { value: '20. Problema externo a la aplicación', label: '20. Problema externo' },
  ];

  causasRaiz = ['Identificada', 'Sin Identificar'];

  ngOnInit(): void {
    this.inicializarFormulario();
    this.cargarBorrador();
    this.configurarValidaciones();
    this.aplicarValidadoresPorEquipo();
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
    this.restaurarEstadoRaizal(borrador);
    this.restaurarAgrupador(borrador.agrupador);
    this.formulario.get('huRaizalOtro')?.updateValueAndValidity({ emitEvent: false });
  }

  /** Reconstruye el estado de UI de la raizal (búsqueda, campo "otro", prefijo/sufijo). */
  private restaurarEstadoRaizal(valores: Partial<Incidente>): void {
    const otro = valores.huRaizalOtro;
    if (otro) {
      this.mostrarCampoOtro.set(true);
      this.busquedaRaizal.set('OTRO');
      this.formulario
        .get('huRaizalOtro')
        ?.setValidators([Validators.required, Validators.minLength(10)]);
      if (otro.startsWith(PREFIJO_FALLA)) {
        this.prefijoCampoOtro.set(PREFIJO_FALLA);
        this.esCapacitacion.set(false);
        this.sufijoCampoOtro = otro.slice(PREFIJO_FALLA.length);
      } else {
        this.prefijoCampoOtro.set(PREFIJO_CAPACITACION);
        this.esCapacitacion.set(true);
        this.sufijoCampoOtro = '';
      }
    } else if (valores.huRaizal && valores.huRaizal !== 'OTRO') {
      this.busquedaRaizal.set(valores.huRaizal);
      this.raizalSeleccionada.set(this.incidenteService.extraerNumeroRaizal(valores.huRaizal));
    }
  }

  cargarIncidenteRecuperado(): void {
    const incidente = this.incidenteCompartido.getIncidente();
    if (incidente) {
      this.formulario.patchValue(incidente);
      this.restaurarAgrupador(incidente.agrupador);
      if (incidente.huRaizalOtro) {
        this.mostrarCampoOtro.set(true);
        this.busquedaRaizal.set('OTRO');
        this.formulario
          .get('huRaizalOtro')
          ?.setValidators([Validators.required, Validators.minLength(10)]);
        this.formulario.get('huRaizalOtro')?.updateValueAndValidity();

        // Restaurar prefijo y sufijo
        if (incidente.huRaizalOtro.startsWith(PREFIJO_FALLA)) {
          this.prefijoCampoOtro.set(PREFIJO_FALLA);
          this.esCapacitacion.set(false);
          this.sufijoCampoOtro = incidente.huRaizalOtro.slice(PREFIJO_FALLA.length);
        } else {
          this.prefijoCampoOtro.set(PREFIJO_CAPACITACION);
          this.esCapacitacion.set(true);
          this.sufijoCampoOtro = '';
        }
      } else if (incidente.huRaizal && incidente.huRaizal !== 'OTRO') {
        this.busquedaRaizal.set(incidente.huRaizal);
        this.raizalSeleccionada.set(this.incidenteService.extraerNumeroRaizal(incidente.huRaizal));
      }
      this.incidenteCompartido.limpiarIncidente();
      // La suscripción a cambios aún no existe: se fija el borrador para no perder lo recuperado.
      this.incidenteCompartido.setBorrador(this.formulario.value);
      this.showToast('Incidente recuperado en el formulario', 'exito');
    }
  }

  inicializarFormulario(): void {
    this.formulario = this.fb.group({
      causaError: ['', Validators.required],
      huRaizal: ['', Validators.required],
      huRaizalOtro: [''],
      causaRaiz: ['', Validators.required],
      descripcionSolucion: ['', Validators.required],
      confirmacionUsuario: ['Si', Validators.required],
      agrupador: [''],
      nombre: [''],
    });
  }

  /**
   * En la interfaz unificada los campos ocultos (causa del error, causa raíz y HU raizal)
   * no deben bloquear el formulario; en Suscripción siguen siendo obligatorios.
   */
  private aplicarValidadoresPorEquipo(): void {
    const ocultos = ['causaError', 'huRaizal', 'causaRaiz'];
    for (const nombre of ocultos) {
      const control = this.formulario.get(nombre);
      if (!control) continue;
      if (this.interfazSimple()) control.clearValidators();
      else control.setValidators(Validators.required);
      control.updateValueAndValidity({ emitEvent: false });
    }
  }

  configurarValidaciones(): void {
    this.formulario
      .get('huRaizal')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((valor) => {
        if (valor && !this.incidenteService.validarHURaizal(valor)) {
          this.showToast('No se permite "N/A", "NA" o "No aplica" en HU Raizal / Mejora');
          this.formulario.patchValue({ huRaizal: '' }, { emitEvent: false });
        }
      });
  }

  // ===== SUFIJO: actualizar form control cuando usuario escribe =====
  onSufijoChange(): void {
    const valorCompleto = this.prefijoCampoOtro() + this.sufijoCampoOtro;
    this.formulario.patchValue({ huRaizalOtro: valorCompleto }, { emitEvent: false });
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
    const simple = this.interfazSimple();

    if (!simple && this.mostrarCampoOtro()) {
      const valorOtro = v.huRaizalOtro || '';
      if (!valorOtro || valorOtro.trim().length < 10) {
        this.showToast('Por favor completa el campo "Motivo / Causa" (mínimo 10 caracteres)');
        return;
      }
    }

    const raizalTexto = this.mostrarCampoOtro()
      ? v.huRaizalOtro?.trim() || 'Sin especificar'
      : this.incidenteService.extraerNumeroRaizal(v.huRaizal || '');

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
      this.textoGenerado = construirPlantilla(simple, {
        causaError: v.causaError,
        raizalTexto,
        causaRaiz: v.causaRaiz,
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
  private async copiarTexto(texto: string, mensajeExito: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(texto);
      this.showToast(mensajeExito, 'exito');
    } catch (error) {
      console.error('No se pudo copiar al portapapeles:', error);
      this.showToast('No se pudo copiar. Selecciona el texto y cópialo manualmente (Ctrl+C).');
    }
  }

  // ===== AGRUPADORES (interfaz unificada) ======================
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
      {
        causaError: '',
        huRaizal: '',
        huRaizalOtro: '',
        causaRaiz: '',
        descripcionSolucion: '',
        confirmacionUsuario: 'Si',
        agrupador: '',
        nombre: '',
      },
      { emitEvent },
    );
    this.textoGenerado = '';
    this.agrupadorSeleccionado.set(null);
    this.busquedaAgrupador.set('');
    this.mostrarCampoOtro.set(false);
    this.busquedaRaizal.set('');
    this.raizalSeleccionada.set('');
    this.mostrarSugerenciasRaizal.set(false);
    this.prefijoCampoOtro.set('');
    this.esCapacitacion.set(false);
    this.sufijoCampoOtro = '';
    this.formulario.get('huRaizalOtro')?.clearValidators();
    this.formulario.get('huRaizalOtro')?.updateValueAndValidity({ emitEvent });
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
    const valor = (event.target as HTMLInputElement).value;
    this.busquedaRaizal.set(valor);

    if (valor.trim().toLowerCase() === 'otro' || valor.trim().toLowerCase() === 'otra') {
      this.abrirModalCapacitacion();
      return;
    }
    this.mostrarSugerenciasRaizal.set(valor.trim().length > 0);
  }

  seleccionarRaizal(raizal: HURaizal): void {
    const valorCompleto = `${raizal.numero_historia} - ${raizal.tipo} - ${raizal.descripcion}`;
    this.formulario.patchValue({ huRaizal: valorCompleto });
    this.raizalSeleccionada.set(raizal.numero_historia);
    this.busquedaRaizal.set(valorCompleto);
    this.mostrarSugerenciasRaizal.set(false);
    this.mostrarCampoOtro.set(false);
    this.formulario.get('huRaizalOtro')?.clearValidators();
    this.formulario.get('huRaizalOtro')?.updateValueAndValidity();
    this.formulario.patchValue({ huRaizalOtro: '' });
    this.backendApi.incrementarUsoRaizal(raizal.numero_historia).subscribe();
    this.raizalParaAzure.set(raizal.numero_historia);
    this.mostrarModalAzureDevops.set(true);
  }

  ocultarSugerenciasRaizal(): void {
    setTimeout(() => {
      this.mostrarSugerenciasRaizal.set(false);
      const formValue = this.formulario.get('huRaizal')?.value;
      if (!formValue) return;
      const esOTRO = formValue === 'OTRO';
      const esValida = this.raizalesDisponibles().some(
        (r) => formValue === `${r.numero_historia} - ${r.tipo} - ${r.descripcion}`,
      );
      if (!esOTRO && !esValida) {
        this.formulario.patchValue({ huRaizal: '' }, { emitEvent: false });
        this.busquedaRaizal.set('');
        this.raizalSeleccionada.set('');
        this.showToast('Debes seleccionar una raizal del listado o elegir "OTRO"');
      }
    }, 250);
  }

  // ===== MODAL CAPACITACIÓN ===================================
  abrirModalCapacitacion(): void {
    this.mostrarSugerenciasRaizal.set(false);
    this.formulario.patchValue({ huRaizal: 'OTRO' });
    this.mostrarModalCapacitacion.set(true);
  }

  confirmarCapacitacion(esCapacitacion: boolean): void {
    this.mostrarModalCapacitacion.set(false);
    this.mostrarCampoOtro.set(true);
    this.busquedaRaizal.set('OTRO');
    this.esCapacitacion.set(esCapacitacion);
    this.sufijoCampoOtro = '';

    if (esCapacitacion) {
      this.prefijoCampoOtro.set(PREFIJO_CAPACITACION);
      this.formulario.patchValue({ huRaizalOtro: PREFIJO_CAPACITACION });
      // Campo de capacitación es completo, sin sufijo requerido
      this.formulario.get('huRaizalOtro')?.setValidators([Validators.required]);
    } else {
      this.prefijoCampoOtro.set(PREFIJO_FALLA);
      this.formulario.patchValue({ huRaizalOtro: PREFIJO_FALLA });
      this.formulario
        .get('huRaizalOtro')
        ?.setValidators([Validators.required, Validators.minLength(PREFIJO_FALLA.length + 3)]);
    }
    this.formulario.get('huRaizalOtro')?.updateValueAndValidity();
  }

  seleccionarOtro(): void {
    this.abrirModalCapacitacion();
  }

  // ===== MODAL AZURE DEVOPS ===================================
  cerrarModalAzureDevops(): void {
    this.mostrarModalAzureDevops.set(false);
  }

  // ===== MODAL RAIZALES ======================================
  abrirModalRaizales(): void {
    this.filtroModalRaizales.set('');
    this.ordenModalRaizales.set({ col: 'numero', dir: 1 });
    this.mostrarModalRaizales.set(true);
  }
  cerrarModalRaizales(): void {
    this.mostrarModalRaizales.set(false);
  }
  filtrarModalRaizales(event: Event): void {
    this.filtroModalRaizales.set((event.target as HTMLInputElement).value);
  }
}
