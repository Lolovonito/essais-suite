import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Copy,
  Download,
  Feather,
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

interface HomeHubProps {
  projects: EssayProject[];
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

const THEME_OPTIONS: Array<{ id: AuroraTheme; label: string; swatch: string }> = [
  { id: 'cielo', label: 'Cielo Aurora', swatch: 'linear-gradient(135deg, #93c5fd, #c4b5fd)' },
  { id: 'menta', label: 'Menta Sereno', swatch: 'linear-gradient(135deg, #99f6e4, #bae6fd)' },
  { id: 'lavanda', label: 'Lavanda Dulce', swatch: 'linear-gradient(135deg, #ddd6fe, #fbcfe8)' },
  { id: 'nocturno', label: 'Noche Cristalina', swatch: 'linear-gradient(135deg, #1e293b, #312e81)' },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  projects,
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

  return (
    <div className="hub-shell">
      <header className="liquid-dock-wrap">
        <div className="liquid-topbar">
          <div className="brand-pill">
            <div className="brand-gem">
              <Feather size={16} />
            </div>
            <div>
              <strong>Essais</strong>
              <span>Tu estudio de ensayos</span>
            </div>
          </div>

          <nav className="seven-stages-rail" aria-label="Navegación principal">
            <button
              type="button"
              className={`stage-pill ${section === 'inicio' ? 'active' : ''}`}
              onClick={() => setSection('inicio')}
            >
              <Home size={14} /> Inicio y Proyectos
            </button>
            <button
              type="button"
              className={`stage-pill ${section === 'curiosidad' ? 'active' : ''}`}
              onClick={() => setSection('curiosidad')}
            >
              <Compass size={14} /> Rincón de la Curiosidad
            </button>
            <button
              type="button"
              className={`stage-pill ${section === 'guia' ? 'active' : ''}`}
              onClick={() => setSection('guia')}
            >
              <BookOpen size={14} /> Guía del Ensayista
            </button>
            <button
              type="button"
              className={`stage-pill ${section === 'ajustes' ? 'active' : ''}`}
              onClick={() => setSection('ajustes')}
            >
              <Settings size={14} /> Mi Perfil
            </button>
          </nav>

          <div className="dock-actions">
            {latestProject && (
              <button
                type="button"
                className="btn-liquid-primary sm"
                onClick={() => onOpenProject(latestProject.id)}
              >
                Continuar ensayo <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="stage-canvas centered-stage">
        {section === 'inicio' && (
          <div className="stack-lg">
            {/* Banner de Bienvenida estilo Mi Primera Encarta */}
            <section className="glass-card hub-welcome-hero">
              <div className="hub-welcome-copy">
                <span className="kicker-chip">✨ Bienvenido a tu cabina de pensamiento</span>
                <h1>
                  {profile.name.trim()
                    ? `¡Hola, ${profile.name.trim().split(' ')[0]}! ¿Qué idea vamos a explorar hoy?`
                    : '¡Hola! Explora, investiga y escribe ensayos con tu propia voz'}
                </h1>
                <p>
                  Inspirado en <em>Mi Primera Encarta</em>: un espacio seguro, visual y sin distracciones para aprender a investigar y argumentar en 7 pasos claros.
                </p>
                <div className="row-start wrap-row" style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="btn-liquid-primary"
                    onClick={() => setShowNewModal(true)}
                  >
                    <Plus size={16} /> Crear nuevo ensayo
                  </button>
                  <button
                    type="button"
                    className="btn-glass-pill"
                    onClick={() => setSection('curiosidad')}
                  >
                    <Compass size={15} /> Explorar temas en el Rincón de la Curiosidad
                  </button>
                  <button
                    type="button"
                    className="btn-glass-pill"
                    onClick={() => importFileRef.current?.click()}
                  >
                    <FolderOpen size={15} /> Abrir archivo .essais
                  </button>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onImportProjectFile(f);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
              <div className="hub-encarta-orb" aria-hidden="true">
                <span>🪶</span>
              </div>
            </section>

            {/* Galería de Proyectos Guardados */}
            <section className="stack-md">
              <div className="row-between">
                <div>
                  <span className="kicker-chip">Biblioteca local</span>
                  <h2 className="card-h3">Mis ensayos guardados ({projects.length})</h2>
                </div>
              </div>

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
                            ? '🔬 Expositivo'
                            : proj.meta.modality === 'critico'
                              ? '🎬 Crítico'
                              : '⚖️ Argumentativo'}
                        </span>
                        <span className="muted-xs">{dateLabel}</span>
                      </div>

                      <h3 className="project-tile-title">
                        {proj.meta.title.trim() || 'Ensayo sin título'}
                      </h3>
                      <p className="project-tile-question">
                        {proj.etapa3.refinedProblem ||
                          proj.etapa1.initialProblem ||
                          'Empieza eligiendo tu pregunta guía en la Etapa I.'}
                      </p>

                      <div className="stack-xs">
                        <div className="row-between muted-xs">
                          <span>Avance en 7 etapas</span>
                          <strong>{diag.readinessPercent}%</strong>
                        </div>
                        <div className="liquid-bar-track">
                          <div
                            className="liquid-bar-fill"
                            style={{ width: `${diag.readinessPercent}%` }}
                          />
                        </div>
                        <div className="row-between muted-xs">
                          <span>{diag.totalWords} palabras</span>
                          <span>{proj.sources.length} lectura(s)</span>
                        </div>
                      </div>

                      <div className="row-between" style={{ marginTop: 6 }}>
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
                            title="Exportar archivo .essais.json"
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
            </section>
          </div>
        )}

        {/* RINCÓN DE LA CURIOSIDAD (ADN Mi Primera Encarta) */}
        {section === 'curiosidad' && (
          <div className="stack-lg">
            <div className="glass-card card-pad stack-sm">
              <span className="kicker-chip">🌍 Inspirado en Mi Primera Encarta</span>
              <h2 className="card-h3">Rincón de la Curiosidad: elige un mundo y descubre una pregunta</h2>
              <p className="muted-sm">
                Explora temas fascinantes. Si alguno despierta tu curiosidad, conviértelo en un nuevo ensayo con un solo clic.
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
                    <span className="soft-tag tag-semilla_propia">
                      {activeRealm.emoji} {activeRealm.name}
                    </span>
                    <h3 className="card-h3" style={{ marginTop: 8 }}>
                      {art.title}
                    </h3>
                  </div>
                  <p className="mini-card-body">{art.wonderFact}</p>
                  <div className="context-tip-pill">
                    <Sparkles size={15} />
                    <span>
                      <strong>Pregunta para tu ensayo:</strong> {art.starterQuestion}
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
                    Investigar y ensayar este tema <ArrowRight size={15} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* GUÍA INTERACTIVA DEL ENSAYISTA */}
        {section === 'guia' && (
          <div className="stack-lg">
            <div className="glass-card card-pad">
              <span className="kicker-chip">🧭 Aprende sin enredos</span>
              <h2 className="card-h3">Guía rápida del joven ensayista</h2>
              <p className="muted-sm">
                Todo lo que necesitas saber para entender qué es un ensayo y cómo aprovechar las 7 etapas de Lengua y Comunicación III.
              </p>
            </div>

            <div className="two-col-spacious">
              {ENCARTA_GUIDE_CARDS.map((card) => (
                <article key={card.id} className="glass-card card-pad stack-sm">
                  <div className="row-start">
                    <span style={{ fontSize: '1.6rem' }}>{card.emoji}</span>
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

        {/* MI PERFIL Y AJUSTES */}
        {section === 'ajustes' && (
          <div className="stack-lg">
            <div className="two-col-spacious">
              <div className="glass-card card-pad stack-md">
                <div>
                  <span className="kicker-chip">🎓 Datos escolares</span>
                  <h2 className="card-h3">Tu perfil para portadas APA 7</h2>
                  <p className="muted-sm">
                    Cada ensayo nuevo se llenará automáticamente con estos datos.
                  </p>
                </div>

                <label className="clean-field">
                  <span>Tu nombre completo</span>
                  <input
                    type="text"
                    placeholder="Ej. Sofía Ramírez"
                    value={profile.name}
                    onChange={(e) => onUpdateProfile({ ...profile, name: e.target.value })}
                  />
                </label>

                <label className="clean-field">
                  <span>Escuela / Preparatoria</span>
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
                    <span>Profesor/a</span>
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
                  <span className="kicker-chip">🎨 Atmósfera Liquid Glass</span>
                  <h2 className="card-h3">Personaliza tu estudio</h2>
                </div>

                <div className="two-col-tight">
                  {THEME_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`style-choice-card ${settings.theme === t.id ? 'selected' : ''}`}
                      onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                    >
                      <span
                        className="theme-swatch-dot"
                        style={{ background: t.swatch }}
                      />
                      <strong>{t.label}</strong>
                    </button>
                  ))}
                </div>

                <div className="row-between">
                  <span className="mini-heading">Tamaño del texto al leer y escribir</span>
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
                  <span className="mini-heading">Copia de seguridad de tu biblioteca</span>
                  <div className="row-start wrap-row">
                    <button
                      type="button"
                      className="btn-glass-pill sm"
                      onClick={() => exportFullBackupJson(projects, profile, settings)}
                    >
                      <Download size={14} /> Respaldar todos ({projects.length})
                    </button>
                    <button
                      type="button"
                      className="btn-glass-pill sm"
                      onClick={() => backupFileRef.current?.click()}
                    >
                      <Upload size={14} /> Restaurar respaldo
                    </button>
                    <input
                      ref={backupFileRef}
                      type="file"
                      accept=".json"
                      style={{ display: 'none' }}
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

      {/* Modal para crear un Nuevo Ensayo desde plantilla */}
      {showNewModal && (
        <div className="reader-backdrop" role="dialog" aria-modal="true" aria-label="Nuevo ensayo">
          <form className="glass-card new-project-modal stack-md" onSubmit={handleConfirmCreate}>
            <div className="row-between">
              <div>
                <span className="kicker-chip">✨ Nuevo proyecto</span>
                <h2 className="card-h3">Elige cómo empezar tu ensayo</h2>
              </div>
              <button
                type="button"
                className="btn-icon-glass"
                onClick={() => setShowNewModal(false)}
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
              <span>Título provisional (opcional, puedes cambiarlo después)</span>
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
