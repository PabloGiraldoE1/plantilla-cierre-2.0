import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  output,
  signal,
} from '@angular/core';
import { EquipoId } from '../../models/equipo';
import { EquipoService } from '../../services/equipo';
import { TiltDirective } from '../../directives/tilt';

/**
 * Diálogo modal inicial "¿A qué equipo perteneces?". No se puede cerrar sin elegir:
 * Escape se ignora, el foco queda atrapado y solo se emite `confirmado` al pulsar Continuar.
 */
@Component({
  selector: 'app-selector-equipo',
  imports: [TiltDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './selector-equipo.html',
  styleUrl: './selector-equipo.scss',
  host: {
    '(keydown)': 'alPulsarTecla($event)',
  },
})
export class SelectorEquipo {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly equipoService = inject(EquipoService);

  readonly equipos = this.equipoService.equipos;
  /** Equipo marcado en el diálogo; arranca con el último guardado (o el de por defecto). */
  readonly seleccionado = signal<EquipoId>(this.equipoService.equipoId());

  /** Emite el equipo elegido al confirmar. */
  readonly confirmado = output<EquipoId>();

  constructor() {
    // Foco inicial en el primer control (la opción preseleccionada).
    afterNextRender(() => {
      this.host.nativeElement.querySelector<HTMLElement>('input[type="radio"]:checked')?.focus();
    });
  }

  elegir(id: EquipoId): void {
    this.seleccionado.set(id);
  }

  continuar(): void {
    this.confirmado.emit(this.seleccionado());
  }

  /** Bloquea Escape y mantiene el foco dentro del diálogo con Tab / Shift+Tab. */
  alPulsarTecla(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      return;
    }
    if (event.key !== 'Tab') return;

    const focoPosibles = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(
        'input[type="radio"]:checked, button:not([disabled])',
      ),
    );
    if (focoPosibles.length === 0) return;
    const primero = focoPosibles[0];
    const ultimo = focoPosibles[focoPosibles.length - 1];
    const activo = document.activeElement;

    if (event.shiftKey && activo === primero) {
      event.preventDefault();
      ultimo.focus();
    } else if (!event.shiftKey && activo === ultimo) {
      event.preventDefault();
      primero.focus();
    }
  }
}
