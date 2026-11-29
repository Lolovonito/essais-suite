import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Copy,
  Download,
  Feather,
  FilePlus2,
  FolderOpen,
  Home,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { evaluateEssayDiagnostics } from '../core/diagnostics.ts';
import { exportProjectJson } from '../core/exportApa.ts';
import { CURIOSITY_REALMS, PROJECT_TEMPLATES, type ProjectTemplate } from '../core/sampleProject.ts';
import { exportFullBackupJson } from '../core/storage.ts';
import type {
  AppSettings,
  AuroraTheme,
  EssayModality,
  EssayProject,
  HubSection,
  UserProfile,
} from '../core/types.ts';
import { ENCARTA_GUIDE_CARDS } from '../core/writingToolkit.ts';
import { EmptyState, ErrorState, SkeletonList } from './ui/StateViews.tsx';

interface HomeHubProps {
  projects: EssayProject[];
  loading: boolean;
  loadError: string | null;
  onRetryLoad: () => void;
  activeProjectId: string;
  profile: UserProfile;
  settings: AppSettings;
  onOpenProject: (projectId: string) => void;
  onCreateProject: (opts: {
    title?: string;
    modality: EssayModality;
    topic: string;
    question: string;
  }) => void;
  onDuplicateProject: (project: EssayProject) => void;
  onDeleteProject: (projectId: string) => void;
  onImportProjectFile: (file: File) => void;
  onImportFullBackup: (rawText: string) => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateSettings: (settings: AppSettings) => void;
}

