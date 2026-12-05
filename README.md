# Essais Suite (`essais-suite`)

**Edición abierta y 100% gratuita** de **Essais**, el estudio interactivo de escritura e investigación académica con estética editorial minimalista, diseñado para investigar fuentes reales, estructurar argumentos y redactar con voz propia bajo norma **APA 7** sin paywalls, suscripciones ni funciones bloqueadas.

---

## Edición Abierta — Todas las herramientas habilitadas

En **`essais-suite`**, todas las capacidades de la plataforma están completamente desbloqueadas para estudiantes, docentes e investigadores:

- **Todos los tipos de documento académicos abiertos**: **Ensayo académico**, **Tesis**, **Tesina**, **Reporte APA 7** y **Documento con formato** (adaptado dinámicamente a cualquier rúbrica).
- **Flujo dual flexible**: **Modo Guiado** (las 7 etapas progresivas de *Lengua y Comunicación III* — MCCEMS) y **Modo Rápido** (3 vistas directas: Fuentes, Editor y Revisión APA 7) intercambiables sin perder datos, además de paleta de comandos (`Ctrl + K`).
- **Carga y análisis de rúbricas (`.pdf`, `.docx`, `.txt`, `.md`)** 100% en cliente, con extracción automática de secciones, extensión, tono y reglas APA 7.
- **Revisión por apartados y Simulador de sinodales / docentes** con soporte de IA **BYOK** (endpoint OpenAI-compatible opcional con consentimiento de privacidad) y **respaldo heurístico 100% local**.
- **Buscador federado de acceso abierto** (**OpenAlex**, **DOAJ**, **Crossref**, **Unpaywall**, importación por **DOI**, `.bib` / `.ris` y visor de lectura integrado).
- **Auditor de voz propia, originalidad y citas huérfanas**, Registro de Proceso de Autoría (PDF), enlaces temporales de revisión para asesores, diagramas Mermaid y tablas APA 7.
- **Exportación APA 7 nativa** con paridad 1:1 en **Word (`.docx`)**, **PDF**, **Markdown (`.md`)** y archivo portable **`.essai`**, incluyendo portada institucional personalizable.
- **PWA Offline + Escritorio (Linux y Windows)**: almacenamiento local en `IndexedDB`, sincronización opcional en nube y empaquetado con **Tauri v2** (`src-tauri/`).

## Comandos locales

```bash
npm install
npm run dev           # Servidor de desarrollo en http://localhost:5173
npm test              # Pruebas unitarias nativas (node --test)
npm run build         # Compilación web de producción en dist/
npm run desktop:check # Verificación del cliente nativo Rust (Tauri v2)
```
