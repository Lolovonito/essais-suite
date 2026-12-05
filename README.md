<p align="center"><img src="https://raw.githubusercontent.com/AECODE-ConstruThon/correo-assets/main/encabezado-construthon.jpg" alt="ConstruThon: un edificio dibujado con letras y símbolos de código" width="100%"></p>

<p align="center"><strong>ConstruThon 2026 · Código de equipo: <code>CT-039</code> · Equipo: <code>SDLI</code></strong></p>

# Essais Suite — Equipo CT-039 (SDLI)

> **ConstruThon 2026** · Equipo **CT-039** · **SDLI**
> Estudio interactivo *local-first* de investigación y escritura académica bajo norma APA 7 que combate el uso acrítico de la IA guiando al estudiante desde fuentes abiertas verificadas hasta su defensa ante sinodales sin suplantar su autoría.

## Antes de entregar

- [x] La solución abre y completa su caso de uso principal **sin errores** (bases, art. 6.5).
- [x] Hay un enlace para probarla ([essais-estudio.web.app](https://essais-estudio.web.app)) y **seguirá disponible hasta el final del Demo Day** (6.2 y 6.4).
- [x] Agregué como colaboradora de este repositorio ([https://github.com/Lolovonito/essais-suite](https://github.com/Lolovonito/essais-suite)) la cuenta de AECODE (`construthon-aecode`) (6.3).
- [x] No hay claves, contraseñas ni datos personales en el repositorio **ni en su historial** (7.5).
- [x] Usé solo datos de prueba o públicos (2.7).
- [x] Declaré la IA que usé y los componentes reutilizados (secciones 3 y 5).
- [ ] Envié el formulario de entrega con el enlace de este repositorio.

## 1. Problema e impacto — criterio A (25 puntos)

- **El problema real (Eje 5: Uso excesivo de la IA — *"Usar la IA sin perder el criterio profesional"*):** En la educación digital, bachillerato y educación superior (incluidos programas técnicos, de ingeniería y arquitectura del sector AEC), el **uso excesivo y acrítico de inteligencia artificial generativa** (bases, art. 2.2) produce trabajos con citas inventadas, pérdida de voz propia y ausencia de verificación documental. Paralelamente, investigar y redactar con rigor APA 7 suele fragmentarse entre decenas de pestañas, PDFs dispersos y editores que no comprueban si lo citado en el texto coincide con las referencias finales.
- **Para quién es:** Estudiantes que elaboran ensayos académicos, tesis, tesinas o reportes técnicos bajo rúbricas reales; docentes y asesores que evalúan entregas por apartados; e investigadores que requieren trazabilidad documental.
- **Qué cambia con ella:** Antes, la persona alternaba entre buscadores desconectados o delegaba la redacción a un chat de IA sin control de fuentes ni originalidad. Ahora, trabaja en una única cabina *local-first* donde busca literatura abierta real con DOI, captura fichas verificadas, redacta en **Modo Guiado** (7 etapas) o **Modo Rápido** (3 vistas), audita voz propia y citas huérfanas, entrena su defensa oral y obtiene un **Registro de Proceso de Autoría**, fortaleciendo su criterio profesional sin sustituirlo (bases, art. 2.3 y alineación con ENIA 2026-2030).

## 2. Cómo probar la solución — criterio B (25 puntos)

- **Enlace o canal de prueba:** [https://essais-estudio.web.app](https://essais-estudio.web.app)
- **Acceso:** Acceso inmediato sin registro ni clave obligatoria mediante **Modo Invitado (Local-First)** con guardado automático en `IndexedDB` (hasta 2 proyectos locales simultáneos e importación/exportación ilimitada en `.essai`). El inicio de sesión con Google y la clave API (**BYOK**) son opcionales; sin clave externa, la solución opera con respaldo heurístico 100% local.
- **Caso de uso principal, paso a paso:**
  1. Abrir [https://essais-estudio.web.app](https://essais-estudio.web.app) y pulsar **«Nuevo trabajo»** (eligiendo **Ensayo académico**, **Tesis**, **Tesina**, **Reporte APA 7** o **Documento con formato** con carga opcional de rúbrica `.pdf`, `.docx`, `.txt` o `.md`, en **Modo Guiado** o **Modo Rápido**; o usar **«Subir documento»** para revisar un texto existente).
  2. En **Fuentes (Etapa II)**, consultar fuentes reales de acceso abierto (**OpenAlex**, **DOAJ**, **Crossref**, **Wikipedia** o **DOI** directo), abrir la lectura en el visor integrado (con copia abierta vía **Unpaywall** cuando aplica) y guardar fichas de cita textual o paráfrasis.
  3. En **Editor (Etapa VI)**, arrastrar o insertar fichas sobre cualquier bloque (`P1..Pn`) o redactar en modo **Escritura libre** sincronizado con Etapa VII, dar formato desde la cinta editorial, guardar instantáneas manuales con historial de versiones (hasta 15 con respaldo automático antes de restaurar), navegar el esquema de secciones, usar buscar/reemplazar o abrir la paleta de comandos (`Ctrl + K`).
  4. En **Revisión y entrega APA 7 (Etapa VII)**, ejecutar el **Verificador de citas APA 7** (citas sin referencia y referencias sin citar), revisar **Voz propia, originalidad (<25%) y co-redactor**, analizar **Correcciones por apartado** y probar el **Simulador de sinodales**.
  5. Descargar el resultado con paridad 1:1 en **Word (`.docx`)**, **PDF**, **Markdown (`.md`)**, archivo portable **`.essai`** o el **Registro de Proceso de Autoría (PDF)**.
- **Qué hace la solución con la información:** No muestra tableros pasivos: **alerta** citas huérfanas, clichés de escritura IA y exceso de cita literal frente a la voz propia (umbral <25%); **recomienda** qué apartado reforzar con evidencia, ejemplos o preguntas socráticas; **automatiza** la extracción de rúbricas en cliente, la generación de bibliografía APA 7 / `.bib` / `.ris` y la maquetación `.docx`/PDF; y **guía una decisión** crítica antes de entregar o defender el documento.
- **Ejecución local (opcional):** Requiere **Node.js v22.6+** (probado con `v26.12.1`) y `npm` (opcional: **Rust/Cargo** para verificar el empaquetado de escritorio Tauri v2). Todas las variables de [`.env.example`](./.env.example) (`VITE_AI_PROXY_URL`, `VITE_AI_MODEL`, `VITE_READER_PROXY_URL` y `VITE_FIREBASE_*`) son opcionales; las claves personales BYOK se configuran únicamente en `localStorage` desde Ajustes.
  ```bash
  npm install
  npm run dev            # Servidor de desarrollo en http://localhost:5173
  npm test               # Pruebas unitarias nativas (node --test tests/*.test.ts)
  npm run build          # Compilación TypeScript y bundle web en dist/
  npm run desktop:check  # Opcional: verificación Rust/Tauri v2
  ```

## 3. Uso de IA — criterio C (15 puntos)

| Herramienta o modelo | Para qué se usa | Dónde corre |
|---|---|---|
| Endpoint OpenAI-compatible vía **BYOK** o proxy (predeterminado OpenRouter: `nvidia/nemotron-3-nano-30b-a3b:free`, configurable por la persona) | Interpretar rúbricas e instrucciones de asesor (`analyzeAdvisorGuidelines`), pulir estilo socrático (`polishAcademicParagraph`, `suggestApaParaphrase`), evaluar apartados (`analyzeDocumentBySections`) y simular preguntas de sinodales (`simulateDefenseQuestions`) | Parte de la solución (opcional, en la nube del proveedor elegido y tras consentimiento) |
| Motor determinista y heurístico local (`voiceAuditor`, `orphanCitationChecker`, `rubricFileParser`, `buildLocalDocumentReviewFallback`, `buildLocalDefenseSimulationFallback`) | Medir voz propia y *burstiness*, detectar clichés de IA, cruzar citas vs. referencias APA 7, extraer estructura de rúbricas y generar respaldo diagnóstico sin conexión | Parte de la solución (100% local en el navegador/cliente) |
| Asistentes de código (Gemini / Claude) | Refactorización modular, generación de pruebas unitarias, auditoría de seguridad y documentación del repositorio | Apoyo para construirla |

- **Flujos de automatización o agentes:**
  - **Búsqueda federada y recuperación híbrida (`searchEngine` + `dedupeAndRank` + `hybridFetcher`):** enruta consultas por DOI, URL o texto libre hacia OpenAlex, Crossref, DOAJ y Wikipedia; reconstruye resúmenes invertidos; deduplica por DOI y título normalizado; cachea resultados 24 h en `IndexedDB`; y consulta Unpaywall para acceso abierto legal.
  - **Lectura de rúbricas y revisión segmentada (`rubricFileParser` + `academicAi` + `documentReviewService`):** extrae texto en cliente desde `.pdf`, `.docx`, `.txt` o `.md` (hasta 10 MB), divide borradores largos en fragmentos (`14 000` caracteres máx. por bloque) y aplica respaldo heurístico local ante falta de clave o *timeout*.
  - **Auditoría de integridad y defensa (`voiceAuditor` + `orphanCitationChecker` + `defenseSimulatorService` + `authorshipTracker`):** verifica simetría entre citas en texto (parentéticas y narrativas) y bibliografía, calcula porcentaje de originalidad, formula preguntas de defensa por categoría y documenta tiempos por etapa en el Registro de Proceso de Autoría.
- **Cómo se verifica el resultado:** Cada referencia conserva su **DOI** o enlace público verificable en el visor integrado; las alertas de citas huérfanas, clichés y voz propia señalan el bloque exacto (`P1..Pn`) y el fragmento detectado; y antes de enviar texto a cualquier modelo externo, `AiPrivacyConsentDialog` exige consentimiento informado explícito mostrando proveedor, URL base y modelo (revocable en cualquier momento).
- **Quién decide al final:** La solución prohíbe la redacción automática sustitutiva (*no ghostwriting*). Todas las observaciones, correcciones sugeridas, paráfrasis y preguntas de defensa funcionan como apoyo analítico que la persona revisa, acepta o descarta manualmente, conservando el control total y la autoría de su documento (bases, art. 2.3).

## 4. Viabilidad — criterio D (10 puntos)

- **Costo de operación:** **$0 USD/mes** en su núcleo operativo (arquitectura *local-first* en `IndexedDB`, APIs bibliográficas abiertas y hosting estático en Firebase Hosting en capa gratuita/bajo consumo) y **$0 en costo de IA para la plataforma** mediante **BYOK** (o un estimado de **~$0.01 a $0.05 USD por documento** si una institución habilita un proxy propio en `VITE_AI_PROXY_URL` con modelos económicos).
- **Límites:** Sin clave API configurada, la revisión por apartados y el simulador de sinodales entregan diagnóstico estructural heurístico en lugar de análisis semántico avanzado; ciertos sitios editoriales restringen la incrustación directa en `iframe` (resuelto abriendo el enlace externo o mediante `VITE_READER_PROXY_URL`); y el auditor de originalidad evalúa similitud frente a las fuentes del proyecto y patrones lingüísticos locales, sin acceso a repositorios privados de pago.
- **Datos necesarios:** Catálogos públicos abiertos (OpenAlex, Crossref, DOAJ, Unpaywall, Wikipedia) y las rúbricas o textos de trabajo ingresados por el usuario (durante el evento, únicamente datos públicos o de prueba).
- **Qué falta para un piloto:**
  1. Configurar un proxy institucional con control de cuotas (`VITE_AI_PROXY_URL`) para uso sin claves individuales en aulas.
  2. Validar un piloto controlado de 4 semanas con 2 o 3 cursos reales (educación media superior, ingeniería o arquitectura) midiendo reducción de citas erróneas y mejora en rúbricas docentes.
  3. Integrar entrega directa hacia LMS (Moodle/Canvas) y publicación automatizada de instaladores nativos **Tauri v2** (Linux y Windows).

## 5. Componentes reutilizados y licencias

En cumplimiento de los artículos 6.6 y 7.4 de las bases, se declaran los componentes previos propios, el trabajo realizado el sábado 5 de diciembre durante ConstruThon y todas las librerías abiertas utilizadas:

| Componente | Origen y licencia | ¿Existía antes del 5 de diciembre? |
|---|---|---|
| Base previa de `essais-suite` (núcleo React/Vite/TS, 7 etapas, buscador federado, visor, auditor de voz, citas huérfanas, simulador de sinodales, exportador `.docx`/PDF y modo rápido/guiado) | Repositorio propio previo (`Lolovonito/essais-suite`, commits `0601db3`–`cd7ddce`) | Sí |
| Evolución construida en ConstruThon: liberación como edición 100% abierta sin paywalls (`1f49e08`), cinta editorial completa tipo Word/Docs con esquema y buscar/reemplazar en Etapa VI (`a4beec1`), eliminación directa de bloques `P1..Pn` y arrastre libre de fichas (`b9b8673`), banco de 240 temas + visor OJS inline (`cf4d715`, `d538855`, `21d3d05`), portada institucional estructurada y distribución de figuras sobre hoja (`540dd09`), sincronización única editor manual Etapa VI → VII, historial de 15 versiones con respaldo automático, blindaje proxy IA + BYOK opcional (`8239c7a`) y ajustes finales pre-entrega (orden secuencial de encabezados, enlaces de revisión en modo manual y limpieza del repo) | Construido y adaptado hoy durante ConstruThon 2026 (Equipo CT-039 · SDLI) | No |
| `react` y `react-dom` (`^19.0.0`) | [react.dev](https://react.dev/) · Licencia **MIT** | Sí |
| `vite` (`^6.1.0`) y `@vitejs/plugin-react` (`^4.3.4`) | [vite.dev](https://vite.dev/) · Licencia **MIT** | Sí |
| `typescript` (`~5.7.3`) | [typescriptlang.org](https://www.typescriptlang.org/) · Licencia **Apache-2.0** | Sí |
| `docx` (`^9.16.2`) | [docx.js.org](https://docx.js.org/) · Licencia **MIT** | Sí |
| `pdfjs-dist` (`^5.6.205`) | [mozilla.github.io/pdf.js](https://mozilla.github.io/pdf.js/) · Licencia **Apache-2.0** | Sí |
| `@mozilla/readability` (`^0.6.0`) | [github.com/mozilla/readability](https://github.com/mozilla/readability) · Licencia **Apache-2.0** | Sí |
| `mermaid` (`^11.17.2`) | [github.com/mermaid-js/mermaid](https://github.com/mermaid-js/mermaid) · Licencia **MIT** | Sí |
| `dompurify` (`^3.5.0`) | [github.com/cure53/DOMPurify](https://github.com/cure53/DOMPurify) · Licencia **MPL-2.0 OR Apache-2.0** | Sí |
| `lucide-react` (`^0.475.0`) | [lucide.dev](https://lucide.dev/) · Licencia **ISC** | Sí |
| `firebase` (`^13.4.0`) | [firebase.google.com](https://firebase.google.com/) · Licencia **Apache-2.0** | Sí |
| `Tauri v2` (`tauri`, `serde`, `serde_json`, `reqwest`, `base64`) | [v2.tauri.app](https://v2.tauri.app/) · Licencias **MIT OR Apache-2.0** | Sí |
| APIs abiertas (OpenAlex, Crossref, DOAJ, Unpaywall, Wikipedia) | Servicios públicos de acceso abierto bibliográfico | Sí |

## 6. Equipo

| Nombre | Rol |
|---|---|
| Adalid Arista (`@Lolovonito`) | Arquitectura de producto, núcleo editorial APA 7, integración de IA/heurísticas y despliegue |
| Adrián Flores (`@Salf423`) | Desarrollo del estudio editorial, flujo de escritura y validación funcional |

## 7. Demo (opcional)

No aplica por ahora: la demostración se realizará en vivo durante el Demo Day (si se graba un video opcional de hasta 3 minutos antes del corte de entrega, se añadirá el enlace aquí).
