import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
  X,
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
import { ModalDialog } from './ui/ModalDialog.tsx';
import { EmptyState, ErrorState, SkeletonList } from './ui/StateViews.tsx';
import { StudioIcon } from './ui/StudioIcon.tsx';

interface HomeHubProps {
  section: HubSection;
  onChangeSection: (section: HubSection) => void;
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
  onNotify: (msg: string, opts?: { tone?: 'info' | 'error' }) => void;
  onUpdateProfile: (profile: UserProfile) => void;
  onUpdateSettings: (settings: AppSettings) => void;
}

const THEME_OPTIONS: Array<{ id: AuroraTheme; label: string; desc: string }> = [
  { id: 'cielo', label: 'Papel Mineral', desc: 'Claro con acento azul petróleo' },
  { id: 'menta', label: 'Atlas Botánico', desc: 'Fresco con acento verde bosque' },
  { id: 'lavanda', label: 'Tinta y Lino', desc: 'Lino frío con acento índigo editorial' },
  { id: 'nocturno', label: 'Estudio Nocturno', desc: 'Oscuro descansado de alto contraste' },
];

const HUB_NAV_ITEMS: Array<{ id: HubSection; label: string; icon: React.FC<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }> }> = [
  { id: 'inicio', label: 'Proyectos', icon: Home },
  { id: 'curiosidad', label: 'Curiosidad', icon: Compass },
  { id: 'guia', label: 'Guía', icon: BookOpen },
  { id: 'ajustes', label: 'Perfil', icon: Settings },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  section,
  onChangeSection,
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
  onNotify,
  onUpdateProfile,
  onUpdateSettings,
}) => {
  const [showNewModal, setShowNewModal] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedTpl, setSelectedTpl] = useState<ProjectTemplate>(PROJECT_TEMPLATES[0]);
  const [newTitle, setNewTitle] = useState('');
  const [selectedRealmId, setSelectedRealmId] = useState<string>(CURIOSITY_REALMS[0].id);

  const importFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const latestProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const activeRealm =
    CURIOSITY_REALMS.find((r) => r.id === selectedRealmId) ?? CURIOSITY_REALMS[0];

  // Deterministic daily rotation across all curiosity articles
  const dailySpotlight = useMemo(() => {
    const all = CURIOSITY_REALMS.flatMap((realm) =>
      realm.articles.map((article) => ({ realmName: realm.name, article }))
    );
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / 86_400_000);
    return all[dayOfYear % all.length] ?? all[0];
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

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
  const activeNavLabel = HUB_NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Proyectos';

  return (
    <div className="hub-shell">
      <header className="nav-shell">
        <div className="floating-nav">
          <div className="nav-brand">
            <div className="brand-mark" aria-hidden="true">
              <Feather size={16} strokeWidth={1.5} />
            </div>
            <div className="brand-copy">
              <span className="brand-wordmark">Essais</span>
              <span className="brand-meta">Estudio de ensayos</span>
            </div>
          </div>

          <nav className="nav-rail" aria-label="Navegación principal">
            {HUB_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-pill ${isActive ? 'active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onChangeSection(item.id)}
                >
                  <Icon size={15} strokeWidth={1.5} aria-hidden={true} /> {item.label}
                </button>
              );
            })}
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="mobile-nav-trigger"
              aria-expanded={mobileMenuOpen}
              aria-label="Abrir menú de navegación"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <span>{activeNavLabel}</span>
              <span className="hamburger-box" aria-hidden="true">
                <span className="hamburger-line top" />
                <span className="hamburger-line bottom" />
              </span>
            </button>

            {latestProject && (
              <button
                type="button"
                className="action-outline sm hub-resume-btn"
                onClick={() => onOpenProject(latestProject.id)}
              >
                Retomar ensayo
              </button>
            )}
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="mobile-menu-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Navegación principal"
        >
          <div className="row-between" style={{ maxWidth: 480, width: '100%', marginInline: 'auto' }}>
            <span className="brand-wordmark">Essais</span>
            <button
              type="button"
              className="icon-action"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Cerrar menú"
            >
              <X size={20} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
          <div className="mobile-menu-list">
            {HUB_NAV_ITEMS.map((item, idx) => {
              const isActive = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-menu-item ${isActive ? 'active' : ''}`}
                  style={{ '--i': idx } as React.CSSProperties}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    onChangeSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                >
                  <span>{item.label}</span>
                  <span className="mobile-menu-status">{isActive ? 'Actual' : ''}</span>
                </button>
              );
            })}
            {latestProject && (
              <button
                type="button"
                className="mobile-menu-item"
                style={{ '--i': HUB_NAV_ITEMS.length } as React.CSSProperties}
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenProject(latestProject.id);
                }}
              >
                <span>Retomar ensayo</span>
                <span className="mobile-menu-status">Estudio</span>
              </button>
            )}
          </div>
        </div>
      )}

      <main className="stage-canvas stage-enter" key={section}>
        {section === 'inicio' && (
          <div className="stack-xl">
            <section className="hub-bento" aria-label="Bienvenida y tema sugerido">
              <div className="bezel-frame">
                <div className="bezel-core hub-hero-copy">
                  <h1 className="display-heading">
                    {firstName
                      ? `Hola, ${firstName}. ¿Qué pregunta investigamos hoy?`
                      : 'Investiga fuentes reales y escribe con tu propia voz.'}
                  </h1>
                  <p className="hub-hero-lead">
                    Consulta artículos en acceso abierto, ordena tus argumentos en un mapa vivo y entrega con formato APA 7.
                  </p>
                  <div className="hub-cta-row">
                    <button
                      type="button"
                      className="btn-primary has-island"
                      onClick={() => setShowNewModal(true)}
                    >
                      <span>Nuevo ensayo</span>
                      <span className="cta-trail" aria-hidden="true">
                        <Plus size={15} strokeWidth={1.6} />
                      </span>
                    </button>
                    <button
                      type="button"
                      className="action-outline"
                      onClick={() => onChangeSection('curiosidad')}
                    >
                      <Compass size={15} strokeWidth={1.5} aria-hidden="true" /> Explorar temas
                    </button>
                    <button
                      type="button"
                      className="action-quiet"
                      onClick={() => importFileRef.current?.click()}
                    >
                      <FolderOpen size={15} strokeWidth={1.5} aria-hidden="true" /> Abrir .essais
                    </button>
                    <input
                      ref={importFileRef}
                      type="file"
                      accept=".json"
                      className="sr-hidden"
                      aria-label="Importar archivo de proyecto .essais.json"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportProjectFile(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>

              <aside className="hub-spotlight" aria-label="Tema sugerido del día">
                <div className="stack-xs">
                  <h2 className="spotlight-title">{dailySpotlight.article.title}</h2>
                  <p className="muted-sm">{dailySpotlight.article.wonderFact}</p>
                  <span className="spotlight-meta">Sugerencia del día: {dailySpotlight.realmName}</span>
                </div>
                <div>
                  <button
                    type="button"
                    className="action-outline sm"
                    onClick={() =>
                      onCreateProject({
                        title: '',
                        modality: dailySpotlight.article.modality,
                        topic: dailySpotlight.article.starterTopic,
                        question: dailySpotlight.article.starterQuestion,
                      })
                    }
                  >
                    Ensayar este tema
                  </button>
                </div>
              </aside>
            </section>

            <section className="stack-md" aria-label="Biblioteca local de ensayos">
              <div className="hub-section-head">
                <h2 className="section-heading">
                  Mis ensayos <span className="mono-num muted-count">({projects.length})</span>
                </h2>
                <span className="muted-xs">Guardados sin conexión en este dispositivo</span>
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
                  icon={<FilePlus2 size={20} strokeWidth={1.5} />}
                  title="Todavía no tienes ensayos guardados"
                  description="Crea tu primer proyecto desde cero o elige una plantilla guiada para comenzar."
                  actionLabel="Crear primer ensayo"
                  onAction={() => setShowNewModal(true)}
                />
              ) : (
                <div className="projects-grid">
                  {projects.map((proj) => {
                    const diag = evaluateEssayDiagnostics(proj);
                    const dateLabel = new Date(proj.updatedAt).toLocaleDateString('es-MX', {
                      day: 'numeric',
                      month: 'short',
                    });
                    return (
                      <article key={proj.id} className="project-item">
                        <div className="row-between">
                          <span className="role-tag tag-opinion">
                            {proj.meta.modality === 'expositivo'
                              ? 'Expositivo'
                              : proj.meta.modality === 'critico'
                                ? 'Crítico'
                                : 'Argumentativo'}
                          </span>
                          <time className="muted-xs mono-num" dateTime={proj.updatedAt}>
                            {dateLabel}
                          </time>
                        </div>

                        <h3 className="project-title">
                          {proj.meta.title.trim() || 'Ensayo sin título'}
                        </h3>
                        <p className="project-question">
                          {proj.etapa3.refinedProblem ||
                            proj.etapa1.initialProblem ||
                            'Elige tu pregunta guía en la Etapa I.'}
                        </p>

                        <div className="stack-xs">
                          <div className="row-between muted-xs">
                            <span>Progreso en 7 etapas</span>
                            <strong className="mono-num">{diag.readinessPercent}%</strong>
                          </div>
                          <div className="meter-track" role="progressbar" aria-valuenow={diag.readinessPercent} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso del ensayo">
                            <div
                              className="meter-fill"
                              style={{ transform: `scaleX(${diag.readinessPercent / 100})` }}
                            />
                          </div>
                          <div className="row-between muted-xs mono-num">
                            <span>{diag.totalWords} palabras</span>
                            <span>{proj.sources.length} fuente(s)</span>
                          </div>
                        </div>

                        <div className="row-between project-footer">
                          <button
                            type="button"
                            className="action-outline sm tone-accent"
                            onClick={() => onOpenProject(proj.id)}
                          >
                            Abrir estudio
                          </button>
                          <div className="row-end">
                            <button
                              type="button"
                              className="icon-action sm"
                              onClick={() => onDuplicateProject(proj)}
                              aria-label="Duplicar ensayo"
                              title="Duplicar ensayo"
                            >
                              <Copy size={15} strokeWidth={1.5} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="icon-action sm"
                              onClick={() => {
                                exportProjectJson(proj);
                                onNotify('Proyecto descargado en formato .essais.json.');
                              }}
                              aria-label="Exportar proyecto (.essais.json)"
                              title="Exportar .essais.json"
                            >
                              <Download size={15} strokeWidth={1.5} aria-hidden="true" />
                            </button>
                            {projects.length > 1 && (
                              <button
                                type="button"
                                className="icon-action sm danger"
                                onClick={() => onDeleteProject(proj.id)}
                                aria-label="Eliminar ensayo"
                                title="Eliminar ensayo"
                              >
                                <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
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
            <div className="section-intro">
              <h1 className="display-sub">Rincón de la Curiosidad</h1>
              <p className="muted-sm">
                Selecciona una temática y convierte cualquiera de estas preguntas en el punto de partida de tu próximo ensayo.
              </p>

              <div className="chip-row" role="tablist" aria-label="Temáticas de curiosidad">
                {CURIOSITY_REALMS.map((realm) => (
                  <button
                    key={realm.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedRealmId === realm.id}
                    className={`chip-option ${selectedRealmId === realm.id ? 'active' : ''}`}
                    onClick={() => setSelectedRealmId(realm.id)}
                  >
                    <StudioIcon name={realm.iconKey} size={15} />
                    <span>{realm.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="two-col-spacious">
              {activeRealm.articles.map((art) => (
                <article key={art.title} className="editorial-article">
                  <div className="stack-xs">
                    <span className="role-tag tag-example">{activeRealm.name}</span>
                    <h2 className="section-heading">{art.title}</h2>
                  </div>
                  <p className="article-body">{art.wonderFact}</p>
                  <div className="editorial-note">
                    <Sparkles size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
                    <span>
                      <strong>Pregunta detonadora:</strong> {art.starterQuestion}
                    </span>
                  </div>
                  <div>
                    <button
                      type="button"
                      className="action-outline tone-accent"
                      onClick={() =>
                        onCreateProject({
                          title: '',
                          modality: art.modality,
                          topic: art.starterTopic,
                          question: art.starterQuestion,
                        })
                      }
                    >
                      Investigar este tema
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {section === 'guia' && (
          <div className="stack-lg">
            <div className="section-intro">
              <h1 className="display-sub">Guía del joven ensayista</h1>
              <p className="muted-sm">
                Principios esenciales del género ensayístico y de las 7 etapas de Lengua y Comunicación III, explicados sin rodeos.
              </p>
            </div>

            <div className="two-col-spacious">
              {ENCARTA_GUIDE_CARDS.map((card) => (
                <article key={card.id} className="editorial-article">
                  <div className="guide-head-row">
                    <div className="guide-icon-frame" aria-hidden="true">
                      <StudioIcon name={card.iconKey} size={19} />
                    </div>
                    <div className="stack-xs">
                      <h2 className="section-heading">{card.title}</h2>
                      <span className="muted-xs">{card.subtitle}</span>
                    </div>
                  </div>
                  <p className="article-body">{card.summary}</p>
                  <ul className="guide-list">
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
            <div className="section-intro">
              <h1 className="display-sub">Perfil escolar y ambiente de lectura</h1>
              <p className="muted-sm">
                Personaliza tus datos de portada APA 7, la atmósfera cromática del estudio y tus copias locales.
              </p>
            </div>

            <div className="settings-grid">
              <section className="surface-well stack-md" aria-label="Tu perfil escolar">
                <div className="stack-xs">
                  <h2 className="section-heading">Tu perfil escolar</h2>
                  <p className="muted-sm">
                    Cada ensayo nuevo tomará automáticamente estos datos para tu portada APA 7.
                  </p>
                </div>

                <label className="clean-field">
                  <span className="field-label">Nombre completo</span>
                  <input
                    className="app-input"
                    type="text"
                    name="author-name"
                    autoComplete="name"
                    placeholder="Ej. Sofía Ramírez"
                    value={profile.name}
                    onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                  />
                  <span className="field-helper">Aparece en la portada de tus entregas</span>
                </label>

                <label className="clean-field">
                  <span className="field-label">Escuela o preparatoria</span>
                  <input
                    className="app-input"
                    type="text"
                    name="institution"
                    autoComplete="organization"
                    placeholder="Ej. Preparatoria Horizonte"
                    value={profile.institution}
                    onChange={(e) => onUpdateProfile({ ...profile, institution: e.target.value })}
                  />
                  <span className="field-helper" />
                </label>

                <div className="two-col-tight">
                  <label className="clean-field">
                    <span className="field-label">Materia</span>
                    <input
                      className="app-input"
                      type="text"
                      name="course"
                      value={profile.course}
                      onChange={(e) => onUpdateProfile({ ...profile, course: e.target.value })}
                    />
                    <span className="field-helper" />
                  </label>
                  <label className="clean-field">
                    <span className="field-label">Docente</span>
                    <input
                      className="app-input"
                      type="text"
                      name="instructor"
                      placeholder="Ej. Prof. Marco Vega"
                      value={profile.instructor}
                      onChange={(e) => onUpdateProfile({ ...profile, instructor: e.target.value })}
                    />
                    <span className="field-helper" />
                  </label>
                </div>
              </section>

              <section className="surface-well stack-md" aria-label="Personaliza el estudio">
                <h2 className="section-heading">Personaliza el estudio</h2>

                <div className="choice-grid-2" role="radiogroup" aria-label="Atmósfera cromática">
                  {THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={settings.theme === t.id}
                      className={`choice-option ${settings.theme === t.id ? 'selected' : ''}`}
                      onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                    >
                      <span className={`theme-swatch swatch-${t.id}`} aria-hidden="true" />
                      <div>
                        <span className="choice-option-title">{t.label}</span>
                        <span className="choice-option-desc">{t.desc}</span>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="row-between">
                  <span className="meta-label">Escala tipográfica</span>
                  <div className="seg-group" role="tablist" aria-label="Tamaño de letra">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={settings.fontScale === 'normal'}
                      className={settings.fontScale === 'normal' ? 'seg-tab active' : 'seg-tab'}
                      onClick={() => onUpdateSettings({ ...settings, fontScale: 'normal' })}
                    >
                      Normal
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={settings.fontScale === 'grande'}
                      className={settings.fontScale === 'grande' ? 'seg-tab active' : 'seg-tab'}
                      onClick={() => onUpdateSettings({ ...settings, fontScale: 'grande' })}
                    >
                      Grande
                    </button>
                  </div>
                </div>

                <div className="settings-divider">
                  <span className="meta-label">Copia de seguridad local</span>
                  <div className="row-start wrap-row">
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => {
                        exportFullBackupJson(projects, profile, settings);
                        onNotify(`Respaldo completo descargado (${projects.length} ensayos).`);
                      }}
                    >
                      <Download size={15} strokeWidth={1.5} aria-hidden="true" /> Respaldar ({projects.length})
                    </button>
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => backupFileRef.current?.click()}
                    >
                      <Upload size={15} strokeWidth={1.5} aria-hidden="true" /> Restaurar copia
                    </button>
                    <input
                      ref={backupFileRef}
                      type="file"
                      accept=".json"
                      className="sr-hidden"
                      aria-label="Seleccionar archivo de respaldo JSON"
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
              </section>
            </div>
          </div>
        )}
      </main>

      <ModalDialog open={showNewModal} label="Crear nuevo ensayo" onClose={() => setShowNewModal(false)}>
        <form className="dialog-surface stack-md" onSubmit={handleConfirmCreate}>
          <div className="row-between">
            <h2 className="section-heading">Elige el enfoque inicial</h2>
            <button
              type="button"
              className="icon-action"
              onClick={() => setShowNewModal(false)}
              aria-label="Cerrar ventana"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <div className="choice-grid-2" role="radiogroup" aria-label="Plantilla de ensayo">
            {PROJECT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                role="radio"
                aria-checked={selectedTpl.id === tpl.id}
                className={`choice-option ${selectedTpl.id === tpl.id ? 'selected' : ''}`}
                onClick={() => setSelectedTpl(tpl)}
              >
                <span className="choice-icon" aria-hidden="true">
                  <StudioIcon name={tpl.iconKey} size={17} />
                </span>
                <div>
                  <span className="choice-option-title">{tpl.name}</span>
                  <span className="choice-option-desc">{tpl.description}</span>
                </div>
              </button>
            ))}
          </div>

          <label className="clean-field">
            <span className="field-label">Título provisional (opcional)</span>
            <input
              className="app-input"
              type="text"
              placeholder="Ej. ¿Por qué necesitamos dormir bien?"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <span className="field-helper">Podrás cambiarlo o afinarlo en la Etapa V.</span>
          </label>

          <div className="row-end">
            <button
              type="button"
              className="action-outline"
              onClick={() => setShowNewModal(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Comenzar en Etapa I
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
