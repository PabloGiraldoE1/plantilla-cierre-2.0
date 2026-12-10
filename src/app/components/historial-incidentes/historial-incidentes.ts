import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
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
import { Icon } from '../icon/icon';
import { EquipoService } from '../../services/equipo';
import { PageHeader } from '../ui/page-header/page-header';
import { Toast } from '../ui/toast/toast';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';

const MENSAJE_CIERRE =
  'Ha sido un gusto ayudarte. En breve recibirás un correo con la resolución del incidente y una breve encuesta de satisfacción. Solo tomará 3 minutos y tus comentarios nos ayudan a mejorar. ¡Gracias por tu confianza!';

@Component({
  selector: 'app-historial-incidentes',
  imports: [FormsModule, Icon, PageHeader, Toast, EstadoVacio, TooltipDirective],
  templateUrl: './historial-incidentes.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './historial-incidentes.scss',
})
export class HistorialIncidentes implements OnInit {
  private readonly storageService = inject(Storage);
  private readonly incidenteCompartido = inject(IncidenteCompartido);
  private readonly router = inject(Router);
  private readonly equipoService = inject(EquipoService);

  readonly equipo = this.equipoService.equipo;
  readonly historial = signal<Incidente[]>([]);
  readonly filteredHistorial = signal<Incidente[]>([]);
  searchTerm: string = '';
  toastMessage: string = '';
  mostrarToast: boolean = false;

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
      this.showToast('🗑️ Incidente eliminado');
    }
  }

  limpiarHistorial(): void {
    if (confirm('¿Estás seguro de eliminar TODO el historial? Esta acción no se puede deshacer.')) {
      this.storageService.limpiarHistorial();
      this.cargarHistorial();
      this.showToast('🧹 Historial limpiado');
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

    const texto = `* Causa del Error: ${incidente.causaError || ''}
* HU Raizal / Mejora: ${raizalTexto}
* Causa Raíz (Identificada/Sin Identificar): ${incidente.causaRaiz || ''}
* Descripción de Solución: ${incidente.descripcionSolucion || ''}

${MENSAJE_CIERRE}

* Confirmar Operatividad del Usuario Afectado: ${incidente.confirmacionUsuario || ''}`.trim();

    navigator.clipboard.writeText(texto).then(() => {
      this.showToast('Incidente copiado al portapapeles');
    });
  }

  recuperarIncidente(incidente: Incidente): void {
    this.incidenteCompartido.setIncidente(incidente);
    this.router.navigate(['/formulario']);
    setTimeout(() => {
      this.showToast('Incidente recuperado en el formulario');
    }, 300);
  }

  showToast(message: string): void {
    this.toastMessage = message;
    this.mostrarToast = true;
    setTimeout(() => {
      this.mostrarToast = false;
    }, 3500);
  }
}