const THEME_OPTIONS: Array<{ id: AuroraTheme; label: string; desc: string }> = [
  { id: 'cielo', label: 'Papel Mineral', desc: 'Claro con acento azul petróleo' },
  { id: 'menta', label: 'Atlas Menta', desc: 'Fresco con acento verde bosque' },
  { id: 'lavanda', label: 'Arena Editorial', desc: 'Cálido con acento terracota' },
  { id: 'nocturno', label: 'Estudio Nocturno', desc: 'Oscuro suave de bajo brillo' },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  projects,
  loading,
  loadError,
  onRetryLoad,
  activeProjectId,
  profile,
  settings,
  onOpenProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectFile,
  onImportFullBackup,
  onUpdateProfile,
  onUpdateSettings,
}) => {
  const [section, setSection] = useState<HubSection>('inicio');
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedTpl, setSelectedTpl] = useState<ProjectTemplate>(PROJECT_TEMPLATES[0]);
  const [newTitle, setNewTitle] = useState('');
  const [selectedRealmId, setSelectedRealmId] = useState<string>(CURIOSITY_REALMS[0].id);

  const importFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const latestProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const activeRealm =
    CURIOSITY_REALMS.find((r) => r.id === selectedRealmId) ?? CURIOSITY_REALMS[0];

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateProject({
      title: newTitle.trim(),
      modality: selectedTpl.modality,
      topic: selectedTpl.suggestedTopic,
      question: selectedTpl.suggestedQuestion,
    });
    setNewTitle('');
    setShowNewModal(false);
  };

  const firstName = profile.name.trim().split(' ')[0];

  return (
    <div className="hub-shell">
      <header className="liquid-dock-wrap">
        <div className="liquid-topbar">
          <div className="brand-pill">
            <div className="brand-gem">
              <Feather size={16} strokeWidth={1.8} />
            </div>
            <div>
              <strong className="brand-name">Essais</strong>
              <span>Estudio de ensayos</span>
            </div>
          </div>

          <nav className="seven-stages-rail" aria-label="Navegación principal">
            <button
              type="button"
              className={`stage-pill ${section === 'inicio' ? 'active' : ''}`}
              onClick={() => setSection('inicio')}
            >
              <Home size={14} /> Proyectos
            </button>
            <button
              type="button"
              className={`stage-pill ${section === 'curiosidad' ? 'active' : ''}`}
              onClick={() => setSection('curiosidad')}
            >
              <Compass size={14} /> Curiosidad
            </button>
            <button
              type="button"
              className={`stage-pill ${section === 'guia' ? 'active' : ''}`}
              onClick={() => setSection('guia')}
            >
              <BookOpen size={14} /> Guía
            </button>
            <button
              type="button"
              className={`stage-pill ${section === 'ajustes' ? 'active' : ''}`}
              onClick={() => setSection('ajustes')}
            >
              <Settings size={14} /> Perfil
            </button>
          </nav>

          <div className="dock-actions">
            {latestProject && (
              <button
                type="button"
                className="btn-liquid-primary sm"
                onClick={() => onOpenProject(latestProject.id)}
              >
                Continuar <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="stage-canvas centered-stage">
        {section === 'inicio' && (
          <div className="stack-lg">
            {/* Bento Editorial Asimétrico (60-30-10) */}
            <section className="hub-bento-grid">
              <div className="glass-card hub-welcome-hero">
                <div className="hub-welcome-copy">
                  <span className="kicker-chip">Estudio guiado · 7 etapas</span>
                  <h1 className="display-heading">
                    {firstName
                      ? `Hola, ${firstName}. ¿Qué pregunta vamos a investigar hoy?`
                      : 'Investiga fuentes reales y escribe ensayos con tu propia voz.'}
                  </h1>
                  <p>
                    Elige una duda que te importe, consulta artículos verificados en acceso abierto y organiza tus argumentos en un mapa vivo con citas APA 7 automáticas.
                  </p>
                  <div className="row-start wrap-row hub-cta-row">
                    <button
                      type="button"
                      className="btn-liquid-primary"
                      onClick={() => setShowNewModal(true)}
                    >
                      <Plus size={16} /> Nuevo ensayo
                    </button>
                    <button
                      type="button"
                      className="btn-glass-pill"
                      onClick={() => setSection('curiosidad')}
                    >
                      <Compass size={15} /> Explorar temas
                    </button>
                    <button
                      type="button"
                      className="btn-glass-pill"
                      onClick={() => importFileRef.current?.click()}
                    >
                      <FolderOpen size={15} /> Abrir .essais
                    </button>
                    <input
                      ref={importFileRef}
                      type="file"
                      accept=".json"
                      className="sr-hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportProjectFile(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>

              <aside className="glass-card hub-side-spotlight">
                <span className="kicker-chip">Chispa de hoy</span>
                <h2 className="spotlight-title">{CURIOSITY_REALMS[0].articles[0].title}</h2>
                <p className="muted-sm">{CURIOSITY_REALMS[0].articles[0].wonderFact}</p>
                <button
                  type="button"
                  className="btn-glass-pill sm"
                  onClick={() =>
                    onCreateProject({
                      title: '',
                      modality: CURIOSITY_REALMS[0].articles[0].modality,
                      topic: CURIOSITY_REALMS[0].articles[0].starterTopic,
                      question: CURIOSITY_REALMS[0].articles[0].starterQuestion,
                    })
                  }
                >
                  Ensayar sobre esto <ArrowRight size={13} />
                </button>
              </aside>
            </section>

            {/* Galería de Proyectos con los 4 Estados Explícitos */}
            <section className="stack-md">
              <div className="row-between">
                <div>
                  <span className="kicker-chip">Estantería local</span>
                  <h2 className="card-h3">
                    Mis ensayos <span className="mono-num muted-count">({projects.length})</span>
                  </h2>
                </div>
              </div>

              {loading ? (
                <SkeletonList count={2} label="Cargando tus ensayos guardados" />
              ) : loadError ? (
                <ErrorState
                  title="No pudimos leer tu biblioteca local"
                  message={loadError}
                  onRetry={onRetryLoad}
                />
              ) : projects.length === 0 ? (
                <EmptyState
                  icon={<FilePlus2 size={20} />}
                  title="Todavía no tienes ensayos guardados"
                  description="Crea tu primer proyecto desde cero o elige una plantilla guiada para comenzar."
                  actionLabel="Crear primer ensayo"
                  onAction={() => setShowNewModal(true)}
                />
              ) : (
                <div className="projects-gallery-grid">
                  {projects.map((proj) => {
                    const diag = evaluateEssayDiagnostics(proj);
                    const dateLabel = new Date(proj.updatedAt).toLocaleDateString('es-MX', {
                      day: 'numeric',
                      month: 'short',
                    });
                    return (
                      <article key={proj.id} className="glass-card project-tile">
                        <div className="row-between">
                          <span className="soft-tag tag-parafrasis">
                            {proj.meta.modality === 'expositivo'
                              ? 'Expositivo'
                              : proj.meta.modality === 'critico'
                                ? 'Crítico'
                                : 'Argumentativo'}
                          </span>
                          <span className="muted-xs mono-num">{dateLabel}</span>
                        </div>

                        <h3 className="project-tile-title">
                          {proj.meta.title.trim() || 'Ensayo sin título'}
                        </h3>
                        <p className="project-tile-question">
                          {proj.etapa3.refinedProblem ||
                            proj.etapa1.initialProblem ||
                            'Elige tu pregunta guía en la Etapa I.'}
                        </p>

                        <div className="stack-xs">
                          <div className="row-between muted-xs">
                            <span>Progreso (7 etapas)</span>
                            <strong className="mono-num">{diag.readinessPercent}%</strong>
                          </div>
                          <div className="liquid-bar-track">
                            <div
                              className="liquid-bar-fill"
                              style={{ width: `${diag.readinessPercent}%` }}
                            />
                          </div>
                          <div className="row-between muted-xs mono-num">
                            <span>{diag.totalWords} pal.</span>
                            <span>{proj.sources.length} fuente(s)</span>
                          </div>
                        </div>

                        <div className="row-between project-tile-footer">
                          <button
                            type="button"
                            className="btn-liquid-primary sm"
                            onClick={() => onOpenProject(proj.id)}
                          >
                            Abrir estudio <ArrowRight size={13} />
                          </button>
                          <div className="row-end">
                            <button
                              type="button"
                              className="btn-icon-glass"
                              onClick={() => onDuplicateProject(proj)}
                              title="Duplicar ensayo"
                            >
                              <Copy size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-glass"
                              onClick={() => exportProjectJson(proj)}
                              title="Exportar .essais.json"
                            >
                              <Download size={13} />
                            </button>
                            {projects.length > 1 && (
                              <button
                                type="button"
                                className="btn-icon-glass danger"
                                onClick={() => {
                                  if (confirm(`¿Eliminar "${proj.meta.title || 'este ensayo'}"?`)) {
                                    onDeleteProject(proj.id);
                                  }
                                }}
                                title="Eliminar ensayo"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {section === 'curiosidad' && (
          <div className="stack-lg">
            <div className="glass-card card-pad stack-sm">
              <span className="kicker-chip">Atlas de exploración</span>
              <h2 className="display-sub">Rincón de la Curiosidad</h2>
              <p className="muted-sm">
                Selecciona una temática y convierte cualquiera de estas preguntas en el punto de partida de tu próximo ensayo.
              </p>

              <div className="realms-tabs-row">
                {CURIOSITY_REALMS.map((realm) => (
                  <button
                    key={realm.id}
                    type="button"
                    className={`realm-pill ${selectedRealmId === realm.id ? 'active' : ''}`}
                    onClick={() => setSelectedRealmId(realm.id)}
                  >
                    <span>{realm.emoji}</span> {realm.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="two-col-spacious">
              {activeRealm.articles.map((art) => (
                <article key={art.title} className="glass-card card-pad stack-md">
                  <div>
                    <span className="soft-tag tag-semilla_propia">{activeRealm.name}</span>
                    <h3 className="card-h3 mt-2">{art.title}</h3>
                  </div>
                  <p className="mini-card-body">{art.wonderFact}</p>
                  <div className="context-tip-pill">
                    <Sparkles size={15} />
                    <span>
                      <strong>Pregunta detonadora:</strong> {art.starterQuestion}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-liquid-primary"
                    onClick={() =>
                      onCreateProject({
                        title: '',
                        modality: art.modality,
                        topic: art.starterTopic,
                        question: art.starterQuestion,
                      })
                    }
                  >
                    Investigar este tema <ArrowRight size={15} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}

        {section === 'guia' && (
          <div className="stack-lg">
            <div className="glass-card card-pad">
              <span className="kicker-chip">Referencia rápida</span>
              <h2 className="display-sub">Guía del joven ensayista</h2>
              <p className="muted-sm">
                Principios esenciales del género ensayístico y de las 7 etapas de Lengua y Comunicación III, explicados sin rodeos.
              </p>
            </div>

            <div className="two-col-spacious">
              {ENCARTA_GUIDE_CARDS.map((card) => (
                <article key={card.id} className="glass-card card-pad stack-sm">
                  <div className="row-start">
                    <span className="guide-emoji-badge">{card.emoji}</span>
                    <div>
                      <span className="kicker-chip">{card.badge}</span>
                      <h3 className="card-h3">{card.title}</h3>
                    </div>
                  </div>
                  <p className="mini-card-body">{card.summary}</p>
                  <ul className="compact-findings-list">
                    {card.bullets.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        )}

        {section === 'ajustes' && (
          <div className="stack-lg">
            <div className="two-col-spacious">
              <div className="glass-card card-pad stack-md">
                <div>
                  <span className="kicker-chip">Datos de portada APA 7</span>
                  <h2 className="card-h3">Tu perfil escolar</h2>
                  <p className="muted-sm">
                    Cada ensayo nuevo tomará automáticamente estos datos para tu portada.
                  </p>
                </div>

                <label className="clean-field">
                  <span>Nombre completo</span>
                  <input
                    type="text"
                    placeholder="Ej. Sofía Ramírez"
                    value={profile.name}
                    onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                  />
                </label>

                <label className="clean-field">
                  <span>Escuela o preparatoria</span>
                  <input
                    type="text"
                    placeholder="Ej. Preparatoria Horizonte"
                    value={profile.institution}
                    onChange={(e) => onUpdateProfile({ ...profile, institution: e.target.value })}
                  />
                </label>

                <div className="two-col-tight">
                  <label className="clean-field">
                    <span>Materia</span>
                    <input
                      type="text"
                      value={profile.course}
                      onChange={(e) => onUpdateProfile({ ...profile, course: e.target.value })}
                    />
                  </label>
                  <label className="clean-field">
                    <span>Docente</span>
                    <input
                      type="text"
                      placeholder="Ej. Prof. Marco Vega"
                      value={profile.instructor}
                      onChange={(e) => onUpdateProfile({ ...profile, instructor: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              <div className="glass-card card-pad stack-md">
                <div>
                  <span className="kicker-chip">Ambiente y lectura</span>
                  <h2 className="card-h3">Personaliza el estudio</h2>
                </div>

                <div className="two-col-tight">
                  {THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`style-choice-card ${settings.theme === t.id ? 'selected' : ''}`}
                      onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                    >
                      <span className={`theme-swatch-dot swatch-${t.id}`} />
                      <div>
                        <strong>{t.label}</strong>
                        <p>{t.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="row-between">
                  <span className="mini-heading">Escala tipográfica</span>
                  <div className="segmented-liquid mini">
                    <button
                      type="button"
                      className={settings.fontScale === 'normal' ? 'seg-btn active' : 'seg-btn'}
                      onClick={() => onUpdateSettings({ ...settings, fontScale: 'normal' })}
                    >
                      Normal
                    </button>
                    <button
                      type="button"
                      className={settings.fontScale === 'grande' ? 'seg-btn active' : 'seg-btn'}
                      onClick={() => onUpdateSettings({ ...settings, fontScale: 'grande' })}
                    >
                      Grande
                    </button>
                  </div>
                </div>

                <div className="saved-books-bar">
                  <span className="mini-heading">Copia de seguridad local</span>
                  <div className="row-start wrap-row">
                    <button
                      type="button"
                      className="btn-glass-pill sm"
                      onClick={() => exportFullBackupJson(projects, profile, settings)}
                    >
                      <Download size={14} /> Respaldar ({projects.length})
                    </button>
                    <button
                      type="button"
                      className="btn-glass-pill sm"
                      onClick={() => backupFileRef.current?.click()}
                    >
                      <Upload size={14} /> Restaurar copia
                    </button>
                    <input
                      ref={backupFileRef}
                      type="file"
                      accept=".json"
                      className="sr-hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = () => onImportFullBackup(String(reader.result));
                        reader.readAsText(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {showNewModal && (
        <div className="reader-backdrop" role="dialog" aria-modal="true" aria-label="Nuevo ensayo">
          <form className="glass-card new-project-modal stack-md" onSubmit={handleConfirmCreate}>
            <div className="row-between">
              <div>
                <span className="kicker-chip">Nuevo proyecto</span>
                <h2 className="card-h3">Elige el enfoque inicial</h2>
              </div>
              <button
                type="button"
                className="btn-icon-glass"
                onClick={() => setShowNewModal(false)}
                aria-label="Cerrar"
              >
                ×
              </button>
            </div>

            <div className="two-col-tight">
              {PROJECT_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`style-choice-card ${selectedTpl.id === tpl.id ? 'selected' : ''}`}
                  onClick={() => setSelectedTpl(tpl)}
                >
                  <span className="choice-emoji">{tpl.emoji}</span>
                  <div>
                    <strong>{tpl.name}</strong>
                    <p>{tpl.description}</p>
                  </div>
                </button>
              ))}
            </div>

            <label className="clean-field">
              <span>Título provisional (opcional)</span>
              <input
                type="text"
                placeholder="Ej. ¿Por qué necesitamos dormir bien?"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </label>

            <div className="row-end">
              <button
                type="button"
                className="btn-glass-pill"
                onClick={() => setShowNewModal(false)}
              >
                Cancelar
              </button>
              <button type="submit" className="btn-liquid-primary">
                Comenzar en Etapa I <ArrowRight size={15} />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
