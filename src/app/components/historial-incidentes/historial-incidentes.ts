import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Storage } from '../../services/storage';
import { IncidenteCompartido } from '../../services/incidente-compartido';
import { Incidente } from '../../models/incidente';
import { construirPlantilla } from '../../services/plantilla-cierre';
import { Icon } from '../icon/icon';
import { EquipoService } from '../../services/equipo';
import { PageHeader } from '../ui/page-header/page-header';
import { Toast, TipoToast } from '../ui/toast/toast';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';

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

  readonly equipo = this.equipoService.equipo;
  /** Equipos con interfaz unificada: sin Causa del Error / HU Raizal / Causa Raíz, con agrupador. */
  readonly interfazSimple = computed(() => !!this.equipo().interfazSimple);
  readonly historial = signal<Incidente[]>([]);
  readonly filteredHistorial = signal<Incidente[]>([]);
  searchTerm: string = '';
  toastMessage: string = '';
  tipoToast: TipoToast = 'exito';
  mostrarToast: boolean = false;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private recuperarTimer: ReturnType<typeof setTimeout> | undefined;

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
  }

  ngOnInit(): void {
    this.cargarHistorial();
  }

  ngOnDestroy(): void {
    clearTimeout(this.toastTimer);
    clearTimeout(this.recuperarTimer);
  }

  cargarHistorial(): void {
    this.historial.set(this.storageService.obtenerHistorial());
    this.filteredHistorial.set([...this.historial()]);
  }

  buscar(): void {
    if (!this.searchTerm) {
      this.filteredHistorial.set([...this.historial()]);
      return;
    }
    const term = this.searchTerm.toLowerCase();
    this.filteredHistorial.set(
      this.historial().filter(
      (inc) =>
        inc.agrupador?.toLowerCase().includes(term) ||
        inc.causaError?.toLowerCase().includes(term) ||
        inc.huRaizal?.toLowerCase().includes(term) ||
        inc.huRaizalOtro?.toLowerCase().includes(term) ||
        inc.causaRaiz?.toLowerCase().includes(term) ||
        inc.descripcionSolucion?.toLowerCase().includes(term),
      ),
    );
  }

  eliminarIncidente(id: string | undefined): void {
    if (!id) return;
    if (confirm('¿Estás seguro de eliminar este incidente?')) {
      this.storageService.eliminarIncidente(id);
      this.cargarHistorial();
      this.buscar();
      this.showToast('Incidente eliminado');
    }
  }

  limpiarHistorial(): void {
    if (confirm('¿Estás seguro de eliminar TODO el historial? Esta acción no se puede deshacer.')) {
      this.storageService.limpiarHistorial();
      this.cargarHistorial();
      this.buscar();
      this.showToast('Historial limpiado');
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
    this.router.navigate(['/formulario']);
    clearTimeout(this.recuperarTimer);
    this.recuperarTimer = setTimeout(() => {
      this.showToast('Incidente recuperado en el formulario');
    }, 300);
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
