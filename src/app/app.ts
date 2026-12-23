import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from './components/icon/icon';
import { SelectorEquipo } from './components/selector-equipo/selector-equipo';
import { EquipoId } from './models/equipo';
import { ThemeService } from './services/theme';
import { EquipoService } from './services/equipo';
import { IncidenteCompartido } from './services/incidente-compartido';
import { Storage } from './services/storage';
import { Dialogo } from './components/ui/dialogo/dialogo';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, SelectorEquipo, Dialogo],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly themeService = inject(ThemeService);

  private readonly equipoService = inject(EquipoService);
  private readonly incidenteCompartido = inject(IncidenteCompartido);
  private readonly storage = inject(Storage);

  readonly equipos = this.equipoService.equipos;
  readonly equipoId = this.equipoService.equipoId;
  readonly equipo = this.equipoService.equipo;

  readonly title = 'Gestión de Incidentes';
  readonly anioActual = new Date().getFullYear();
  readonly temaEfectivo = this.themeService.temaEfectivo;
  readonly menuAbierto = signal(false);
  /** Confirmación para borrar los datos locales de este equipo/navegador. */
  readonly confirmarBorradoAbierto = signal(false);
  readonly datosBorrados = signal(false);
  /** Diálogo inicial de equipo: se muestra en cada carga hasta que el usuario confirma. */
  readonly selectorAbierto = signal(true);

  private readonly router = inject(Router);

  private readonly todosLosEnlaces = [
    { ruta: '/formulario', icono: 'clipboard-check', texto: 'Plantilla de Cierre' },
    { ruta: '/agrupadores', icono: 'target', texto: 'Agrupadores' },
    { ruta: '/plantilla-tecnica', icono: 'wrench', texto: 'Raizales' },
    { ruta: '/historial', icono: 'chart', texto: 'Historial' },
  ] as const;

  /** Equipos con interfaz unificada no muestran la pestaña Agrupadores (va dentro de la plantilla). */
  readonly enlaces = computed(() =>
    this.todosLosEnlaces.filter(
      (e) => !(this.equipo().interfazSimple && e.ruta === '/agrupadores'),
    ),
  );

  constructor() {
    // Si se cambia a un equipo unificado estando en /agrupadores, se vuelve a la plantilla.
    effect(() => {
      if (this.equipo().interfazSimple && this.router.url.startsWith('/agrupadores')) {
        void this.router.navigateByUrl('/formulario');
      }
    });
  }

  alternarTema(): void {
    this.themeService.alternar();
  }

  /** Cambia de equipo y descarta el borrador / incidente recuperado del equipo anterior. */
  cambiarEquipo(event: Event): void {
    this.aplicarEquipo((event.target as HTMLSelectElement).value);
  }

  /** Confirma el equipo del diálogo inicial y lo cierra. */
  confirmarEquipoInicial(id: EquipoId): void {
    this.aplicarEquipo(id);
    // Se guarda la elección aunque coincida con la actual (no limpia nada en ese caso).
    this.equipoService.seleccionar(id);
    this.selectorAbierto.set(false);
  }

  private aplicarEquipo(id: string): void {
    if (id === this.equipoId()) return;
    this.equipoService.seleccionar(id);
    this.incidenteCompartido.limpiarBorrador();
    this.incidenteCompartido.limpiarIncidente();
  }

  abrirConfirmarBorrado(): void {
    this.datosBorrados.set(false);
    this.confirmarBorradoAbierto.set(true);
  }

  cancelarBorrado(): void {
    this.confirmarBorradoAbierto.set(false);
  }

  /** Borra historial, plantillas, borradores y raizales de todos los equipos (no el tema ni el equipo). */
  confirmarBorrado(): void {
    this.storage.borrarDatosLocales();
    this.incidenteCompartido.limpiarBorrador();
    this.incidenteCompartido.limpiarIncidente();
    this.confirmarBorradoAbierto.set(false);
    this.datosBorrados.set(true);
    // Se recarga la ruta actual para que ninguna vista conserve datos ya borrados.
    void this.router.navigateByUrl(this.router.url, { onSameUrlNavigation: 'reload' });
  }

  alternarMenu(): void {
    this.menuAbierto.update((abierto) => !abierto);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }
}
