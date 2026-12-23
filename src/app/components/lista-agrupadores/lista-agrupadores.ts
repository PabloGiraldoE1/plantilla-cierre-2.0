import { Component, computed, inject, ChangeDetectionStrategy, OnDestroy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { IncidenteService, AppTicketSection } from '../../services/incidente';
import { Icon } from '../icon/icon';
import { EquipoService } from '../../services/equipo';
import { PageHeader } from '../ui/page-header/page-header';
import { Toast, TipoToast } from '../ui/toast/toast';
import { EstadoVacio } from '../ui/estado-vacio/estado-vacio';
import { TooltipDirective } from '../../directives/tooltip';

@Component({
  selector: 'app-lista-agrupadores',
  imports: [FormsModule, Icon, PageHeader, Toast, EstadoVacio, TooltipDirective],
  templateUrl: './lista-agrupadores.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './lista-agrupadores.scss',
})
export class ListaAgrupadores implements OnDestroy {
  readonly incidenteService = inject(IncidenteService);
  private readonly equipoService = inject(EquipoService);

  readonly equipo = this.equipoService.equipo;
  /** Se regenera al cambiar de equipo (crearSecciones lee el equipo activo). */
  readonly secciones = computed<AppTicketSection[]>(() => {
    this.equipoService.equipoId();
    return this.incidenteService.crearSecciones();
  });
  toastMessage: string = '';
  tipoToast: TipoToast = 'exito';
  mostrarToast: boolean = false;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly sugerenciasTimers = new Set<ReturnType<typeof setTimeout>>();

  ngOnDestroy(): void {
    clearTimeout(this.toastTimer);
    this.sugerenciasTimers.forEach((t) => clearTimeout(t));
    this.sugerenciasTimers.clear();
  }

  toggleSeccion(seccion: AppTicketSection): void {
    seccion.isOpen = !seccion.isOpen;
  }

  toggleListaAgrupadores(seccion: AppTicketSection): void {
    seccion.mostrarListaAgrupadores = !seccion.mostrarListaAgrupadores;
  }

  filtrarSugerencias(seccion: AppTicketSection): void {
    const termino = seccion.busquedaAgrupador.trim().toLowerCase();
    if (!termino) {
      seccion.sugerencias = [];
      seccion.mostrarSugerencias = false;
      seccion.selectedAgrupador = '';
      seccion.externalTicket = '';
      return;
    }
    seccion.sugerencias = this.agrupadoresVisibles(seccion)
      .filter((ag) => ag.toLowerCase().includes(termino))
      .slice(0, 20);
    seccion.mostrarSugerencias = seccion.sugerencias.length > 0;
    if (seccion.busquedaAgrupador !== seccion.selectedAgrupador) {
      seccion.selectedAgrupador = '';
      seccion.externalTicket = '';
    }
  }

  seleccionarSugerencia(seccion: AppTicketSection, agrupador: string): void {
    seccion.selectedAgrupador = agrupador;
    seccion.busquedaAgrupador = agrupador;
    seccion.sugerencias = [];
    seccion.mostrarSugerencias = false;
    this.calcularTicket(seccion);
    this.showToast('Agrupador seleccionado');
  }

  seleccionarAgrupadorDeLista(seccion: AppTicketSection, agrupador: string): void {
    seccion.selectedAgrupador = agrupador;
    seccion.busquedaAgrupador = agrupador;
    seccion.sugerencias = [];
    seccion.mostrarSugerencias = false;
    this.calcularTicket(seccion);
    this.showToast('Agrupador seleccionado: ' + agrupador);
  }

  ocultarSugerencias(seccion: AppTicketSection): void {
    const timer = setTimeout(() => {
      this.sugerenciasTimers.delete(timer);
      seccion.mostrarSugerencias = false;
    }, 200);
    this.sugerenciasTimers.add(timer);
  }

  limpiarAgrupador(seccion: AppTicketSection): void {
    seccion.busquedaAgrupador = '';
    seccion.selectedAgrupador = '';
    seccion.externalTicket = '';
    seccion.sugerencias = [];
    seccion.mostrarSugerencias = false;
  }

  agrupadoresVisibles(seccion: AppTicketSection): string[] {
    const app = seccion.aplicativoFijo || seccion.selectedApp;
    return seccion.agrupadores.filter((ag) => this.incidenteService.agrupadorAplicaA(ag, app));
  }

  cambiarAplicativo(seccion: AppTicketSection): void {
    const app = seccion.aplicativoFijo || seccion.selectedApp;
    if (
      seccion.selectedAgrupador &&
      !this.incidenteService.agrupadorAplicaA(seccion.selectedAgrupador, app)
    ) {
      this.limpiarAgrupador(seccion);
      this.showToast('El agrupador seleccionado no aplica para ' + app);
    }
    this.calcularTicket(seccion);
  }

  calcularTicket(seccion: AppTicketSection): void {
    const app = seccion.aplicativoFijo || seccion.selectedApp;
    const proceso = seccion.selectedProceso;
    const agrupador = seccion.selectedAgrupador;

    if (app && proceso && agrupador) {
      seccion.externalTicket = this.incidenteService.generarExternalTicket(app, proceso, agrupador);
    } else {
      seccion.externalTicket = '';
    }
  }

  copiarTicket(seccion: AppTicketSection): void {
    if (!seccion.externalTicket) {
      this.showToast('Selecciona aplicativo, proceso y agrupador primero');
      return;
    }
    navigator.clipboard
      .writeText(seccion.externalTicket)
      .then(() => this.showToast('External Ticket copiado: ' + seccion.externalTicket))
      .catch(() => this.showToast('No se pudo copiar al portapapeles', 'error'));
  }

  expandirTodas(): void {
    this.secciones().forEach((s) => (s.isOpen = true));
  }

  colapsarTodas(): void {
    this.secciones().forEach((s) => {
      s.isOpen = false;
      s.mostrarListaAgrupadores = false;
    });
  }

  private showToast(message: string, tipo: TipoToast = 'exito'): void {
    this.toastMessage = message;
    this.tipoToast = tipo;
    this.mostrarToast = true;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.mostrarToast = false;
    }, 3500);
  }
}
