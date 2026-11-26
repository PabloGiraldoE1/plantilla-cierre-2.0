# 🎯 Plantilla de Gestión de Incidentes

<div align="center">

![Angular](https://img.shields.io/badge/Angular-21-red?style=for-the-badge&logo=angular)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?style=for-the-badge&logo=typescript)
![SCSS](https://img.shields.io/badge/SCSS-Styles-pink?style=for-the-badge&logo=sass)

**Sistema web profesional para gestión y cierre de incidentes**

</div>

---

## ✨ Características Principales

- 📝 **Formulario Inteligente** - Validaciones en tiempo real con Reactive Forms
- 💾 **Historial Persistente** - Almacenamiento local de todos los incidentes
- 🔍 **Búsqueda Avanzada** - Filtros por múltiples criterios
- 📊 **Estadísticas** - Panel con métricas en tiempo real
- 🎨 **Diseño Moderno** - Interfaz responsive 100% adaptable
- 🚀 **Autocompletado** - Sugerencias inteligentes mientras escribes
- 📋 **Copia Rápida** - Al portapapeles con un clic

## 🚀 Inicio Rápido

### Instalación

```bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
ng serve

# Abrir en navegador: http://localhost:4200
```

### Compilar para Producción

```bash
ng build --configuration production
```

## 🧪 Desarrollo local

```bash
# App (http://localhost:4200)
npm start
```

La mejora con IA y la historia de Raizales pasan por un proxy (Cloudflare Worker) en `proxy-groq/`. Para probarlo en local:

```bash
cd proxy-groq
npm install
# Crear .dev.vars a partir de .dev.vars.example y completar las claves
npm run dev        # http://localhost:8787
```

### Producción del proxy

```bash
cd proxy-groq
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy
```

## 🌐 Desplegar en GitHub Pages

```powershell
# 1. Compilar
npm run build

# 2. Publicar (requiere el remote de git configurado)
.\deploy-github-pages.ps1
```

## 📂 Estructura del Proyecto

```
incidentes-angular/
├── src/app/
│   ├── components/
│   │   ├── formulario-incidente/    # Formulario principal
│   │   ├── historial-incidentes/    # Historial y estadísticas
│   │   ├── plantilla-tecnica/       # Raizales (historia INVEST/Gherkin)
│   │   └── lista-agrupadores/       # Catálogo de agrupadores
│   ├── services/
│   │   ├── incidente.ts             # Lógica de negocio
│   │   └── storage.ts               # Persistencia LocalStorage
│   └── models/
│       └── incidente.ts             # Interfaces TypeScript
├── proxy-groq/                      # Cloudflare Worker (Groq y Claude)
├── deploy-github-pages.ps1          # Script de despliegue
```

## 🛠️ Tecnologías

| Tecnología        | Versión | Uso                         |
| ----------------- | ------- | --------------------------- |
| Angular           | 21      | Framework principal         |
| TypeScript        | 5.9     | Lenguaje                    |
| SCSS              | -       | Estilos                     |
| Reactive Forms    | -       | Formularios                 |
| LocalStorage      | -       | Persistencia                |
| Cloudflare Worker | -       | Proxy de IA (Groq y Claude) |

## 📊 Características Detalladas

### Formulario de Incidentes

✅ **Validaciones en Tiempo Real**

- Campos obligatorios marcados con *
- Mensajes de error específicos
- Prevención de valores inválidos

✅ **Autocompletado Inteligente**

- Catálogo predefinido de agrupadores
- Filtrado mientras escribes
- Selección con un clic

✅ **Generación Automática**

- External Ticket actualizado en tiempo real
- Texto formateado listo para copiar
- Vista previa instantánea

### Raizales (Plantilla Técnica)

Campos: Aplicación Afectada, Título Raizal, Contexto técnico del error e Imágenes (opcionales). Genera una historia INVEST/Gherkin con Claude Haiku 5.5 a través del proxy.

### Historial de Incidentes

📊 **Panel de Estadísticas**

- Total de incidentes guardados
- Número de aplicativos únicos
- Visualización en tiempo real

🔍 **Búsqueda y Filtros**

- Buscar por texto en múltiples campos
- Filtrar por aplicativo específico
- Resultados instantáneos

## 🎨 Capturas

<div align="center">

### Vista del Formulario

_Interfaz moderna con validaciones en tiempo real_

### Panel de Historial

_Gestión completa de todos los incidentes_

</div>

## 🔄 Flujo de Trabajo

```mermaid
graph LR
A[Llenar Formulario] --> B[Validar Datos]
B --> C[Generar Texto]
C --> D[Guardar Incidente]
D --> E[Ver Historial]
E --> F[Copiar]
```

1. **Crear** → Llenar formulario con validaciones
2. **Generar** → Ver preview del texto
3. **Guardar** → Almacenar en historial
4. **Consultar** → Buscar y filtrar
5. **Copiar** → Llevar el texto al portapapeles

## 🎯 Comandos Útiles

```bash
# Desarrollo
ng serve                 # Servidor de desarrollo
ng serve --open          # Abrir en navegador
ng serve --port 4300     # Puerto personalizado

# Compilación
ng build                 # Build desarrollo
ng build --configuration production  # Build producción

# Mantenimiento
ng test                  # Tests unitarios
```

## 🐛 Solución de Problemas

### ¿La aplicación no carga?

```bash
# Limpiar y reinstalar
rm -rf node_modules
npm install
```

### ¿Errores al compilar?

```bash
# Limpiar caché de Angular
rm -rf .angular
ng build
```

## 🤝 Contribuir

¿Quieres mejorar el proyecto? ¡Genial!

1. Fork el proyecto
2. Crea una rama: `git checkout -b feature/mejora`
3. Commit: `git commit -m 'Agregar mejora'`
4. Push: `git push origin feature/mejora`
5. Abre un Pull Request

## 📝 Changelog

### v2.0.0 (2026-01-21)

- ✅ Migración completa a Angular
- ✅ Historial con LocalStorage
- ✅ Búsqueda y filtros avanzados
- ✅ Diseño responsive moderno

### v1.0.0 (Original)

- Formulario básico con JavaScript vanilla
- Generación de texto
- Estilos CSS básicos

## 📄 Licencia

Este proyecto es de uso interno. Todos los derechos reservados.

## 👨‍💻 Autor

Sistema desarrollado para gestión profesional de incidentes.

Desarrollado con ❤️ usando Angular 21 y TypeScript

---

<div align="center">

**🌟 Dale una estrella si te fue útil**

[Reportar Bug](../../issues) · [Solicitar Feature](../../issues)

</div>
