import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  Cloud,
  Compass,
  Copy,
  Download,
  Feather,
  FolderOpen,
  Home,
  LogIn,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { evaluateEssayDiagnostics } from '../core/diagnostics.ts';
import { exportProjectEssai } from '../core/exportApa.ts';
import {
  CURIOSITY_REALMS,
  getTwelveHourRecommendations,
  PROJECT_TEMPLATES,
  type ProjectTemplate,
} from '../core/sampleProject.ts';
import { exportFullBackupJson } from '../core/storage.ts';
import type {
  AppSettings,
  AuroraTheme,
  EssayModality,
  EssayProject,
  HubSection,
  StageId,
  UserProfile,
} from '../core/types.ts';
import { ENCARTA_GUIDE_CARDS } from '../core/writingToolkit.ts';
import { STAGE_HEADERS } from './stages/stageMeta.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';
import { ErrorState, SkeletonList } from './ui/StateViews.tsx';
import { StudioIcon } from './ui/StudioIcon.tsx';

interface HomeHubProps {
  section: HubSection;
  onChangeSection: (section: HubSection) => void;
  projects: EssayProject[];
  maxEssays: number;
  cloudStatus: 'local' | 'syncing' | 'synced' | 'error';
  loading: boolean;
  loadError: string | null;
  onRetryLoad: () => void;
  activeProjectId: string;
  profile: UserProfile;
  settings: AppSettings;
  userAccount?: { name: string; email: string } | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenProjectAtStage: (projectId: string, stage: StageId) => void;
  onOpenCommandPalette: () => void;
  onCreateProject: (opts: {
    title?: string;
    modality: EssayModality;
    topic: string;
    question: string;
    initialStage?: StageId;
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
  { id: 'cielo', label: 'Atlas Mineral', desc: 'Papel mineral con tinta azul Prusia' },
  { id: 'menta', label: 'Herbario', desc: 'Papel botánico con acento verde salvia' },
  { id: 'lavanda', label: 'Encuadernación', desc: 'Piedra cálida con acento burdeos de imprenta' },
  { id: 'nocturno', label: 'Lámpara Nocturna', desc: 'Estudio oscuro de alto contraste sin deslumbramiento' },
];

const HUB_NAV_ITEMS: Array<{
  id: HubSection;
  label: string;
  icon: React.FC<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'inicio', label: 'Mesa de ensayos', icon: Home },
  { id: 'curiosidad', label: 'Ideas para tu ensayo', icon: Compass },
  { id: 'guia', label: 'Guía del ensayista', icon: BookOpen },
  { id: 'ajustes', label: 'Perfil y ambiente', icon: Settings },
];

const STAGE_CHIPS: Array<{ id: StageId; roman: string; short: string; full: string }> = [
  { id: 1, roman: 'I', short: 'Tema', full: 'Selección del tema' },
  { id: 2, roman: 'II', short: 'Fuentes', full: 'Consulta y fichas' },
  { id: 3, roman: 'III', short: 'Postura', full: 'Pregunta y postura' },
  { id: 4, roman: 'IV', short: 'Mapa', full: 'Análisis de ideas' },
  { id: 5, roman: 'V', short: 'Plan', full: 'Esqueleto lógico' },
  { id: 6, roman: 'VI', short: 'Prosa', full: 'Composición' },
  { id: 7, roman: 'VII', short: 'APA 7', full: 'Revisión y entrega' },
];

export const HomeHub: React.FC<HomeHubProps> = ({
  section,
  onChangeSection,
  projects,
  maxEssays,
  cloudStatus,
  loading,
  loadError,
  onRetryLoad,
  activeProjectId,
  profile,
  settings,
  userAccount,
  onOpenAuth,
  onSignOut,
  onOpenProject,
  onOpenProjectAtStage,
  onOpenCommandPalette,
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
  const [selectedTpl, setSelectedTpl] = useState<ProjectTemplate>(PROJECT_TEMPLATES[0]);
  const [newTitle, setNewTitle] = useState('');
  const [selectedRealmId, setSelectedRealmId] = useState<string>(CURIOSITY_REALMS[0].id);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('essais.sidebarCollapsed.v1') === '1';
  });
  const [signOutStep, setSignOutStep] = useState<0 | 1 | 2>(0);
  const [stagePopupId, setStagePopupId] = useState<StageId | null>(null);
  const [stagePopupStep, setStagePopupStep] = useState<'info' | 'pick'>('info');

