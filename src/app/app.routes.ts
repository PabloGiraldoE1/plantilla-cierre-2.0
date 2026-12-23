import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { EquipoService } from './services/equipo';

/** Los equipos con interfaz unificada no tienen pestaña de Agrupadores: se redirige a la plantilla. */
export const agrupadoresGuard: CanActivateFn = () => {
  const interfazSimple = inject(EquipoService).equipo().interfazSimple;
  return interfazSimple ? inject(Router).createUrlTree(['/formulario']) : true;
};

export const routes: Routes = [
  { path: '', redirectTo: '/formulario', pathMatch: 'full' },
  {
    path: 'formulario',
    title: 'Plantilla de Cierre',
    loadComponent: () =>
      import('./components/formulario-incidente/formulario-incidente').then(
        (m) => m.FormularioIncidente,
      ),
  },
  {
    path: 'plantilla-tecnica',
    title: 'Raizales',
    loadComponent: () =>
      import('./components/plantilla-tecnica/plantilla-tecnica').then(
        (m) => m.PlantillaTecnicaComponent,
      ),
  },
  {
    path: 'historial',
    title: 'Historial',
    loadComponent: () =>
      import('./components/historial-incidentes/historial-incidentes').then(
        (m) => m.HistorialIncidentes,
      ),
  },
  {
    path: 'agrupadores',
    title: 'Agrupadores',
    canActivate: [agrupadoresGuard],
    loadComponent: () =>
      import('./components/lista-agrupadores/lista-agrupadores').then((m) => m.ListaAgrupadores),
  },
  { path: '**', redirectTo: '/formulario' },
];
