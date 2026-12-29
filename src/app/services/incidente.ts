import { Injectable, inject } from '@angular/core';
import { IconName } from '../components/icon/icon';
import { EquipoService } from './equipo';
import type { AgrupadorItem } from '../models/equipo';

export interface AppTicketSection {
  key: string;
  nombre: string;
  icono: IconName;
  aplicativoFijo: string;
  aplicativos: string[];
  procesos: string[];
  agrupadores: string[];
  isOpen: boolean;
  selectedApp: string;
  selectedProceso: string;
  selectedAgrupador: string;
  busquedaAgrupador: string;
  sugerencias: string[];
  mostrarSugerencias: boolean;
  externalTicket: string;
  mostrarListaAgrupadores: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class IncidenteService {
  private readonly equipoService = inject(EquipoService);

  /** Catálogo base (equipos con `usaCatalogosBase`). */
  private readonly agrupadoresBase: { [key: string]: string[] } = {
    ALERTAMIENTO: [
      'Reportes Dynatrace Cotizador Salud',
      'Reportes Dynatrace Cotizador Educación',
      'Reportes Dynatrace Cotizador PCP',
      'Reportes Dynatrace Cotizador Pensión',
      'Reportes Dynatrace Cotizador Autos',
      'Reportes Dynatrace Cotizador Accidentes Personales',
      'Reportes Dynatrace Cotizador Vida/Plan Vive',
      'Reportes Dynatrace Cotizador Vida Grupo PES',
      'Reportes Dynatrace Cotizador Plan Complementario',
      'Reportes Dynatrace Cotizador Mas Vida',
      'Reportes Dynatrace Cotizador Saldado',
      'Reportes Dynatrace Home Cotizador / Mis Negocios',
      'Reportes Dynatrace Cotizador Ingreso Digital',
      'Reportes Dynatrace AUS',
      'Reportes Dynatrace AVA',
      'Reportes Dynatrace SimonNet',
    ],
    'PROCESOS/CAPACITACION': ['Firma Electronica', 'PeriodStart'],
    SIMONNET: [
      'Capacitacion Aplicativo',
      'Solicitud no registra datos',
      'Sin Permisos',
      'Recuperar datos laborales',
      'Estados Inconsistentes',
      'No permite ver/adjuntar Requisitos/Complementos',
      'Información/Campos Faltantes',
      'No habilita botones',
    ],
    'HOME COTIZADOR / MIS NEGOCIOS': [
      'Aplicativo no carga / Lentitud / Intermitencia',
      'Capacitacion Aplicativo',
      'No carga opciones del Menu',
      'Información Asesor/Oficina no carga',
      'Riesgos Consultables',
      'Información Cliente Errada',
      'No cargan cotizaciones',
      'Acciones bloqueadas',
    ],
    COTIZADORES: [
      'Aplicativo no carga / Lentitud / Intermitencia',
      'Capacitacion Aplicativo',
      'Informacion clientes (No carga / No arrastra / Errada)',
      'No permite cotizar',
      'No habilita campos / botones',
      'No genera PDF de cotizacion',
      'No se recupera información de la poliza',
      'Conversión no realizada',
      'Cotizacion estancada en flujo Aceptada',
      'No se envia solicitud electronica',
      'Cobertura no aplicadas correctamente',
      'Error en calculos de prima de cotización',
      'Intermitencia en Servicios del Cotizador',
      'Registro de asegurados/beneficiarios no procesado',
      'Faltan campos en la cotizacion',
      'Error en encuesta de asegurabilidad',
      'Validacion de Sarlaft',
      'Error en modificación de póliza',
      'Procesos y tareas DMS',
    ],
    AUS: [
      'Aplicativo no carga / Lentitud / Intermitencia',
      'Capacitacion Aplicativo',
      'Falla en visualización de radicados',
      'Error interno en servicios críticos',
      'Restricción funcional por tipo de póliza',
      'Error general de aplicación',
      'Duplicidad en radicados',
      'Interfaz sin respuesta',
      'Falla en autenticación o acceso',
      'Botones inactivos en flujo de solicitud',
      'Falla en opciones de estado',
      'Restricción de acceso por permisos',
      'Flujo detenido en proceso de solicitud',
      'Falla en integración con P8',
      'Póliza no localizada en sistema',
      'Validación de estado de póliza',
      'Falla en generación de certificados',
      'Falla en carga de estado de póliza',
      'Falla en categorización de póliza',
      'Error en datos del asegurado',
      'Error en la matriz de asignación',
    ],
    AVA: [
      'Restricción en visualización de póliza',
      'Falla en exportación o descarga de archivos',
      'Falla en carga o impresión de documentos',
      'Falla en ingreso a aplicativo',
      'Datos de asesor no disponibles',
      'Consulta sin resultados o sin datos',
      'Bloqueo en descarga desde archivo digital',
      'Póliza no visible en estado vigente',
      'Error inesperado en aplicación',
      'Gestión de acceso compartido',
      'Falla en procesamiento de colas (RabbitMQ)',
      'Alertamiento técnico en monitoreo',
      'Gestión de traslado entre asesores',
      'Error en datos del asegurado',
      'Falla en generación de certificados',
      'Error en Hoja de Estado',
    ],
    PORCHAT: [
      'Retraso en visualización de documentos',
      'Falla en visualización de vínculos',
      'Interfaz sin respuesta',
      'Falla en entrega de documentos por producto',
      'Falla en generación de certificados',
      'Gestión de actualización de datos personales',
      'Desempeño lento en módulo Porchat',
      'Gestión de datos de asesor',
      'Falla en generación de documentos',
      'Falla en descarga o envío de documentos',
      'Bloqueo en módulo Porchat',
      'Restricción de acceso por permisos',
      'Error técnico en módulo Porchat',
    ],
    'INGRESO DIGITAL': [
      'Flujo detenido en proceso de solicitud',
      'Gestión de rechazo de lote',
      'Bloqueo en carga de asegurabilidad',
      'Falla en integración con servicio de firma',
      'Lote pendiente por expedir',
    ],
    OTROS: ['Tareas DMS', 'Consulta de Pólizas', 'Validación de Oportunidades'],
  };

  /** Agrupadores del equipo activo: base, o los propios del equipo (vacío si no tiene). */
  get agrupadoresPorCategoria(): { [key: string]: string[] } {
    const config = this.equipoService.equipo();
    return config.usaCatalogosBase ? this.agrupadoresBase : (config.agrupadoresPorCategoria ?? {});
  }

  /** Catálogo con ID del equipo activo (vacío si no tiene). */
  get catalogoAgrupadores(): readonly AgrupadorItem[] {
    return this.equipoService.equipo().agrupadores ?? [];
  }

  /**
   * Texto copiable de un agrupador: 'ID|Nombre', el mismo formato en que se entrega el catálogo.
   * Decisión: el ID (382 / 616) no es un aplicativo ni un proceso del External Ticket de
   * Suscripción, por lo que se conserva unido al nombre en vez de mezclarlo en generarExternalTicket.
   */
  formatearAgrupador(item: AgrupadorItem): string {
    return item.id ? `${item.id}|${item.nombre}` : item.nombre;
  }

  /** Reconstruye el agrupador desde 'ID|Nombre' (borrador / historial). Null si no está en el catálogo. */
  buscarAgrupador(valor: string): AgrupadorItem | null {
    return this.catalogoAgrupadores.find((a) => this.formatearAgrupador(a) === valor) ?? null;
  }

  /** Filtra el catálogo por nombre o ID, sin distinguir mayúsculas ni tildes. */
  filtrarCatalogo(busqueda: string): AgrupadorItem[] {
    const term = this.normalizar(busqueda);
    const catalogo = this.catalogoAgrupadores;
    if (!term) return [...catalogo];
    return catalogo.filter(
      (a) => this.normalizar(a.nombre).includes(term) || a.id.includes(term),
    );
  }

  /** Minúsculas, sin tildes ni espacios sobrantes, para comparar búsquedas. */
  normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  get opcionesAgrupador(): string[] {
    return Object.values(this.agrupadoresPorCategoria).flat();
  }

  /** Agrupadores que solo aplican a ciertos aplicativos. Los que no están aquí aplican a todos. */
  private readonly aplicativosPorAgrupador: { [agrupador: string]: string[] } = {
    PeriodStart: ['Cotizador Autos'],
  };

  /** Sin aplicativo seleccionado todos los agrupadores aplican. */
  agrupadorAplicaA(agrupador: string, aplicativo: string): boolean {
    const permitidos = this.aplicativosPorAgrupador[agrupador];
    return !aplicativo || !permitidos || permitidos.includes(aplicativo);
  }

  crearSecciones(): AppTicketSection[] {
    const config = this.equipoService.equipo();
    if (!config.usaCatalogosBase) {
      // Copias nuevas: las secciones guardan estado mutable de la UI.
      return (config.secciones ?? []).map((s) => ({
        ...s,
        aplicativos: [...s.aplicativos],
        procesos: [...s.procesos],
        agrupadores: [...s.agrupadores],
        sugerencias: [],
      }));
    }
    return this.seccionesBase();
  }

  private seccionesBase(): AppTicketSection[] {
    return [
      {
        key: 'PROCESOS_CAPACITACION',
        nombre: 'Procesos/Capacitación',
        icono: 'book',
        aplicativoFijo: '',
        aplicativos: [
          'Cotizador Salud',
          'Cotizador Educación',
          'Cotizador PCP',
          'Cotizador Pensión',
          'Cotizador Autos',
          'Cotizador Vida/Plan Vive',
          'Cotizador Plan Complementario',
        ],
        procesos: ['Pendientes', 'Expedidas', 'Modificaciones'],
        agrupadores: this.agrupadoresPorCategoria['PROCESOS/CAPACITACION'],
        isOpen: false,
        selectedApp: '',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'AUS',
        nombre: 'AUS',
        icono: 'health',
        aplicativoFijo: 'AUS',
        aplicativos: [],
        procesos: ['Documentos', 'Radicación', 'Consulta'],
        agrupadores: this.agrupadoresPorCategoria['AUS'],
        isOpen: false,
        selectedApp: 'AUS',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'AVA',
        nombre: 'AVA',
        icono: 'chart',
        aplicativoFijo: 'AVA',
        aplicativos: [],
        procesos: ['Consulta', 'SubGrupos', 'Ingresos'],
        agrupadores: this.agrupadoresPorCategoria['AVA'],
        isOpen: false,
        selectedApp: 'AVA',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'PORCHAT',
        nombre: 'PorChat',
        icono: 'chat',
        aplicativoFijo: 'PorChat',
        aplicativos: [],
        procesos: ['Consulta', 'Documentos'],
        agrupadores: this.agrupadoresPorCategoria['PORCHAT'],
        isOpen: false,
        selectedApp: 'PorChat',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'COTIZADORES',
        nombre: 'Cotizadores',
        icono: 'money',
        aplicativoFijo: '',
        aplicativos: [
          'Cotizador Salud',
          'Cotizador Educación',
          'Cotizador PCP',
          'Cotizador Pensión',
          'Cotizador Autos',
          'Cotizador Accidentes Personales',
          'Cotizador Vida/Plan Vive',
          'Cotizador Vida Grupo PES',
          'Cotizador Plan Complementario',
          'Cotizador Mas Vida',
          'Cotizador Saldado',
        ],
        procesos: [
          'Consulta',
          'Cotización',
          'Modificación',
          'Expedición',
          'Renovación',
          'Cancelación',
          'Ingresos',
          'Retiros',
        ],
        agrupadores: this.agrupadoresPorCategoria['COTIZADORES'],
        isOpen: false,
        selectedApp: '',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'HOME_COTIZADOR',
        nombre: 'Home Cotizador / Mis Negocios',
        icono: 'home',
        aplicativoFijo: 'Home Cotizador / Mis Negocios',
        aplicativos: [],
        procesos: ['Proceso'],
        agrupadores: this.agrupadoresPorCategoria['HOME COTIZADOR / MIS NEGOCIOS'],
        isOpen: false,
        selectedApp: 'Home Cotizador / Mis Negocios',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'INGRESO_DIGITAL',
        nombre: 'Ingreso Digital',
        icono: 'inbox-down',
        aplicativoFijo: 'Cotizador Ingreso Digital Vida Grupo',
        aplicativos: [],
        procesos: ['Ingresos', 'Modificación', 'Retiros'],
        agrupadores: this.agrupadoresPorCategoria['INGRESO DIGITAL'],
        isOpen: false,
        selectedApp: 'Cotizador Ingreso Digital Vida Grupo',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'ALERTAMIENTO',
        nombre: 'Alertamiento',
        icono: 'bell',
        aplicativoFijo: 'Dynatrace',
        aplicativos: [],
        procesos: ['Alertamiento'],
        agrupadores: this.agrupadoresPorCategoria['ALERTAMIENTO'],
        isOpen: false,
        selectedApp: 'Dynatrace',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'SIMONNET',
        nombre: 'SimonNet / Gestión Documental',
        icono: 'folder',
        aplicativoFijo: 'SimonNet / Gestión Documental',
        aplicativos: [],
        procesos: ['Procesos'],
        agrupadores: this.agrupadoresPorCategoria['SIMONNET'],
        isOpen: false,
        selectedApp: 'SimonNet / Gestión Documental',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
      {
        key: 'OTROS',
        nombre: 'Otros',
        icono: 'settings',
        aplicativoFijo: '',
        aplicativos: ['ICargo', 'AWS', 'Cotizador/Salesforce'],
        procesos: ['Consulta'],
        agrupadores: this.agrupadoresPorCategoria['OTROS'],
        isOpen: false,
        selectedApp: '',
        selectedProceso: '',
        selectedAgrupador: '',
        busquedaAgrupador: '',
        sugerencias: [],
        mostrarSugerencias: false,
        externalTicket: '',
        mostrarListaAgrupadores: false,
      },
    ];
  }

  filtrarAgrupadores(busqueda: string): string[] {
    if (!busqueda) return [];
    const term = busqueda.toLowerCase();
    return this.opcionesAgrupador.filter((op) => op.toLowerCase().includes(term));
  }

  generarExternalTicket(aplicativo: string, proceso: string, agrupador: string): string {
    const parts: string[] = [];
    if (aplicativo) parts.push(aplicativo + '.');
    if (proceso) parts.push(proceso + ' ');
    if (agrupador) parts.push(agrupador);
    return parts.join('').trim();
  }
}
