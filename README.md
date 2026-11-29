# Essais

**Estudio interactivo de escritura e investigación académica**, heredero espiritual de *Mi Primera Encarta*, diseñado para aprender a investigar, estructurar ideas y redactar ensayos en un entorno luminoso (*Liquid Glass*) y libre de distracciones.

En línea: **https://essais-estudio.web.app**

---

## Características principales

- **Vestíbulo estilo *Mi Primera Encarta***: gestión de múltiples ensayos en `IndexedDB`, plantillas por modalidad (*Argumentativo*, *Expositivo*, *Crítico*), **Rincón de la Curiosidad** con mundos temáticos listos para iniciar un ensayo en un clic, **Guía del Ensayista** y perfil escolar personalizable.
- **Las 7 etapas progresivas de *Lengua y Comunicación III* (MCCEMS)**:
  1. **Selección del tema o problema**
  2. **Consulta de fuentes (directas e indirectas)**: buscador en **OpenAlex**, **DOAJ**, **Crossref**, importación por **DOI** y **Enciclopedia abierta**, con visor de lectura integrado.
  3. **Reconsideración del tema o problema**
  4. **Análisis y organización de las ideas** en mapa de burbujas en vivo.
  5. **Planeación del ensayo** (orden *Directo al punto / deductivo* o *Como detective / inductivo*).
  6. **Composición del ensayo** con fichas arrastrables, caja de conectores, atajo `@` para citas APA y **Modo Enfoque**.
  7. **Revisión y entrega APA 7**: lectura en voz alta con control de velocidad, exportación nativa a **Word (`.docx` APA 7)**, **Markdown (`.md`)** y **PDF**.
- **PWA Offline + Escritorio (Linux y Windows)**: instalable como aplicación web sin conexión y preparada con **Tauri v2** (`src-tauri/`).

## Comandos locales

```bash
npm install
npm run dev          # Servidor de desarrollo en http://localhost:5173
npm test             # Pruebas unitarias nativas (node --test)
npm run build        # Compilación web de producción en dist/
npm run desktop:check # Verificación del cliente nativo Rust (Tauri v2)
```