  const openStagePopup = (stageId: StageId) => {
    setStagePopupId(stageId);
    setStagePopupStep('info');
  };

  const closeStagePopup = () => {
    setStagePopupId(null);
    setStagePopupStep('info');
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('essais.sidebarCollapsed.v1', next ? '1' : '0');
      } catch {
        // Ignorar
      }
      return next;
    });
  };

  const requestSignOut = () => setSignOutStep(1);
  const cancelSignOut = () => setSignOutStep(0);
  const confirmFinalSignOut = () => {
    setSignOutStep(0);
    onSignOut?.();
  };

  const importFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const latestProject = projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null;
  const secondaryProjects = latestProject
    ? projects.filter((p) => p.id !== latestProject.id)
    : [];

  const latestDiag = useMemo(
    () => (latestProject ? evaluateEssayDiagnostics(latestProject) : null),
    [latestProject]
  );

  const activeRealm =
    CURIOSITY_REALMS.find((r) => r.id === selectedRealmId) ?? CURIOSITY_REALMS[0];

  const [clockMs, setClockMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setClockMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const recommendations = useMemo(
    () => getTwelveHourRecommendations(clockMs, 4),
    [clockMs]
  );

  const nextRefreshText = useMemo(() => {
    const totalMin = Math.max(1, Math.ceil(recommendations.msUntilNextRefresh / 60_000));
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hrs <= 0) return `${mins} min`;
    return mins > 0 ? `${hrs} h ${mins} min` : `${hrs} h`;
  }, [recommendations.msUntilNextRefresh]);

  const atEssayLimit = projects.length >= maxEssays;

  const handleOpenNewModal = () => {
    if (atEssayLimit) {
      if (!userAccount && onOpenAuth) {
        onOpenAuth();
      } else {
        onNotify(
          `Alcanzaste el máximo de ${maxEssays} ensayos. Descarga un archivo .essai o elimina uno para crear otro.`,
          { tone: 'error' }
        );
      }
      return;
    }
    setShowNewModal(true);
  };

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
    <div className={`hub-shell ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
      <aside className="hub-sidebar" aria-label="Navegación del vestíbulo">
        <div className="hub-sidebar-top">
          <div className="hub-brand-row">
            <div
              className="brand-lockup"
              title={
                userAccount
                  ? `Essais · Sesión activa (${userAccount.name})`
                  : 'Essais · Modo local (sin sesión)'
              }
            >
              <div
                className={`brand-seal ${userAccount ? 'is-auth' : 'is-guest'}`}
                aria-hidden="true"
              >
                <Feather size={15} strokeWidth={1.6} />
                {userAccount && (
                  <span className="brand-seal-badge">
                    <Cloud size={8} strokeWidth={2.4} />
                  </span>
                )}
              </div>
              <div className="brand-copy">
                <span className="brand-wordmark">Essais</span>
                <span className="brand-meta">
                  {userAccount ? 'Gabinete en nube' : 'Gabinete local'}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="icon-action sm hub-collapse-btn"
              onClick={toggleSidebar}
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? 'Desplegar barra lateral' : 'Contraer barra lateral'}
              title={sidebarCollapsed ? 'Desplegar barra lateral' : 'Contraer barra lateral'}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen size={15} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <PanelLeftClose size={15} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>
          </div>

          <div className="hub-mobile-actions">
            <button
              type="button"
              className="cmd-trigger-btn hub-cmd"
              onClick={onOpenCommandPalette}
              aria-label="Abrir paleta de comandos (Ctrl K)"
              title="Ir a… (Ctrl K)"
            >
              <span className="row-actions-compact">
                <Search size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="cmd-text-wrap">Ir a…</span>
              </span>
              <kbd>Ctrl K</kbd>
            </button>

            <button
              type="button"
              className="icon-action sm hub-mobile-theme-btn"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  theme: settings.theme === 'nocturno' ? 'cielo' : 'nocturno',
                })
              }
              aria-label={
                settings.theme === 'nocturno'
                  ? 'Cambiar a modo claro Atlas Mineral'
                  : 'Cambiar a Lámpara Nocturna'
              }
              title={settings.theme === 'nocturno' ? 'Modo claro' : 'Lámpara Nocturna'}
            >
              {settings.theme === 'nocturno' ? (
                <Sun size={15} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Moon size={15} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>

            {userAccount && onSignOut ? (
              <button
                type="button"
                className="icon-action sm hub-mobile-theme-btn"
                onClick={requestSignOut}
                aria-label="Cerrar sesión"
                title={`Cerrar sesión (${userAccount.name})`}
              >
                <LogOut size={15} strokeWidth={1.6} aria-hidden="true" />
              </button>
            ) : onOpenAuth ? (
              <button
                type="button"
                className="icon-action sm hub-mobile-theme-btn"
                onClick={onOpenAuth}
                aria-label="Iniciar sesión con Google"
                title="Iniciar sesión con Google (hasta 10 ensayos)"
              >
                <LogIn size={15} strokeWidth={1.6} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <nav aria-label="Salas principales">
          <ul className="sidebar-nav-list">
            {HUB_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = section === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`sidebar-nav-btn ${isActive ? 'active' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => onChangeSection(item.id)}
                  >
                    <span className="sidebar-nav-left">
                      <Icon size={16} strokeWidth={1.6} aria-hidden={true} />
                      <span className="sidebar-nav-label">{item.label}</span>
                    </span>
                    {item.id === 'inicio' && (
                      <span className="sidebar-count">{projects.length}</span>
                    )}
                    {item.id === 'curiosidad' && (
                      <span className="sidebar-count">{CURIOSITY_REALMS.length}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar-foot">
          <div className="sidebar-foot-expanded stack-sm">
            <span className="sidebar-foot-label">Atmósfera de lectura</span>
            <div className="atmosphere-swatches" role="radiogroup" aria-label="Cambiar atmósfera cromática">
              {THEME_OPTIONS.map((t) => {
                const checked = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    aria-label={t.label}
                    title={t.label}
                    className="swatch-btn"
                    onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                  >
                    <span className={`swatch-dot swatch-${t.id}`} aria-hidden="true">
                      {checked && <Check size={9} strokeWidth={2.8} className="swatch-check" />}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="sidebar-quota-row">
              <span className="mono-num">
                {projects.length}/{maxEssays} ensayos (.essai)
              </span>
              <span>
                {userAccount
                  ? cloudStatus === 'syncing'
                    ? 'Sincronizando…'
                    : cloudStatus === 'synced'
                      ? 'En nube'
                      : 'Local'
                  : 'Sin sesión'}
              </span>
            </div>

            {userAccount && onSignOut ? (
              <div className="sidebar-account">
                <div className="sidebar-account-info">
                  <span className="sidebar-account-name">{userAccount.name}</span>
                  {userAccount.email && (
                    <span className="sidebar-account-email">{userAccount.email}</span>
                  )}
                </div>
                <button
                  type="button"
                  className="icon-action sm"
                  onClick={requestSignOut}
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                >
                  <LogOut size={14} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>
            ) : onOpenAuth ? (
              <button
                type="button"
                className="action-outline sm full-w"
                onClick={onOpenAuth}
              >
                <LogIn size={14} strokeWidth={1.6} aria-hidden="true" />
                <span>Iniciar sesión (hasta 10)</span>
              </button>
            ) : null}
          </div>

          <div className="sidebar-foot-collapsed">
            <button
              type="button"
              className="icon-action sm"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  theme: settings.theme === 'nocturno' ? 'cielo' : 'nocturno',
                })
              }
              aria-label={
                settings.theme === 'nocturno'
                  ? 'Cambiar a modo claro Atlas Mineral'
                  : 'Cambiar a Lámpara Nocturna'
              }
              title={settings.theme === 'nocturno' ? 'Modo claro' : 'Lámpara Nocturna'}
            >
              {settings.theme === 'nocturno' ? (
                <Sun size={16} strokeWidth={1.6} aria-hidden="true" />
              ) : (
                <Moon size={16} strokeWidth={1.6} aria-hidden="true" />
              )}
            </button>

            {userAccount && onSignOut ? (
              <button
                type="button"
                className="icon-action sm"
                onClick={requestSignOut}
                aria-label="Cerrar sesión"
                title={`Cerrar sesión (${userAccount.name})`}
              >
                <LogOut size={16} strokeWidth={1.6} aria-hidden="true" />
              </button>
            ) : onOpenAuth ? (
              <button
                type="button"
                className="icon-action sm"
                onClick={onOpenAuth}
                aria-label="Iniciar sesión con Google"
                title="Iniciar sesión con Google (hasta 10 ensayos)"
              >
                <LogIn size={16} strokeWidth={1.6} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </aside>

      <main className="hub-main">
        {section === 'inicio' && (
          <>
            <section className="hub-plate" aria-label="Cabecera del estudio">
              <div className="hub-plate-media" aria-hidden="true">
                <img
                  src="/atelier-plate.jpg"
                  alt="Cuaderno abierto en papel lino con compás de latón, estilográfica azul Prusia y hoja prensada de ginkgo"
                  width={1376}
                  height={768}
                  fetchPriority="high"
                />
              </div>

              <div className="hub-plate-inner">
                <div className="hub-plate-copy">
                  <h1 className="display-heading">
                    {firstName
                      ? `Hola, ${firstName}. ¿Qué pregunta ensayamos hoy?`
                      : 'Pesar ideas, investigar fuentes y escribir con voz propia'}
                  </h1>
                  <p className="hub-hero-lead">
                    Consulta artículos reales en acceso abierto, organiza tus argumentos en un mapa vivo y prepara tu entrega en formato APA 7 sin salir del escritorio.
                  </p>
                  <div className="hub-cta-row">
                    <button
                      type="button"
                      className={latestProject ? 'action-outline tone-accent' : 'btn-primary'}
                      onClick={handleOpenNewModal}
                    >
                      <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> Nuevo ensayo
                    </button>
                    <button
                      type="button"
                      className="action-outline"
                      onClick={() => onChangeSection('curiosidad')}
                    >
                      <Compass size={15} strokeWidth={1.6} aria-hidden="true" /> Ideas para tu ensayo
                    </button>
                    <button
                      type="button"
                      className="action-quiet"
                      onClick={() => importFileRef.current?.click()}
                    >
                      <FolderOpen size={15} strokeWidth={1.6} aria-hidden="true" /> Abrir .essai
                    </button>
                    <input
                      ref={importFileRef}
                      type="file"
                      accept=".essai,.json"
                      className="sr-hidden"
                      aria-label="Importar archivo estándar .essai"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportProjectFile(f);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
              </div>
            </section>

            <div className="hub-body">
              <section className="stack-md" aria-label="Ensayo en curso">
                <div className="hub-section-head">
                  <h2 className="section-heading">
                    Sobre tu mesa de trabajo{' '}
                    <span className="mono-num muted-count">
                      ({projects.length}/{maxEssays})
                    </span>
                  </h2>
                  <span className="muted-xs">
                    {userAccount
                      ? cloudStatus === 'syncing'
                        ? 'Sincronizando .essai en tu cuenta…'
                        : cloudStatus === 'synced'
                          ? 'Formato .essai sincronizado en la nube'
                          : 'Guardado local (.essai)'
                      : 'Guardado local (.essai) · Inicia sesión para hasta 10 en nube'}
                  </span>
                </div>

                {loading ? (
                  <SkeletonList count={2} label="Cargando tus ensayos guardados" />
                ) : loadError ? (
                  <ErrorState
                    title="No pudimos leer tu biblioteca local"
                    message={loadError}
                    onRetry={onRetryLoad}
                  />
                ) : !latestProject || !latestDiag ? (
                  <article className="active-desk is-empty" aria-label="Menú completo de 7 etapas">
                    <div className="active-desk-empty-head row-between wrap-row">
                      <div className="stack-xs">
                        <h3 className="active-desk-title">Mesa libre: elige una etapa para comenzar</h3>
                        <p className="muted-sm">
                          No hay ensayos activos. Pulsa cualquiera de las 7 etapas o crea un proyecto guiado para empezar un archivo .essai.
                        </p>
                      </div>
                      <div className="row-end wrap-row">
                        <button
                          type="button"
                          className="btn-primary sm"
                          onClick={handleOpenNewModal}
                        >
                          <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> Crear primer ensayo
                        </button>
                      </div>
                    </div>

                    <div
                      className="desk-stage-strip is-full"
                      role="group"
                      aria-label="Explorar cualquiera de las 7 etapas"
                    >
                      {STAGE_CHIPS.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          className="desk-stage-cell is-expanded"
                          onClick={() => openStagePopup(st.id)}
                          title={`Ver detalle de Etapa ${st.roman}: ${st.full}`}
                        >
                          <span className="desk-stage-top">
                            <span className="desk-stage-roman">{st.roman}</span>
                          </span>
                          <span className="desk-stage-name">{st.short}</span>
                          <span className="desk-stage-desc">{st.full}</span>
                        </button>
                      ))}
                    </div>
                  </article>
                ) : (
                  <article className="active-desk">
                    <div className="active-desk-main">
                      <div className="row-between wrap-row">
                        <span className="role-tag tag-opinion">
                          {latestProject.meta.modality === 'expositivo'
                            ? 'Ensayo expositivo'
                            : latestProject.meta.modality === 'critico'
                              ? 'Ensayo crítico'
                              : 'Ensayo argumentativo'}
                        </span>
                        <time className="muted-xs mono-num" dateTime={latestProject.updatedAt}>
                          Actualizado{' '}
                          {new Date(latestProject.updatedAt).toLocaleDateString('es-MX', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </time>
                      </div>

                      <h3 className="active-desk-title">
                        {latestProject.meta.title.trim() || 'Ensayo sin título'}
                      </h3>
                      <p className="active-desk-question">
                        {latestProject.etapa3.refinedProblem ||
                          latestProject.etapa1.initialProblem ||
                          'Define tu pregunta guía en la Etapa I para activar el mapa lógico.'}
                      </p>

                      <div className="desk-stage-strip" role="group" aria-label="Explorar las 7 etapas del ensayo">
                        {STAGE_CHIPS.map((st) => {
                          const mat = latestDiag.stageMaturity[st.id];
                          return (
                            <button
                              key={st.id}
                              type="button"
                              className={`desk-stage-cell mat-${mat}`}
                              onClick={() => openStagePopup(st.id)}
                              title={`Ver detalle de Etapa ${st.roman}: ${st.short}`}
                            >
                              <span className="desk-stage-top">
                                <span className="desk-stage-roman">{st.roman}</span>
                                {mat === 'solido' && (
                                  <Check size={12} strokeWidth={2.2} aria-hidden="true" />
                                )}
                              </span>
                              <span className="desk-stage-name">{st.short}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="active-desk-side">
                      <div className="stack-sm">
                        <div className="desk-metrics">
                          <div>
                            <span className="desk-metric-val">{latestDiag.totalWords}</span>
                            <span className="desk-metric-label">Palabras</span>
                          </div>
                          <div>
                            <span className="desk-metric-val">{latestDiag.ownVoicePercent}%</span>
                            <span className="desk-metric-label">Voz propia</span>
                          </div>
                          <div>
                            <span className="desk-metric-val">{latestProject.sources.length}</span>
                            <span className="desk-metric-label">Fuentes</span>
                          </div>
                        </div>

                        <div className="stack-xs">
                          <div className="row-between muted-xs">
                            <span>Avance general en 7 etapas</span>
                            <strong className="mono-num">{latestDiag.readinessPercent}%</strong>
                          </div>
                          <div
                            className="meter-track"
                            role="progressbar"
                            aria-valuenow={latestDiag.readinessPercent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label="Progreso del ensayo activo"
                          >
                            <div
                              className="meter-fill"
                              style={{ transform: `scaleX(${latestDiag.readinessPercent / 100})` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="row-between wrap-row">
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() =>
                            onOpenProjectAtStage(
                              latestProject.id,
                              latestDiag.readinessPercent >= 80 ? 6 : 1
                            )
                          }
                        >
                          Continuar en estudio
                        </button>

                        <div className="row-end">
                          <button
                            type="button"
                            className="icon-action sm"
                            onClick={() => onDuplicateProject(latestProject)}
                            aria-label="Duplicar ensayo"
                            title="Duplicar ensayo"
                          >
                            <Copy size={15} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-action sm"
                            onClick={() => {
                              exportProjectEssai(latestProject);
                              onNotify('Archivo .essai descargado.');
                            }}
                            aria-label="Descargar archivo .essai"
                            title="Descargar .essai"
                          >
                            <Download size={15} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-action sm danger"
                            onClick={() => onDeleteProject(latestProject.id)}
                            aria-label="Eliminar ensayo"
                            title="Eliminar ensayo"
                          >
                            <Trash2 size={15} strokeWidth={1.5} aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                )}

                {secondaryProjects.length > 0 && (
                  <div className="projects-grid">
                    {secondaryProjects.map((proj) => {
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
                          <div className="row-between muted-xs mono-num">
                            <span>{diag.totalWords} pal.</span>
                            <span>{diag.readinessPercent}% avance</span>
                            <span>{proj.sources.length} fuente(s)</span>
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
                                title="Duplicar"
                              >
                                <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="icon-action sm"
                                onClick={() => {
                                  exportProjectEssai(proj);
                                  onNotify('Archivo .essai descargado.');
                                }}
                                aria-label="Descargar archivo .essai"
                                title="Descargar .essai"
                              >
                                <Download size={14} strokeWidth={1.5} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="icon-action sm danger"
                                onClick={() => onDeleteProject(proj.id)}
                                aria-label="Eliminar ensayo"
                                title="Eliminar"
                              >
                                <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="stack-md" aria-label="Recomendaciones rotativas cada 12 horas">
                <div className="hub-section-head">
                  <h2 className="section-heading">Recomendaciones del momento</h2>
                  <span className="muted-xs mono-num">
                    Nuevas ideas cada 12 h · próximo relevo en {nextRefreshText}
                  </span>
                </div>

                <div className="recommendations-grid">
                  {recommendations.items.map((rec) => (
                    <button
                      key={`${rec.realmId}-${rec.article.title}`}
                      type="button"
                      className="realm-card realm-spotlight"
                      onClick={() =>
                        onCreateProject({
                          title: '',
                          modality: rec.article.modality,
                          topic: rec.article.starterTopic,
                          question: rec.article.starterQuestion,
                        })
                      }
                    >
                      <div className="stack-xs">
                        <div className="realm-icon-row">
                          <StudioIcon name={rec.iconKey} size={18} />
                          <span className="muted-xs">{rec.realmName}</span>
                        </div>
                        <span className="realm-title">{rec.article.title}</span>
                        <span className="realm-tagline">{rec.article.wonderFact}</span>
                      </div>
                      <span className="realm-cta">Ensayar este tema</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="stack-md" aria-label="Ideas para tu ensayo">
                <div className="hub-section-head">
                  <h2 className="section-heading">
                    Ideas para tu ensayo{' '}
                    <span className="mono-num muted-count">
                      ({CURIOSITY_REALMS.reduce((acc, r) => acc + r.articles.length, 0)} temas)
                    </span>
                  </h2>
                  <button
                    type="button"
                    className="action-quiet"
                    onClick={() => onChangeSection('curiosidad')}
                  >
                    Ver todos los artículos
                  </button>
                </div>

                <div className="realms-grid">
                  {CURIOSITY_REALMS.map((realm) => (
                    <button
                      key={realm.id}
                      type="button"
                      className="realm-card"
                      onClick={() => {
                        setSelectedRealmId(realm.id);
                        onChangeSection('curiosidad');
                      }}
                    >
                      <div className="stack-xs">
                        <div className="realm-icon-row">
                          <StudioIcon name={realm.iconKey} size={18} />
                          <span className="muted-xs mono-num">
                            {realm.articles.length === 1
                              ? '1 tema'
                              : `${realm.articles.length} temas`}
                          </span>
                        </div>
                        <span className="realm-title">{realm.name}</span>
                        <span className="realm-tagline">{realm.tagline}</span>
                      </div>
                      <span className="realm-cta">Explorar sala</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        {section === 'curiosidad' && (
          <div className="hub-body">
            <div className="section-intro">
              <h1 className="display-sub">Ideas para tu ensayo</h1>
              <p className="muted-sm">
                Selecciona una sala temática y convierte cualquiera de estas preguntas en el punto de partida de tu próximo ensayo.
              </p>

              <div className="chip-row" role="tablist" aria-label="Temáticas de ideas para tu ensayo">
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
                    <Compass size={15} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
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
          <div className="hub-body">
            <div className="section-intro">
              <h1 className="display-sub">Guía del joven ensayista</h1>
              <p className="muted-sm">
                Principios esenciales del género ensayístico (Montaigne, Hernández y Llaca) y de las 7 etapas de Lengua y Comunicación III.
              </p>
            </div>

            <div className="two-col-spacious">
              {ENCARTA_GUIDE_CARDS.map((card) => (
                <article key={card.id} className="editorial-article">
                  <div className="guide-head-row">
                    <div className="guide-icon-frame" aria-hidden="true">
                      <StudioIcon name={card.iconKey} size={18} />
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
          <div className="hub-body">
            <div className="section-intro">
              <h1 className="display-sub">Perfil escolar y ambiente de lectura</h1>
              <p className="muted-sm">
                Personaliza tus datos de portada APA 7, la atmósfera cromática del estudio y tus copias locales.
              </p>
            </div>

            <div className="settings-grid">
              <section className="surface-sheet stack-md" aria-label="Tu perfil escolar">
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

              <section className="surface-sheet stack-md" aria-label="Personaliza el estudio">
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
                      <Download size={14} strokeWidth={1.5} aria-hidden="true" /> Respaldar ({projects.length})
                    </button>
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => backupFileRef.current?.click()}
                    >
                      <Upload size={14} strokeWidth={1.5} aria-hidden="true" /> Restaurar copia
                    </button>
                    <input
                      ref={backupFileRef}
                      type="file"
                      accept=".essai,.json"
                      className="sr-hidden"
                      aria-label="Seleccionar archivo de respaldo .essai o JSON"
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
                  <StudioIcon name={tpl.iconKey} size={16} />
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

      <ModalDialog
        open={signOutStep > 0}
        label="Confirmar cierre de sesión"
        onClose={cancelSignOut}
      >
        <div className="dialog-surface stack-md">
          <div className="row-between">
            <h2 className="section-heading">
              {signOutStep === 1
                ? '¿Cerrar tu sesión de Google?'
                : 'Segunda advertencia: confirma el cierre'}
            </h2>
            <button
              type="button"
              className="icon-action sm"
              onClick={cancelSignOut}
              aria-label="Cancelar cierre de sesión"
            >
              <X size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          {signOutStep === 1 ? (
            <>
              <p className="muted-sm">
                Se desconectará la cuenta{' '}
                <strong>{userAccount?.email || userAccount?.name || 'actual'}</strong> de este navegador.
                Volverás al modo local con límite de 2 ensayos; tus archivos <code>.essai</code> sincronizados permanecerán guardados en la nube.
              </p>
              <div className="row-end">
                <button type="button" className="action-outline" onClick={cancelSignOut}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="action-outline tone-warning"
                  onClick={() => setSignOutStep(2)}
                >
                  Continuar
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="editorial-note tone-warning" role="alert">
                <AlertTriangle size={16} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  <strong>Advertencia final:</strong> asegúrate de que tus cambios recientes ya estén sincronizados o descargados en <code>.essai</code> antes de salir. ¿Deseas cerrar sesión definitivamente?
                </span>
              </div>
              <div className="row-end">
                <button
                  type="button"
                  className="action-outline"
                  onClick={() => setSignOutStep(1)}
                >
                  Volver
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={confirmFinalSignOut}
                >
                  <LogOut size={15} strokeWidth={1.6} aria-hidden="true" /> Sí, cerrar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </ModalDialog>

      <ModalDialog
        open={stagePopupId !== null}
        label={stagePopupId ? `Detalle de Etapa ${STAGE_HEADERS[stagePopupId].roman}` : 'Detalle de etapa'}
        onClose={closeStagePopup}
      >
        {stagePopupId && (() => {
          const meta = STAGE_HEADERS[stagePopupId];
          return (
            <div className="dialog-surface stack-md">
              <div className="row-between">
                <div className="row-start">
                  <span className="stage-folio mono-num" aria-hidden="true">
                    {meta.roman}
                  </span>
                  <div className="stack-xs">
                    <span className="stage-step-caption">{meta.stepCaption}</span>
                    <h2 className="section-heading">{meta.stageName}</h2>
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-action sm"
                  onClick={closeStagePopup}
                  aria-label="Cerrar ventana de etapa"
                >
                  <X size={16} strokeWidth={1.6} aria-hidden="true" />
                </button>
              </div>

              {stagePopupStep === 'info' ? (
                <>
                  <div className="stack-sm">
                    <p className="stage-popup-lead">{meta.title}</p>
                    <p className="muted-sm">{meta.subtitle}</p>
                    <div className="editorial-note">
                      <Compass size={16} strokeWidth={1.6} className="editorial-note-icon" aria-hidden="true" />
                      <span>
                        <strong>En qué consiste:</strong> {meta.why}
                      </span>
                    </div>
                  </div>

                  <div className="row-end wrap-row">
                    <button type="button" className="action-outline" onClick={closeStagePopup}>
                      Cerrar
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setStagePopupStep('pick')}
                    >
                      Ir a Etapa {meta.roman}
                    </button>
                  </div>
                </>
              ) : projects.length === 0 ? (
                <>
                  <div className="editorial-note tone-warning" role="status">
                    <AlertTriangle size={16} strokeWidth={1.6} aria-hidden="true" />
                    <span>
                      <strong>Aún no tienes ningún ensayo disponible.</strong> Crea tu primer archivo{' '}
                      <code>.essai</code> y te llevaremos directamente a la Etapa {meta.roman} ({meta.stageName}).
                    </span>
                  </div>

                  <div className="row-end wrap-row">
                    <button
                      type="button"
                      className="action-outline"
                      onClick={() => setStagePopupStep('info')}
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => {
                        const targetStage = stagePopupId;
                        closeStagePopup();
                        onCreateProject({
                          title: '',
                          modality: 'argumentativo',
                          topic: '',
                          question: '',
                          initialStage: targetStage,
                        });
                      }}
                    >
                      <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> Crear nuevo ensayo
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="stack-xs">
                    <p className="meta-label">
                      Selecciona el ensayo para abrir en Etapa {meta.roman}
                    </p>
                    <p className="muted-xs">
                      {userAccount
                        ? `Mostrando tus ensayos sincronizados en la nube (${projects.length}/${maxEssays}).`
                        : `Mostrando tus ensayos guardados en este navegador (${projects.length}/${maxEssays}).`}
                    </p>
                  </div>

                  <ul className="stage-picker-list" aria-label="Lista de ensayos disponibles">
                    {projects.map((proj) => {
                      const diag = evaluateEssayDiagnostics(proj);
                      const mat = diag.stageMaturity[stagePopupId];
                      const matLabel =
                        mat === 'solido'
                          ? 'Completa'
                          : mat === 'en_curso'
                            ? 'En curso'
                            : 'Pendiente';
                      return (
                        <li key={proj.id}>
                          <button
                            type="button"
                            className="stage-picker-row"
                            onClick={() => {
                              const targetStage = stagePopupId;
                              closeStagePopup();
                              onOpenProjectAtStage(proj.id, targetStage);
                            }}
                          >
                            <div className="stack-xs" style={{ minWidth: 0 }}>
                              <span className="stage-picker-title">
                                {proj.meta.title.trim() || 'Ensayo sin título'}
                              </span>
                              <span className="muted-xs mono-num">
                                {diag.totalWords} pal. · {diag.readinessPercent}% avance ·{' '}
                                {userAccount ? 'Nube' : 'Local'}
                              </span>
                            </div>
                            <span
                              className={
                                mat === 'solido'
                                  ? 'role-tag tag-example'
                                  : mat === 'en_curso'
                                    ? 'role-tag tag-opinion'
                                    : 'role-tag'
                              }
                            >
                              {matLabel}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="row-between wrap-row">
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => setStagePopupStep('info')}
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      className="action-outline sm tone-accent"
                      onClick={() => {
                        const targetStage = stagePopupId;
                        closeStagePopup();
                        onCreateProject({
                          title: '',
                          modality: 'argumentativo',
                          topic: '',
                          question: '',
                          initialStage: targetStage,
                        });
                      }}
                    >
                      <Plus size={14} strokeWidth={1.6} aria-hidden="true" /> Crear nuevo en Etapa {meta.roman}
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })()}
      </ModalDialog>
    </div>
  );
};
