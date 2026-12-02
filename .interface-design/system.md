# Essais — Sistema de Diseño (Atelier Enciclopédico · v3.0)

## Contrato de 6 Bloques
- **THESIS:** Cabina editorial de pensamiento ensayístico (heredera de *Mi Primera Encarta* y los *Essais* de Montaigne de 1580) que transforma la investigación académica y la redacción en 7 etapas en un escritorio táctil, sereno y vivo — ni hoja en blanco intimidante ni SaaS hospitalario estéril.
- **OWN-WORLD:** *Atelier Enciclopédico* (`ARCHITECTURAL-SPECIMEN` + *Challenger Raise* de `EDITORIAL-BROADSIDE`). Papel mineral calizo de archivo (`oklch(96.6% 0.002 90)`), tinta azul Prusia profunda (`oklch(20% 0.020 246)` — nunca negro muerto), tipografía histórica **EB Garamond** (romano `400`/`500` — el tipo original de Montaigne 1580) emparejada con **IBM Plex Sans** (`400`/`500`/`600`) e **IBM Plex Mono** (`tabular-nums` estrictamente para folios `I–VII`, métricas y códigos APA).
- **STORY:**
  1. **Vestíbulo (HomeHub):** Shell de 2 columnas con riel lateral fijo (`236px`) + cabecera editorial asimétrica con lámina fotográfica a medida del gabinete (`atelier-plate.jpg`) + tarjeta maestra del ensayo en curso con mapa de 7 estaciones clicables + galería exacta 3×2 (5 salas del *Rincón de la Curiosidad* + tarjeta destacada *Sugerencia del día*, cero huérfanas) y biblioteca local.
  2. **Estudio de 7 Etapas:** Cabecera integrada a sangre completa (`54px`, 0 píldoras flotantes), riel lineal de 7 etapas con estado de madurez, paleta de comandos instantánea `⌘K` (`0ms`, con navegación `↑↓/Enter` e insignias romanas `I–VII`), Etapa VI en **3 paneles continuos separados por hairlines `1px`** (Fichero `-1` | Manuscrito continuo en EB Garamond `+1` con título multilínea `field-sizing: content` | Espejo del Pensamiento con constelación SVG + índice completo) y Etapa VII en **2 columnas** (rail de revisión/auditor local a la izquierda + vista previa de hojas APA 7 arriba del pliegue a la derecha).
- **FIRST VIEWPORT:** En `1440×900` y `1280×800`, el Vestíbulo presenta simultáneamente el saludo editorial en `EB Garamond`, las acciones primarias, la **lámina fotográfica del gabinete** y el inicio de la **Mesa del Ensayo Activo** con sus 7 estaciones (cero vacío muerto del 70%).
- **SIGNATURE & RESTRAINT:**
  - **Firma única:** Espejo lógico radial interactivo + riel de 7 estaciones encuadernadas con paleta de comandos `⌘K` (`0ms`).
  - **Geometría estricta:** Radios arquitectónicos `4px` (controles/fichas) y `6px` (paneles/modales), `0px` en láminas fotográficas, bandas y hojas APA 7. **Prohibido:** radios `16–24px`, pills flotantes, tarjetas anidadas (`bezel-frame > bezel-core`) y sombras difusas repetidas.
  - **ACCENT-ALLOWED:** CTA primario único por vista, estación activa del riel, borde lateral de párrafo enfocado (`3px`), progreso de voz propia y anillo `:focus-visible`.
  - **ACCENT-FORBIDDEN:** prohibido en fondos de tarjetas secundarias, todos los botones a la vez, títulos de cuerpo, iconos decorativos repetidos y texto largo.
- **EVIDENCE:** Verificación determinista (`impeccable detect`, `visual-audit.mjs` v3 en claro y nocturno + `--click`), 17 pruebas unitarias `npm test`, `npm run build`, inspección visual multimodal y auditoría por subagente crítico en contexto frío.

## Escalera de 5 Superficies OKLCH (4 Atmósferas Calibradas)
| Nivel | Atlas Mineral (`cielo`, default) | Herbario (`menta`) | Encuadernación (`lavanda`) | Lámpara Nocturna (`nocturno`, `+4% L`) |
| :--- | :--- | :--- | :--- | :--- |
| **-1 Inset (Riel / Fichero)** | `oklch(93.6% 0.003 90)` | `oklch(92.6% 0.011 142)` | `oklch(92.4% 0.009 65)` | `oklch(11.8% 0.008 82)` |
| **0 Canvas (Fondo principal)** | `oklch(96.6% 0.002 90)` | `oklch(96.0% 0.008 142)` | `oklch(95.8% 0.007 65)` | `oklch(15.6% 0.010 82)` |
| **+1 Surface (Hoja / Panel)** | `oklch(99.1% 0.001 90)` | `oklch(98.7% 0.005 142)` | `oklch(98.6% 0.004 65)` | `oklch(19.8% 0.011 82)` |
| **+2 Elevated (Hover / Activo)** | `oklch(94.8% 0.003 90)` | `oklch(94.2% 0.011 142)` | `oklch(94.0% 0.009 65)` | `oklch(24.0% 0.013 82)` |
| **+3 Floating (Modal / Popover)** | `oklch(99.5% 0.001 90)` | `oklch(99.3% 0.003 142)` | `oklch(99.2% 0.003 65)` | `oklch(27.8% 0.014 82)` |
| **Acento (`WCAG ≥ 6:1`)** | `oklch(41.5% 0.125 242)` | `oklch(40.5% 0.108 156)` | `oklch(41.5% 0.138 18)` | `oklch(75.0% 0.088 238)` |
