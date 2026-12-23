import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  OnInit,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Storage } from '../../services/storage';
import { IncidenteCompartido } from '../../services/incidente-compartido';
import { Incidente, LONGITUD_MAXIMA_NOMBRE } from '../../models/incidente';
import { construirPlantilla } from '../../services/plantilla-cierre';
import { Icon } from '../icon/icon';
import { EquipoService } from '../../services/equipo';
import { PageHeader } from '../ui/page-header/page-header';
import { Toast, TipoToast } from '../ui/toast/toast';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';

/** Minúsculas y sin tildes, para comparar en la búsqueda. */
function normalizarBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Component({
  selector: 'app-historial-incidentes',
  imports: [FormsModule, Icon, PageHeader, Toast, EstadoVacio, TooltipDirective],
  templateUrl: './historial-incidentes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './historial-incidentes.scss',
})
export class HistorialIncidentes implements OnInit, OnDestroy {
  private readonly storageService = inject(Storage);
  private readonly incidenteCompartido = inject(IncidenteCompartido);
  private readonly router = inject(Router);
  private readonly equipoService = inject(EquipoService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  readonly equipo = this.equipoService.equipo;
  /** Equipos con interfaz unificada: sin Causa del Error / HU Raizal / Causa Raíz, con agrupador. */
  readonly interfazSimple = computed(() => !!this.equipo().interfazSimple);
  readonly historial = signal<Incidente[]>([]);
  readonly filteredHistorial = signal<Incidente[]>([]);
  searchTerm: string = '';
  readonly longitudMaximaNombre = LONGITUD_MAXIMA_NOMBRE;
  /** Id del registro cuyo nombre se está editando (null: ninguno). */
  readonly editandoId = signal<string | null>(null);
  nombreEnEdicion: string = '';
  private readonly inputNombre = viewChild<ElementRef<HTMLInputElement>>('inputNombre');
  toastMessage: string = '';
  tipoToast: TipoToast = 'exito';
  mostrarToast: boolean = false;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  private equipoPrevio = this.equipoService.equipoId();

  constructor() {
    // Al cambiar de equipo se relee el historial (el almacenamiento es por equipo).
    effect(() => {
      const id = this.equipoService.equipoId();
      if (id === this.equipoPrevio) return;
      this.equipoPrevio = id;
      untracked(() => {
        this.cargarHistorial();
        this.buscar();
      });
    });
    // Al abrir la edición, el foco pasa al campo con el texto seleccionado.
    effect(() => this.inputNombre()?.nativeElement.select());
  }

  ngOnInit(): void {
    this.cargarHistorial();
  }

  ngOnDestroy(): void {
    clearTimeout(this.toastTimer);
  }

  cargarHistorial(): void {
    // El almacenamiento añade al final: se muestra del más reciente al más antiguo.
    this.historial.set(this.storageService.obtenerHistorial().reverse());
    this.filteredHistorial.set([...this.historial()]);
  }

  buscar(): void {
    // La fila en edición puede quedar fuera del resultado: la edición se descarta.
    this.editandoId.set(null);
    const term = normalizarBusqueda(this.searchTerm.trim());
    if (!term) {
      this.filteredHistorial.set([...this.historial()]);
      return;
    }
    this.filteredHistorial.set(
      this.historial().filter((inc) =>
        this.textosBuscables(inc).some((texto) => normalizarBusqueda(texto).includes(term)),
      ),
    );
  }

  /** Solo lo que la tabla del equipo activo muestra (más el nombre), para evitar coincidencias invisibles. */
  private textosBuscables(inc: Incidente): string[] {
    const propios = this.interfazSimple()
      ? [inc.agrupador, inc.descripcionSolucion]
      : [inc.causaError, inc.huRaizal, inc.huRaizalOtro, inc.causaRaiz, inc.descripcionSolucion];
    return [inc.nombre, this.formatearFecha(inc.fecha), ...propios].filter(
      (texto): texto is string => !!texto,
    );
  }

  iniciarRenombrado(incidente: Incidente): void {
    if (!incidente.id) return;
    this.nombreEnEdicion = incidente.nombre ?? '';
    this.editandoId.set(incidente.id);
  }

  cancelarRenombrado(): void {
    const id = this.editandoId();
    this.editandoId.set(null);
    this.enfocarBotonRenombrar(id);
  }

  guardarNombre(event?: Event): void {
    event?.preventDefault();
    const id = this.editandoId();
    if (!id) return;
    if (!this.storageService.renombrarIncidente(id, this.nombreEnEdicion)) {
      // La edición sigue abierta para no perder lo escrito.
      this.showToast('No se pudo renombrar. Revisa el almacenamiento del navegador.', 'error');
      return;
    }
    this.cargarHistorial();
    this.buscar();
    this.enfocarBotonRenombrar(id);
    this.showToast('Nombre actualizado');
  }

  private enfocarBotonRenombrar(id: string | null): void {
    afterNextRender(
      () =>
        this.host.nativeElement
          .querySelector<HTMLButtonElement>(`[data-renombrar="${id}"]`)
          ?.focus(),
      { injector: this.injector },
    );
  }

  eliminarIncidente(id: string | undefined): void {
    if (!id) return;
    if (confirm('¿Estás seguro de eliminar este incidente?')) {
      const eliminado = this.storageService.eliminarIncidente(id);
      this.cargarHistorial();
      this.buscar();
      if (eliminado) this.showToast('Incidente eliminado');
      else this.showToast('No se pudo eliminar. Revisa el almacenamiento del navegador.', 'error');
    }
  }

  limpiarHistorial(): void {
    if (confirm('¿Estás seguro de eliminar TODO el historial? Esta acción no se puede deshacer.')) {
      const limpiado = this.storageService.limpiarHistorial();
      this.cargarHistorial();
      this.buscar();
      if (limpiado) this.showToast('Historial limpiado');
      else this.showToast('No se pudo limpiar. Revisa el almacenamiento del navegador.', 'error');
    }
  }

  formatearFecha(fecha: Date | undefined): string {
    if (!fecha) return 'N/A';
    return new Date(fecha).toLocaleString('es-ES', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  getHuDisplay(incidente: Incidente): string {
    if (incidente.huRaizal === 'OTRO' && incidente.huRaizalOtro) {
      return incidente.huRaizalOtro;
    }
    return incidente.huRaizal || 'N/A';
  }

  copiarIncidente(incidente: Incidente): void {
    const raizalTexto =
      incidente.huRaizal === 'OTRO' && incidente.huRaizalOtro
        ? incidente.huRaizalOtro
        : incidente.huRaizal?.match(/^(\d+)/)
          ? incidente.huRaizal.match(/^(\d+)/)![1]
          : incidente.huRaizal || '';

    const texto = construirPlantilla(this.interfazSimple(), {
      causaError: incidente.causaError || '',
      raizalTexto,
      causaRaiz: incidente.causaRaiz || '',
      descripcion: incidente.descripcionSolucion || '',
      confirmacionUsuario: incidente.confirmacionUsuario || '',
    });

    navigator.clipboard
      .writeText(texto)
      .then(() => this.showToast('Incidente copiado al portapapeles'))
      .catch(() => this.showToast('No se pudo copiar al portapapeles', 'error'));
  }

  recuperarIncidente(incidente: Incidente): void {
    this.incidenteCompartido.setIncidente(incidente);
    // La confirmación la muestra el formulario: este componente se destruye al navegar.
    this.router.navigate(['/formulario']);
  }

  showToast(message: string, tipo: TipoToast = 'exito'): void {
    this.toastMessage = message;
    this.tipoToast = tipo;
    this.mostrarToast = true;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.mostrarToast = false;
    }, 3500);
  }
}
