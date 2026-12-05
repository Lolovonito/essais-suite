import React from 'react';
import { ArrowLeft, BookOpen, LifeBuoy, Mail, Scale, ShieldCheck, Users } from 'lucide-react';
import type { HubSection } from '../core/types.ts';

interface InstitutionalPagesProps {
  section: Extract<HubSection, 'nosotros' | 'terminos' | 'privacidad' | 'soporte' | 'contacto'>;
  onBack: () => void;
  onNavigate: (sec: HubSection) => void;
}

export const InstitutionalPages: React.FC<InstitutionalPagesProps> = ({
  section,
  onBack,
  onNavigate,
}) => {
  return (
    <div className="stack-lg institutional-shell">
      <div>
        <button type="button" className="action-quiet" onClick={onBack}>
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" /> Volver a Mis documentos
        </button>
      </div>

      {section === 'nosotros' && (
        <div className="stack-lg">
          <div className="section-intro">
            <h1 className="display-sub">Sobre Essais Suite</h1>
            <p className="muted-sm">
              Edición abierta y 100% gratuita de Essais, diseñada para devolverle calma, rigor bibliográfico y autoría auténtica a la escritura académica con todas sus herramientas habilitadas.
            </p>
          </div>

          <div className="two-col-spacious">
            <article className="editorial-article">
              <div className="guide-head-row">
                <div className="guide-icon-frame" aria-hidden="true">
                  <Users size={18} strokeWidth={1.5} />
                </div>
                <h2 className="section-heading">Propósito educativo</h2>
              </div>
              <p className="article-body">
                Essais acompaña al estudiante y al investigador desde la formulación de una pregunta abierta hasta la entrega final en APA 7. En lugar de generar textos automáticos que sustituyen el criterio personal, ordena la lectura de fuentes reales, la elaboración de fichas propias y la planeación argumental paso a paso.
              </p>
            </article>

            <article className="editorial-article">
              <div className="guide-head-row">
                <div className="guide-icon-frame" aria-hidden="true">
                  <BookOpen size={18} strokeWidth={1.5} />
                </div>
                <h2 className="section-heading">Arquitectura técnica y abierta</h2>
              </div>
              <p className="article-body">
                <strong>essais-suite</strong> es la edición pública, abierta y 100% gratuita con todos los formatos (Ensayo, Tesis, Tesina, Reporte APA 7 y Documento con formato), carga de rúbricas, revisión por apartados y simulador de sinodales desbloqueados sin suscripciones ni paywalls. Funciona sin conexión mediante almacenamiento local IndexedDB, consulta catálogos de acceso abierto (OpenAlex, Crossref, DOAJ y Wikimedia), opera con respaldo local o IA BYOK opcional, y exporta manuscritos .docx y PDF listos para entregar.
              </p>
            </article>
          </div>
        </div>
      )}

      {section === 'terminos' && (
        <div className="stack-lg">
          <div className="section-intro">
            <h1 className="display-sub">Términos y condiciones</h1>
            <p className="muted-sm">
              Lineamientos claros de uso académico y responsabilidad sobre los contenidos redactados.
            </p>
          </div>

          <article className="editorial-article">
            <div className="guide-head-row">
              <div className="guide-icon-frame" aria-hidden="true">
                <Scale size={18} strokeWidth={1.5} />
              </div>
              <h2 className="section-heading">Uso de la herramienta</h2>
            </div>
            <ul className="guide-list">
              <li>
                <strong>Acceso abierto y gratuito:</strong> essais-suite ofrece todas sus herramientas académicas sin cobros, licencias comerciales ni muros de pago.
              </li>
              <li>
                Todo documento, ficha de lectura y referencia almacenada en Essais pertenece íntegramente a su autor y reside en su propio dispositivo.
              </li>
              <li>
                Las búsquedas bibliográficas consultan metadatos públicos y enlaces abiertos; corresponde al autor verificar la pertinencia y la versión final de cada cita conforme al manual APA 7 o los criterios de su institución.
              </li>
              <li>
                El auditor de voz, ritmo y coincidencias literales opera de forma orientativa en local y no sustituye la revisión académica del docente o investigador.
              </li>
            </ul>
          </article>
        </div>
      )}

      {section === 'privacidad' && (
        <div className="stack-lg">
          <div className="section-intro">
            <h1 className="display-sub">Política de privacidad</h1>
            <p className="muted-sm">
              Tus manuscritos y fichas nunca salen de tu navegador o aplicación de escritorio salvo cuando exportas un archivo.
            </p>
          </div>

          <article className="editorial-article">
            <div className="guide-head-row">
              <div className="guide-icon-frame" aria-hidden="true">
                <ShieldCheck size={18} strokeWidth={1.5} />
              </div>
              <h2 className="section-heading">Privacidad local por diseño</h2>
            </div>
            <ul className="guide-list">
              <li>
                <strong>Almacenamiento local y nube opcional:</strong> tus proyectos `.essai`, fichas y diagramas se guardan en IndexedDB; si inicias sesión con Google, se sincronizan de forma cifrada con tu cuenta de Firestore.
              </li>
              <li>
                <strong>Sin rastreadores publicitarios:</strong> Essais no comercializa perfiles ni analiza tus borradores con fines ajenos a tu estudio.
              </li>
              <li>
                <strong>Consultas externas transparentes:</strong> al buscar fuentes en Etapa II o activar el asistente de IA opcional, tu dispositivo realiza consultas directas a los catálogos públicos (OpenAlex, Crossref, DOAJ, Wikipedia, Unpaywall) o al endpoint compatible con OpenAI que configures.
              </li>
            </ul>
          </article>
        </div>
      )}

      {section === 'soporte' && (
        <div className="stack-lg">
          <div className="section-intro">
            <h1 className="display-sub">Soporte y ayuda rápida</h1>
            <p className="muted-sm">
              Soluciones prácticas para respaldar tus trabajos, abrir artículos protegidos y exportar documentos.
            </p>
          </div>

          <div className="two-col-spacious">
            <article className="editorial-article">
              <div className="guide-head-row">
                <div className="guide-icon-frame" aria-hidden="true">
                  <LifeBuoy size={18} strokeWidth={1.5} />
                </div>
                <h2 className="section-heading">Respaldos y cambio de equipo</h2>
              </div>
              <p className="article-body">
                Puedes exportar cualquier trabajo en formato estándar `.essai`, Word (.docx) o PDF 1:1 tamaño Carta, o iniciar sesión con Google para sincronizar hasta 10 documentos en la nube.
              </p>
              <div>
                <button type="button" className="action-outline sm" onClick={() => onNavigate('ajustes')}>
                  Ir a Perfil y respaldos
                </button>
              </div>
            </article>

            <article className="editorial-article">
              <div className="guide-head-row">
                <div className="guide-icon-frame" aria-hidden="true">
                  <BookOpen size={18} strokeWidth={1.5} />
                </div>
                <h2 className="section-heading">Visor de PDF y revistas en Web</h2>
              </div>
              <p className="article-body">
                Algunos editores bloquean la lectura incrustada en navegador mediante cabeceras CORS o X-Frame-Options. Cuando ocurra, usa «Ventana paralela», configura un endpoint proxy opcional en Etapa II o ejecuta la versión de escritorio Tauri v2.
              </p>
            </article>
          </div>
        </div>
      )}

      {section === 'contacto' && (
        <div className="stack-lg">
          <div className="section-intro">
            <h1 className="display-sub">Contacto</h1>
            <p className="muted-sm">
              Canales abiertos para docentes, instituciones educativas y reportes técnicos del proyecto Essais.
            </p>
          </div>

          <article className="editorial-article">
            <div className="guide-head-row">
              <div className="guide-icon-frame" aria-hidden="true">
                <Mail size={18} strokeWidth={1.5} />
              </div>
              <h2 className="section-heading">Comunicación directa</h2>
            </div>
            <p className="article-body">
              Para dudas pedagógicas, implementación en aulas de Lengua y Comunicación o sugerencias técnicas sobre la suite académica, escríbenos por correo electrónico o consulta el repositorio de documentación dentro de la Guía.
            </p>
            <div className="editorial-note">
              <span>
                Correo del proyecto: <strong>essais.estudio@gmail.com</strong>
              </span>
            </div>
          </article>
        </div>
      )}
    </div>
  );
};
