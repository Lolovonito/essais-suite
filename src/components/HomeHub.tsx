import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Compass,
  Copy,
  Download,
  Eye,
  Feather,
  FileUp,
  FolderOpen,
  Globe,
  Home,
  Layers,
  LogIn,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getDocumentProfile } from '../config/documentProfiles.ts';
import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import type { LicensePermissions, LicenseState } from '../config/planConfig.ts';
import { evaluateEssayDiagnostics } from '../core/diagnostics.ts';
import { exportProjectEssai } from '../core/exportApa.ts';
import { compressInstitutionalLogo } from '../core/imageCompression.ts';
import {
  estimateCoverLogoBytes,
  normalizeInstitutionalCover,
} from '../core/institutionalCover.ts';
import {
  CURIOSITY_REALMS,
  DOCUMENT_TYPE_META,
  getExampleCatalog,
  getStarterTopicBatch,
  getTwelveHourRecommendations,
  PROJECT_TEMPLATES,
  TOTAL_CURIOSITY_TOPICS,
  type CuriosityRecommendation,
  type ProjectTemplate,
} from '../core/sampleProject.ts';
import { exportFullBackupJson } from '../core/storage.ts';
import type {
  AdvisorGuidelines,
  AppSettings,
  AuroraTheme,
  DocumentKind,
  EssayModality,
  EssayProject,
  HubSection,
  InstitutionalCoverProfile,
  RubricSourceFile,
  StageId,
  UserProfile,
  WorkflowMode,
} from '../core/types.ts';
import { analyzeAdvisorGuidelines } from '../services/ai/academicAi.ts';
import {
  AI_PROVIDER_PRESETS,
  getLocalByokConfig,
  hasAiPrivacyConsent,
  isLocalEndpoint,
  resetAiClientConfig,
  resetAiPrivacyConsent,
  resolveAiRoute,
  saveAiClientConfig,
} from '../services/ai/aiClient.ts';
import { DocumentTypeSelector } from './DocumentTypeSelector.tsx';
import { DocumentUploadReviewView } from './DocumentUploadReviewView.tsx';
import { GuideSectionView } from './GuideSectionView.tsx';
import { InstitutionalPages } from './InstitutionalPages.tsx';
import { PublicLibraryView } from './PublicLibraryView.tsx';
import { RubricDropzone } from './RubricDropzone.tsx';
import { SiteFooter } from './SiteFooter.tsx';
import { STAGE_HEADERS } from './stages/stageMeta.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';
import { EmptyState, ErrorState, SkeletonList } from './ui/StateViews.tsx';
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
  license: LicenseState;
  permissions: LicensePermissions;
  userAccount?: { name: string; email: string } | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
  onOpenProject: (projectId: string) => void;
  onOpenProjectAtStage: (projectId: string, stage: StageId) => void;
  onOpenCommandPalette: () => void;
  onCreateProject: (opts: {
    title?: string;
    modality: EssayModality;
    documentType?: DocumentKind;
    workflowMode?: WorkflowMode;
    topic: string;
    question: string;
    initialStage?: StageId;
    rubricFile?: RubricSourceFile;
    advisorGuidelines?: AdvisorGuidelines;
  }) => void;
  openNewModalSignal?: number;
  onImportDocumentProject: (project: EssayProject) => Promise<EssayProject | null>;
  onUpdateProjectById: (
    projectId: string,
    updater: (prev: EssayProject) => EssayProject
  ) => void;
  onCloneExample: (example: EssayProject) => void;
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
  { id: 'subir', label: 'Subir documento', icon: FileUp },
  { id: 'explorar', label: 'Explorar', icon: Globe },
  { id: 'curiosidad', label: 'Ideas para tu ensayo', icon: Compass },
  { id: 'ejemplos', label: 'Ejemplos y plantillas', icon: Layers },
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
  license,
  permissions,
  userAccount,
  onOpenAuth,
  onSignOut,
  onOpenProject,
  onOpenProjectAtStage,
  onOpenCommandPalette,
  onCreateProject,
  openNewModalSignal,
  onImportDocumentProject,
  onUpdateProjectById,
  onCloneExample,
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
  const [selectedDocKind, setSelectedDocKind] = useState<DocumentKind>('ensayo');
  const [selectedWorkflowMode, setSelectedWorkflowMode] = useState<WorkflowMode>('guided');
  const [newTitle, setNewTitle] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoFileRef = useRef<HTMLInputElement | null>(null);
  const lastNewModalSignalRef = useRef<number>(openNewModalSignal ?? 0);
  const [newRubricFile, setNewRubricFile] = useState<RubricSourceFile | null>(null);
  const [newRubricGuidelines, setNewRubricGuidelines] = useState<AdvisorGuidelines | null>(null);
  const [analyzingNewRubric, setAnalyzingNewRubric] = useState(false);
  const [newRubricNotice, setNewRubricNotice] = useState<string | null>(null);
  const [selectedRealmId, setSelectedRealmId] = useState<string>('all');
  const [recRefreshOffset, setRecRefreshOffset] = useState(0);
  const [bankRefreshOffset, setBankRefreshOffset] = useState(0);
  const [bankQuery, setBankQuery] = useState('');
  const [bankModality, setBankModality] = useState<'all' | EssayModality>('all');
  const [bankVisibleCount, setBankVisibleCount] = useState(18);
  const [modalSuggestionOffset, setModalSuggestionOffset] = useState(0);
  const [modalSuggestedRec, setModalSuggestedRec] = useState<CuriosityRecommendation | null>(null);
  const [inspectExample, setInspectExample] = useState<EssayProject | null>(null);
  const [showAiConfig, setShowAiConfig] = useState(false);
  const [aiByokForm, setAiByokForm] = useState(() => getLocalByokConfig());
  const [aiRouteState, setAiRouteState] = useState(() => resolveAiRoute());
  const [aiConsentVersion, setAiConsentVersion] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem('essais.sidebarCollapsed.v1') === '1';
  });
  const [signOutStep, setSignOutStep] = useState<0 | 1 | 2>(0);
  const [stagePopupId, setStagePopupId] = useState<StageId | null>(null);
  const [stagePopupStep, setStagePopupStep] = useState<'info' | 'pick'>('info');

  const examples = useMemo(() => getExampleCatalog(), []);

  const isInstitutionalSection =
    section === 'nosotros' ||
    section === 'terminos' ||
    section === 'privacidad' ||
    section === 'soporte' ||
    section === 'contacto';

  const toggleDarkMode = () => {
    const target: AuroraTheme =
      settings.theme === 'nocturno' ? settings.lastLightTheme ?? 'cielo' : 'nocturno';
    onUpdateSettings({ ...settings, theme: target });
  };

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

  const bankSpotlights = useMemo(
    () => getStarterTopicBatch(4, bankRefreshOffset, selectedRealmId),
    [bankRefreshOffset, selectedRealmId]
  );

  const filteredBankItems = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    const realms =
      selectedRealmId === 'all'
        ? CURIOSITY_REALMS
        : CURIOSITY_REALMS.filter((r) => r.id === selectedRealmId);
    const all: CuriosityRecommendation[] = realms.flatMap((realm) =>
      realm.articles.map((article) => ({
        realmId: realm.id,
        realmName: realm.name,
        iconKey: realm.iconKey,
        article,
      }))
    );
    return all.filter((item) => {
      if (bankModality !== 'all' && item.article.modality !== bankModality) return false;
      if (!q) return true;
      return (
        item.article.title.toLowerCase().includes(q) ||
        item.article.wonderFact.toLowerCase().includes(q) ||
        item.article.starterTopic.toLowerCase().includes(q) ||
        item.article.starterQuestion.toLowerCase().includes(q) ||
        item.realmName.toLowerCase().includes(q)
      );
    });
  }, [selectedRealmId, bankQuery, bankModality]);

  const [clockMs, setClockMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setClockMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const recommendations = useMemo(
    () => getTwelveHourRecommendations(clockMs, 4, recRefreshOffset),
    [clockMs, recRefreshOffset]
  );

  const nextRefreshText = useMemo(() => {
    const totalMin = Math.max(1, Math.ceil(recommendations.msUntilNextRefresh / 60_000));
    const hrs = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    if (hrs <= 0) return `${mins} min`;
    return mins > 0 ? `${hrs} h ${mins} min` : `${hrs} h`;
  }, [recommendations.msUntilNextRefresh]);

  const atEssayLimit = projects.length >= maxEssays;

  const selectedDocSpec = getDocumentTypeSpec(selectedDocKind);

  const resetNewModalState = () => {
    setSelectedDocKind('ensayo');
    setSelectedWorkflowMode('guided');
    setSelectedTpl(PROJECT_TEMPLATES[0]);
    setNewTitle('');
    setModalSuggestedRec(null);
    setNewRubricFile(null);
    setNewRubricGuidelines(null);
    setNewRubricNotice(null);
    setAnalyzingNewRubric(false);
  };

  useEffect(() => {
    if (openNewModalSignal && openNewModalSignal !== lastNewModalSignalRef.current) {
      lastNewModalSignalRef.current = openNewModalSignal;
      if (permissions.canCreate && !atEssayLimit) {
        setShowNewModal(true);
      }
    }
  }, [openNewModalSignal, permissions.canCreate, atEssayLimit]);

  const institutionalCover = useMemo(
    () => normalizeInstitutionalCover(profile.institutionalCover, profile),
    [profile]
  );

  const [coverDraft, setCoverDraft] = useState<InstitutionalCoverProfile>(institutionalCover);
  const [coverDirty, setCoverDirty] = useState(false);
  const [coverSavedAt, setCoverSavedAt] = useState<string | null>(null);

  useEffect(() => {
    setCoverDraft(institutionalCover);
    setCoverDirty(false);
  }, [institutionalCover]);

  const updateInstitutionalCoverField = (patch: Partial<InstitutionalCoverProfile>) => {
    setCoverDraft((prev) => ({ ...prev, ...patch }));
    setCoverDirty(true);
    setCoverSavedAt(null);
  };

  const handleSaveProfileLocal = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleanCover = normalizeInstitutionalCover(coverDraft, profile);
    onUpdateProfile({
      ...profile,
      name: cleanCover.studentName,
      institution: cleanCover.institution,
      course: cleanCover.subject,
      instructor: cleanCover.advisorName,
      institutionalCover: cleanCover,
    });
    setCoverDraft(cleanCover);
    setCoverDirty(false);
    setCoverSavedAt(
      new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
    );
    onNotify('Datos de tu perfil guardados localmente en este dispositivo.');
  };

  const handleUploadInstitutionalLogo = async (file: File) => {
    setUploadingLogo(true);
    try {
      const compressed = await compressInstitutionalLogo(file, {
        maxDimension: 300,
        maxBytes: 145_000,
      });
      const nextCover: InstitutionalCoverProfile = {
        ...coverDraft,
        logoDataUrl: compressed.dataUrl,
        logoWidth: compressed.width,
        logoHeight: compressed.height,
      };
      setCoverDraft(nextCover);
      onUpdateProfile({
        ...profile,
        name: nextCover.studentName,
        institution: nextCover.institution,
        course: nextCover.subject,
        instructor: nextCover.advisorName,
        institutionalCover: nextCover,
      });
      setCoverDirty(false);
      setCoverSavedAt(
        new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
      );
      onNotify(
        `Escudo institucional cargado (${compressed.width}×${compressed.height} px · ${Math.max(
          1,
          Math.round(compressed.bytes / 1024)
        )} KB).`
      );
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'No pudimos procesar el escudo. Usa PNG, JPG o WebP.',
        { tone: 'error' }
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleOpenNewModal = () => {
    if (atEssayLimit) {
      if (!userAccount && onOpenAuth) {
        onOpenAuth();
      } else {
        onNotify(
          `Alcanzaste el máximo de ${maxEssays} trabajos. Descarga un archivo .essai o elimina uno para crear otro.`,
          { tone: 'error' }
        );
      }
      return;
    }
    setShowNewModal(true);
  };

  const handleNewModalRubricParsed = async (parsed: RubricSourceFile) => {
    setNewRubricFile(parsed);
    setNewRubricNotice(null);
    setAnalyzingNewRubric(true);
    try {
      const res = await analyzeAdvisorGuidelines(parsed.extractedText, {
        documentTypeLabel: selectedDocSpec.label,
      });
      setNewRubricGuidelines(res.guidelines);
      if (res.notice) setNewRubricNotice(res.notice);
      onNotify(`Rúbrica procesada: «${parsed.sourceFileName}».`);
    } catch (err) {
      setNewRubricNotice(
        err instanceof Error
          ? err.message
          : 'Se extrajo el archivo, pero se aplicará al abrir el proyecto.'
      );
    } finally {
      setAnalyzingNewRubric(false);
    }
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = newTitle.trim();
    const usePickedTopic =
      modalSuggestedRec && trimmedTitle === modalSuggestedRec.article.starterTopic;
    onCreateProject({
      title: trimmedTitle,
      modality: usePickedTopic ? modalSuggestedRec.article.modality : selectedTpl.modality,
      documentType: selectedDocKind,
      workflowMode: selectedWorkflowMode,
      topic: usePickedTopic
        ? modalSuggestedRec.article.starterTopic
        : selectedDocKind === 'ensayo'
          ? selectedTpl.suggestedTopic
          : '',
      question: usePickedTopic
        ? modalSuggestedRec.article.starterQuestion
        : selectedDocKind === 'ensayo'
          ? selectedTpl.suggestedQuestion
          : '',
      rubricFile: newRubricFile ?? undefined,
      advisorGuidelines: newRubricGuidelines ?? undefined,
    });
    resetNewModalState();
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
              onClick={toggleDarkMode}
              aria-label={
                settings.theme === 'nocturno'
                  ? 'Cambiar a modo claro'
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
                    {item.id === 'ejemplos' && (
                      <span className="sidebar-count">{examples.length}</span>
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
              onClick={toggleDarkMode}
              aria-label={
                settings.theme === 'nocturno'
                  ? 'Cambiar a modo claro'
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
                      disabled={!permissions.canCreate}
                    >
                      <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> Nuevo trabajo
                    </button>
                    <button
                      type="button"
                      className="action-outline"
                      onClick={() => onChangeSection('subir')}
                      disabled={!permissions.canCreate}
                    >
                      <FileUp size={15} strokeWidth={1.6} aria-hidden="true" /> Subir documento
                    </button>
                    <button
                      type="button"
                      className="action-outline"
                      onClick={() => onChangeSection('explorar')}
                    >
                      <Globe size={15} strokeWidth={1.6} aria-hidden="true" /> Explorar biblioteca
                    </button>
                    <button
                      type="button"
                      className="action-quiet"
                      onClick={() => importFileRef.current?.click()}
                      disabled={!permissions.canCreate}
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
                          No hay documentos activos. Pulsa cualquiera de las 7 etapas, crea tu primer proyecto o clona un ejemplo de referencia sin mezclar contenido ajeno en tu escritorio.
                        </p>
                      </div>
                      <div className="row-end wrap-row">
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => onChangeSection('ejemplos')}
                        >
                          <Layers size={14} strokeWidth={1.6} aria-hidden="true" /> Ejemplos y plantillas
                        </button>
                        <button
                          type="button"
                          className="btn-primary sm"
                          onClick={handleOpenNewModal}
                          disabled={!permissions.canCreate}
                        >
                          <Plus size={15} strokeWidth={1.8} aria-hidden="true" /> Crear primer trabajo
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
                        <div className="row-actions-compact wrap-row">
                          <span className="role-tag tag-opinion">
                            {DOCUMENT_TYPE_META[latestProject.meta.documentType ?? 'ensayo'].label}
                          </span>
                          <span className="role-tag">
                            {latestProject.meta.modality === 'expositivo'
                              ? 'Expositivo'
                              : latestProject.meta.modality === 'critico'
                                ? 'Crítico'
                                : 'Argumentativo'}
                          </span>
                          {latestProject.workflowMode === 'fast' && (
                            <span className="role-tag tag-curiosity">Modo Rápido</span>
                          )}
                          {latestProject.visibility === 'public' && (
                            <span className="role-tag tag-example">Público</span>
                          )}
                        </div>
                        <time className="muted-xs mono-num" dateTime={latestProject.updatedAt}>
                          Actualizado{' '}
                          {new Date(latestProject.updatedAt).toLocaleDateString('es-MX', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </time>
                      </div>

                      <h3 className="active-desk-title">
                        {latestProject.meta.title.trim() ||
                          getDocumentProfile(latestProject.meta.documentType).untitledLabel}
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
                              latestProject.workflowMode === 'fast'
                                ? 6
                                : latestDiag.readinessPercent >= 80
                                  ? 6
                                  : 1
                            )
                          }
                        >
                          Continuar en estudio
                        </button>

                        <div className="row-end">
                          <button
                            type="button"
                            className="icon-action sm"
                            disabled={!permissions.canCreate}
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
                            disabled={!permissions.canEdit}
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
                          <div className="row-between wrap-row">
                            <div className="row-actions-compact wrap-row">
                              <span className="role-tag tag-opinion">
                                {DOCUMENT_TYPE_META[proj.meta.documentType ?? 'ensayo'].label}
                              </span>
                              {proj.visibility === 'public' && (
                                <span className="role-tag tag-example">Público</span>
                              )}
                            </div>
                            <time className="muted-xs mono-num" dateTime={proj.updatedAt}>
                              {dateLabel}
                            </time>
                          </div>
                          <h3 className="project-title">
                            {proj.meta.title.trim() ||
                              getDocumentProfile(proj.meta.documentType).untitledLabel}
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
                                disabled={!permissions.canCreate}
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
                                disabled={!permissions.canEdit}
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
                  <div className="row-actions-compact wrap-row">
                    <span className="muted-xs mono-num">
                      Nuevas ideas cada 12 h · próximo relevo en {nextRefreshText}
                    </span>
                    <button
                      type="button"
                      className="action-outline sm"
                      onClick={() => setRecRefreshOffset((n) => n + 1)}
                    >
                      <RefreshCw size={13} strokeWidth={1.6} aria-hidden="true" /> Actualizar recomendaciones
                    </button>
                  </div>
                </div>

                <div className="recommendations-grid">
                  {recommendations.items.map((rec) => (
                    <button
                      key={`${rec.realmId}-${rec.article.title}`}
                      type="button"
                      className="realm-card realm-spotlight"
                      disabled={!permissions.canCreate}
                      onClick={() =>
                        onCreateProject({
                          title: '',
                          modality: rec.article.modality,
                          documentType: 'ensayo',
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
                      ({TOTAL_CURIOSITY_TOPICS} temas)
                    </span>
                  </h2>
                  <button
                    type="button"
                    className="action-quiet"
                    onClick={() => {
                      setSelectedRealmId('all');
                      setBankVisibleCount(18);
                      onChangeSection('curiosidad');
                    }}
                  >
                    Ver todos los temas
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
              <div className="hub-section-head">
                <div className="stack-xs">
                  <h1 className="display-sub">
                    Banco de ideas para tu ensayo{' '}
                    <span className="mono-num muted-count">({TOTAL_CURIOSITY_TOPICS} temas)</span>
                  </h1>
                  <p className="muted-sm">
                    Explora {TOTAL_CURIOSITY_TOPICS} temas reales en 8 salas temáticas, busca por palabra clave o actualiza sugerencias al instante.
                  </p>
                </div>
                <button
                  type="button"
                  className="action-outline sm tone-accent"
                  onClick={() => setBankRefreshOffset((n) => n + 1)}
                >
                  <RefreshCw size={14} strokeWidth={1.6} aria-hidden="true" /> Actualizar recomendaciones
                </button>
              </div>

              <div className="recommendations-grid" aria-label="Sugerencias instantáneas del banco">
                {bankSpotlights.map((rec) => (
                  <button
                    key={`spot-${rec.realmId}-${rec.article.title}`}
                    type="button"
                    className="realm-card realm-spotlight"
                    disabled={!permissions.canCreate}
                    onClick={() =>
                      onCreateProject({
                        title: '',
                        modality: rec.article.modality,
                        documentType: 'ensayo',
                        topic: rec.article.starterTopic,
                        question: rec.article.starterQuestion,
                      })
                    }
                  >
                    <div className="stack-xs">
                      <div className="realm-icon-row">
                        <StudioIcon name={rec.iconKey} size={17} />
                        <span className="muted-xs">{rec.realmName}</span>
                      </div>
                      <span className="realm-title">{rec.article.title}</span>
                      <span className="realm-tagline">{rec.article.starterQuestion}</span>
                    </div>
                    <span className="realm-cta">Ensayar este tema</span>
                  </button>
                ))}
              </div>

              <div className="chip-row" role="tablist" aria-label="Temáticas de ideas para tu ensayo">
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedRealmId === 'all'}
                  className={`chip-option ${selectedRealmId === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedRealmId('all');
                    setBankVisibleCount(18);
                  }}
                >
                  <Compass size={15} strokeWidth={1.5} />
                  <span>Todas ({TOTAL_CURIOSITY_TOPICS})</span>
                </button>
                {CURIOSITY_REALMS.map((realm) => (
                  <button
                    key={realm.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedRealmId === realm.id}
                    className={`chip-option ${selectedRealmId === realm.id ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedRealmId(realm.id);
                      setBankVisibleCount(18);
                    }}
                  >
                    <StudioIcon name={realm.iconKey} size={15} />
                    <span>
                      {realm.name} ({realm.articles.length})
                    </span>
                  </button>
                ))}
              </div>

              <div className="idea-bank-controls">
                <div className="search-bar idea-bank-search">
                  <Search size={15} strokeWidth={1.5} className="search-ico" aria-hidden="true" />
                  <input
                    type="search"
                    className="search-field"
                    aria-label="Buscar tema en el banco de ideas"
                    placeholder={`Buscar entre ${TOTAL_CURIOSITY_TOPICS} temas (ej. agua, IA, cine, sueño, ética)…`}
                    value={bankQuery}
                    onChange={(e) => {
                      setBankQuery(e.target.value);
                      setBankVisibleCount(18);
                    }}
                  />
                </div>
                <select
                  className="app-input idea-bank-modality"
                  aria-label="Filtrar por modalidad"
                  value={bankModality}
                  onChange={(e) => {
                    setBankModality(e.target.value as 'all' | EssayModality);
                    setBankVisibleCount(18);
                  }}
                >
                  <option value="all">Todas las modalidades</option>
                  <option value="argumentativo">Argumentativo</option>
                  <option value="expositivo">Expositivo</option>
                  <option value="critico">Crítico</option>
                </select>
                <span className="muted-xs mono-num">
                  Mostrando {Math.min(bankVisibleCount, filteredBankItems.length)} de{' '}
                  {filteredBankItems.length} temas
                </span>
              </div>
            </div>

            {filteredBankItems.length === 0 ? (
              <EmptyState
                icon={<Compass size={22} strokeWidth={1.5} />}
                title="No encontramos temas con ese filtro"
                description="Prueba otra palabra clave o limpia los filtros para ver los 240 temas."
                actionLabel="Limpiar filtros"
                onAction={() => {
                  setBankQuery('');
                  setBankModality('all');
                  setSelectedRealmId('all');
                  setBankVisibleCount(18);
                }}
              />
            ) : (
              <>
                <div className="two-col-spacious">
                  {filteredBankItems.slice(0, bankVisibleCount).map((item) => (
                    <article key={`${item.realmId}-${item.article.title}`} className="editorial-article">
                      <div className="row-between wrap-row">
                        <span className="role-tag tag-example">{item.realmName}</span>
                        <span className="muted-xs">{item.article.modality}</span>
                      </div>
                      <h2 className="section-heading">{item.article.title}</h2>
                      <p className="article-body">{item.article.wonderFact}</p>
                      <div className="editorial-note">
                        <Compass size={15} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
                        <span>
                          <strong>Pregunta detonadora:</strong> {item.article.starterQuestion}
                        </span>
                      </div>
                      <div>
                        <button
                          type="button"
                          className="action-outline tone-accent"
                          disabled={!permissions.canCreate}
                          onClick={() =>
                            onCreateProject({
                              title: '',
                              modality: item.article.modality,
                              documentType: 'ensayo',
                              topic: item.article.starterTopic,
                              question: item.article.starterQuestion,
                            })
                          }
                        >
                          Investigar este tema
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                {filteredBankItems.length > bankVisibleCount && (
                  <div className="row-start">
                    <button
                      type="button"
                      className="action-outline"
                      onClick={() => setBankVisibleCount((c) => c + 18)}
                    >
                      <Plus size={14} strokeWidth={1.6} aria-hidden="true" /> Mostrar más temas (
                      {filteredBankItems.length - bankVisibleCount} restantes)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {section === 'subir' && (
          <div className="hub-body">
            <DocumentUploadReviewView
              profile={profile}
              license={license}
              permissions={permissions}
              onImportDocumentProject={onImportDocumentProject}
              onUpdateProjectById={onUpdateProjectById}
              onOpenProjectAtStage={onOpenProjectAtStage}
              onNotify={onNotify}
            />
          </div>
        )}

        {section === 'explorar' && (
          <div className="hub-body">
            <PublicLibraryView onNotify={onNotify} />
          </div>
        )}

        {section === 'ejemplos' && (
          <div className="hub-body">
            <div className="section-intro">
              <h1 className="display-sub">Ejemplos y plantillas de uso</h1>
              <p className="muted-sm">
                Consulta documentos académicos resueltos para ver cómo funcionan las 7 etapas y las normas APA 7. No aparecen en tu mesa hasta que decidas clonarlos como base editable.
              </p>
            </div>

            <div className="two-col-spacious">
              {examples.map((item) => {
                const ex = item.project;
                const diag = evaluateEssayDiagnostics(ex);
                return (
                  <article key={item.id} className="editorial-article">
                    <div className="row-between wrap-row">
                      <span className="role-tag tag-example">{item.badge}</span>
                      <span className="muted-xs mono-num">
                        {diag.totalWords} pal. · {ex.sources.length} fuente(s)
                      </span>
                    </div>
                    <h2 className="section-heading">{ex.meta.title}</h2>
                    <p className="article-body">{item.summary}</p>
                    <p className="muted-xs">
                      <strong>Postura guía:</strong>{' '}
                      {ex.etapa3.personalPosture || ex.etapa3.refinedProblem || ex.etapa1.initialProblem}
                    </p>
                    <div className="row-start wrap-row">
                      <button
                        type="button"
                        className="action-outline sm"
                        onClick={() => setInspectExample(ex)}
                      >
                        <Eye size={14} strokeWidth={1.6} aria-hidden="true" /> Ver ejemplo
                      </button>
                      <button
                        type="button"
                        className="btn-primary sm"
                        disabled={!permissions.canCreate}
                        onClick={() => onCloneExample(ex)}
                      >
                        <Copy size={14} strokeWidth={1.6} aria-hidden="true" /> Clonar como base
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {section === 'guia' && <GuideSectionView />}

        {isInstitutionalSection && (
          <div className="hub-body">
            <InstitutionalPages
              section={section}
              onBack={() => onChangeSection('inicio')}
              onNavigate={onChangeSection}
            />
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
              <form
                className="surface-sheet stack-md"
                aria-label="Datos institucionales de portada"
                onSubmit={handleSaveProfileLocal}
              >
                <div className="stack-xs">
                  <h2 className="section-heading">Datos institucionales de portada</h2>
                  <p className="muted-sm">
                    Se inyectan automáticamente en tus portadas APA 7 y al usar el botón «Portada» en la Etapa VI. Puedes sobrescribir asignatura o docente puntualmente en cada documento.
                  </p>
                </div>

                <div className="institutional-logo-row">
                  <div className="institutional-logo-frame">
                    {coverDraft.logoDataUrl ? (
                      <img
                        src={coverDraft.logoDataUrl}
                        alt="Escudo institucional configurado"
                        className="institutional-logo-thumb"
                      />
                    ) : (
                      <span className="muted-xs">Sin escudo</span>
                    )}
                  </div>
                  <div className="stack-xs" style={{ flex: 1, minWidth: 0 }}>
                    <span className="field-label">Escudo o logotipo institucional (opcional)</span>
                    <span className="muted-xs">
                      PNG, JPG o WebP · compresión automática en cliente a máx. 300 px y &lt; 150 KB.
                      {coverDraft.logoDataUrl &&
                        ` Activo (${Math.max(
                          1,
                          Math.round(estimateCoverLogoBytes(coverDraft.logoDataUrl) / 1024)
                        )} KB).`}
                    </span>
                    <div className="row-actions-compact">
                      <button
                        type="button"
                        className="action-outline sm tone-accent"
                        disabled={uploadingLogo}
                        onClick={() => logoFileRef.current?.click()}
                      >
                        <Upload size={13} strokeWidth={1.6} aria-hidden="true" />{' '}
                        {uploadingLogo
                          ? 'Optimizando…'
                          : coverDraft.logoDataUrl
                            ? 'Cambiar escudo'
                            : 'Subir escudo'}
                      </button>
                      {coverDraft.logoDataUrl && (
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => {
                            const nextCover: InstitutionalCoverProfile = {
                              ...coverDraft,
                              logoDataUrl: undefined,
                              logoWidth: undefined,
                              logoHeight: undefined,
                            };
                            setCoverDraft(nextCover);
                            onUpdateProfile({
                              ...profile,
                              institutionalCover: nextCover,
                            });
                            onNotify('Escudo institucional retirado.');
                          }}
                        >
                          Quitar escudo
                        </button>
                      )}
                      <input
                        ref={logoFileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-hidden"
                        aria-label="Subir escudo institucional en PNG, JPG o WebP"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadInstitutionalLogo(f);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  </div>
                </div>

                <label className="clean-field">
                  <span className="field-label">Institución o escuela</span>
                  <input
                    className="app-input"
                    type="text"
                    name="institution"
                    autoComplete="organization"
                    placeholder="Ej. Universidad Nacional Autónoma / Preparatoria Horizonte"
                    value={coverDraft.institution}
                    onChange={(e) =>
                      updateInstitutionalCoverField({ institution: e.target.value })
                    }
                  />
                </label>

                <label className="clean-field">
                  <span className="field-label">Carrera, facultad o especialidad</span>
                  <input
                    className="app-input"
                    type="text"
                    name="facultyOrCareer"
                    placeholder="Ej. Facultad de Filosofía y Letras · Lic. en Pedagogía"
                    value={coverDraft.facultyOrCareer}
                    onChange={(e) =>
                      updateInstitutionalCoverField({ facultyOrCareer: e.target.value })
                    }
                  />
                </label>

                <div className="two-col-tight">
                  <label className="clean-field">
                    <span className="field-label">Nombre completo</span>
                    <input
                      className="app-input"
                      type="text"
                      name="studentName"
                      autoComplete="name"
                      placeholder="Ej. Sofía Ramírez"
                      value={coverDraft.studentName}
                      onChange={(e) =>
                        updateInstitutionalCoverField({ studentName: e.target.value })
                      }
                    />
                  </label>
                  <label className="clean-field">
                    <span className="field-label">Matrícula / ID</span>
                    <input
                      className="app-input"
                      type="text"
                      name="studentId"
                      placeholder="Ej. 2026-04189"
                      value={coverDraft.studentId}
                      onChange={(e) =>
                        updateInstitutionalCoverField({ studentId: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="two-col-tight">
                  <label className="clean-field">
                    <span className="field-label">Grupo / Semestre</span>
                    <input
                      className="app-input"
                      type="text"
                      name="group"
                      placeholder="Ej. 6.º semestre · Grupo B"
                      value={coverDraft.group}
                      onChange={(e) =>
                        updateInstitutionalCoverField({ group: e.target.value })
                      }
                    />
                  </label>
                  <label className="clean-field">
                    <span className="field-label">Asignatura</span>
                    <input
                      className="app-input"
                      type="text"
                      name="subject"
                      placeholder="Ej. Metodología de la Investigación"
                      value={coverDraft.subject}
                      onChange={(e) =>
                        updateInstitutionalCoverField({ subject: e.target.value })
                      }
                    />
                  </label>
                </div>

                <label className="clean-field">
                  <span className="field-label">Docente / Asesor</span>
                  <input
                    className="app-input"
                    type="text"
                    name="advisorName"
                    placeholder="Ej. Dra. Elena Morales / Prof. Marco Vega"
                    value={coverDraft.advisorName}
                    onChange={(e) =>
                      updateInstitutionalCoverField({ advisorName: e.target.value })
                    }
                  />
                </label>

                <div className="row-between wrap-row project-footer">
                  <span className="muted-xs row-actions-compact" role="status">
                    {coverDirty ? (
                      'Tienes cambios sin guardar en este dispositivo.'
                    ) : (
                      <>
                        <Check size={13} strokeWidth={1.8} aria-hidden="true" />
                        {coverSavedAt
                          ? `Guardado localmente (${coverSavedAt})`
                          : 'Guardado localmente en este dispositivo'}
                      </>
                    )}
                  </span>
                  <button type="submit" className="btn-primary sm">
                    <Save size={14} strokeWidth={1.6} aria-hidden="true" /> Guardar perfil localmente
                  </button>
                </div>
              </form>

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
                      disabled={!permissions.canCreate}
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

            <section className="surface-sheet stack-md" aria-label="Proveedor de IA opcional">
              <div className="row-between wrap-row">
                <div className="stack-xs">
                  <div className="row-actions-compact">
                    <Sparkles size={15} strokeWidth={1.6} aria-hidden="true" />
                    <h2 className="section-heading">Proveedor de IA (Opcional)</h2>
                  </div>
                  <p className="muted-sm" role="status" aria-live="polite">
                    {aiRouteState.mode === 'byok'
                      ? 'Estado: Usando proveedor personalizado'
                      : aiRouteState.mode === 'proxy'
                        ? 'Estado: Usando servidor seguro de Essais (sin clave requerida)'
                        : 'Estado: Usando servidor seguro de Essais / respaldo local determinista (sin clave requerida)'}
                  </p>
                </div>
                <button
                  type="button"
                  className="action-outline sm"
                  aria-expanded={showAiConfig}
                  onClick={() => setShowAiConfig((v) => !v)}
                >
                  {showAiConfig ? (
                    <>
                      <ChevronDown size={14} strokeWidth={1.6} aria-hidden="true" /> Ocultar ajustes
                    </>
                  ) : (
                    <>
                      <ChevronRight size={14} strokeWidth={1.6} aria-hidden="true" /> Personalizar proveedor
                    </>
                  )}
                </button>
              </div>

              {showAiConfig && (
                <div className="stack-md">
                  <div className="settings-divider">
                    <div className="stack-xs">
                      <span className="meta-label">Presets rápidos</span>
                      <div className="chip-row">
                        {AI_PROVIDER_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            className={`action-outline sm ${
                              aiByokForm.baseUrl.trim() === preset.baseUrl ? 'tone-accent' : ''
                            }`}
                            onClick={() =>
                              setAiByokForm((c) => ({
                                ...c,
                                baseUrl: preset.baseUrl,
                                model: preset.defaultModel,
                              }))
                            }
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="two-col-tight">
                      <label className="clean-field">
                        <span className="field-label">URL del proveedor</span>
                        <input
                          className="app-input"
                          type="url"
                          placeholder="https://openrouter.ai/api/v1"
                          value={aiByokForm.baseUrl}
                          onChange={(e) =>
                            setAiByokForm((c) => ({ ...c, baseUrl: e.target.value }))
                          }
                        />
                      </label>
                      <label className="clean-field">
                        <span className="field-label">Modelo</span>
                        <input
                          className="app-input"
                          type="text"
                          placeholder="nvidia/nemotron-3-nano-30b-a3b:free"
                          value={aiByokForm.model}
                          onChange={(e) =>
                            setAiByokForm((c) => ({ ...c, model: e.target.value }))
                          }
                        />
                      </label>
                    </div>

                    <label className="clean-field">
                      <span className="field-label">API Key</span>
                      <input
                        className="app-input"
                        type="password"
                        autoComplete="off"
                        placeholder="sk-… (opcional; requerida solo para proveedores externos propios)"
                        value={aiByokForm.apiKey}
                        onChange={(e) =>
                          setAiByokForm((c) => ({ ...c, apiKey: e.target.value }))
                        }
                      />
                    </label>

                    <p className="muted-xs">
                      Tu clave personal se guarda únicamente de forma local en este navegador
                      (<code>localStorage</code>); nunca se sincroniza a Firestore ni se exporta en
                      archivos <code>.essai</code>. Sin proveedor personalizado, Essais utiliza el
                      servidor proxy seguro por defecto o degrada limpiamente al modo local
                      determinista.
                    </p>

                    <div className="row-between wrap-row">
                      {aiConsentVersion >= 0 && hasAiPrivacyConsent() ? (
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => {
                            resetAiPrivacyConsent();
                            setAiConsentVersion((n) => n + 1);
                            onNotify(
                              'Consentimiento de privacidad IA revocado. Se volverá a pedir confirmación antes de cualquier envío externo.'
                            );
                          }}
                        >
                          Revocar consentimiento de privacidad IA
                        </button>
                      ) : (
                        <span className="muted-xs">
                          Se solicitará tu consentimiento antes del primer envío de texto a IA externa.
                        </span>
                      )}

                      <div className="row-actions-compact wrap-row">
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => {
                            resetAiClientConfig();
                            setAiByokForm({ baseUrl: '', apiKey: '', model: '' });
                            setAiRouteState(resolveAiRoute());
                            onNotify('Proveedor restablecido al servidor por defecto de Essais.');
                          }}
                        >
                          Restablecer al servidor por defecto
                        </button>
                        <button
                          type="button"
                          className="btn-primary sm"
                          onClick={() => {
                            const url = aiByokForm.baseUrl.trim();
                            const key = aiByokForm.apiKey.trim();
                            if (url && !key && !isLocalEndpoint(url)) {
                              onNotify(
                                'Ingresa tu API Key para usar un proveedor externo personalizado, o elige un endpoint local (localhost).',
                                { tone: 'error' }
                              );
                              return;
                            }
                            saveAiClientConfig(aiByokForm);
                            setAiRouteState(resolveAiRoute());
                            onNotify('Configuración de proveedor IA guardada localmente en este navegador.');
                          }}
                        >
                          Guardar configuración
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        <SiteFooter onNavigate={onChangeSection} />
      </main>

      <ModalDialog
        open={showNewModal}
        label="Crear nuevo trabajo académico"
        onClose={() => {
          setShowNewModal(false);
          resetNewModalState();
        }}
      >
        <form className="dialog-surface stack-md" onSubmit={handleConfirmCreate}>
          <div className="row-between">
            <div className="stack-xs">
              <h2 className="section-heading">Nuevo trabajo académico</h2>
              <span className="muted-xs">
                Elige el formato de tu entrega y, si tienes rúbrica o guía, súbela para adaptar tu estructura automáticamente.
              </span>
            </div>
            <button
              type="button"
              className="icon-action"
              onClick={() => {
                setShowNewModal(false);
                resetNewModalState();
              }}
              aria-label="Cerrar ventana"
            >
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          <DocumentTypeSelector
            value={selectedDocKind}
            license={license}
            label="Tipo de trabajo"
            onChange={setSelectedDocKind}
          />

          <div className="stack-xs">
            <span className="field-label">Flujo de trabajo</span>
            <div
              className="choice-grid-2"
              role="radiogroup"
              aria-label="Selector de flujo: Modo Guiado o Modo Rápido"
            >
              <button
                type="button"
                role="radio"
                aria-checked={selectedWorkflowMode === 'guided'}
                className={`choice-option ${selectedWorkflowMode === 'guided' ? 'selected' : ''}`}
                onClick={() => setSelectedWorkflowMode('guided')}
              >
                <div>
                  <span className="choice-option-title">Modo Guiado (7 etapas)</span>
                  <span className="choice-option-desc">
                    Flujo progresivo completo de I a VII: tema, fuentes, postura, mapa, plan, editor y APA 7.
                  </span>
                </div>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={selectedWorkflowMode === 'fast'}
                className={`choice-option ${selectedWorkflowMode === 'fast' ? 'selected' : ''}`}
                onClick={() => setSelectedWorkflowMode('fast')}
              >
                <div>
                  <span className="choice-option-title">Modo Rápido (Directo)</span>
                  <span className="choice-option-desc">
                    Solo 3 vistas esenciales: Fuentes (II), Editor (VI) y Revisión APA 7 (VII). Cambiable sin perder datos.
                  </span>
                </div>
              </button>
            </div>
          </div>

          <div className="stack-xs">
            <div className="row-between wrap-row">
              <span className="field-label">Archivo de rúbrica o guía docente (opcional)</span>
            </div>
            <RubricDropzone
              compact
              value={newRubricFile}
              disabled={analyzingNewRubric}
              helperText={
                selectedDocKind === 'documento_formato'
                  ? 'Sube la rúbrica o guía (.pdf, .docx, .txt, .md) para generar automáticamente las secciones personalizadas.'
                  : 'Opcional: sube .pdf, .docx, .txt o .md (máx. 10 MB) para extraer extensión, secciones y reglas APA 7.'
              }
              onParsed={handleNewModalRubricParsed}
              onClear={() => {
                setNewRubricFile(null);
                setNewRubricGuidelines(null);
                setNewRubricNotice(null);
              }}
            />

            {analyzingNewRubric && (
              <div className="editorial-note" role="status">
                <span>Analizando criterios de la rúbrica…</span>
              </div>
            )}

            {newRubricGuidelines && !analyzingNewRubric && (
              <div className="guidelines-summary-box stack-xs">
                <div className="row-between wrap-row">
                  <strong className="auditor-block-name">Criterios detectados de tu rúbrica</strong>
                  {newRubricGuidelines.wordCountTarget && (
                    <span className="role-tag tag-example mono-num">
                      Meta: {newRubricGuidelines.wordCountTarget} palabras
                    </span>
                  )}
                </div>
                <span className="muted-xs">
                  <strong>Tono:</strong> {newRubricGuidelines.tone} ·{' '}
                  <strong>Citación:</strong> {newRubricGuidelines.citationRules}
                </span>
                {newRubricGuidelines.requiredSections.length > 0 && (
                  <div className="chip-row">
                    {newRubricGuidelines.requiredSections.slice(0, 6).map((sec) => (
                      <span key={sec} className="role-tag tag-source">
                        {sec}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {newRubricNotice && !analyzingNewRubric && (
              <span className="muted-xs">{newRubricNotice}</span>
            )}
          </div>

          {selectedDocKind === 'ensayo' && (
            <div className="stack-xs">
              <span className="field-label">Enfoque argumental</span>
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
            </div>
          )}

          <label className="clean-field">
            <div className="row-between wrap-row">
              <span className="field-label">Título provisional (opcional)</span>
              <button
                type="button"
                className="action-outline sm"
                onClick={() => {
                  const pick = getStarterTopicBatch(1, modalSuggestionOffset)[0];
                  setModalSuggestionOffset((n) => n + 1);
                  if (pick) {
                    setModalSuggestedRec(pick);
                    setNewTitle(pick.article.starterTopic);
                  }
                }}
              >
                <RefreshCw size={12} strokeWidth={1.6} aria-hidden="true" /> Sugerir tema al azar
              </button>
            </div>
            <input
              className="app-input"
              type="text"
              placeholder={
                selectedDocKind === 'tesis'
                  ? 'Ej. Impacto de la lectura profunda en el pensamiento crítico universitario'
                  : selectedDocKind === 'reporte_apa7'
                    ? 'Ej. Reporte de práctica: análisis térmico de sensores en laboratorio'
                    : 'Ej. ¿Por qué necesitamos dormir bien?'
              }
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <span className="field-helper">Podrás cambiarlo o afinarlo en la Etapa V.</span>
          </label>

          <div className="row-end">
            <button
              type="button"
              className="action-outline"
              onClick={() => {
                setShowNewModal(false);
                resetNewModalState();
              }}
            >
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={analyzingNewRubric}>
              {analyzingNewRubric
                ? 'Preparando criterios…'
                : selectedWorkflowMode === 'fast'
                  ? 'Comenzar en Editor (Modo Rápido)'
                  : 'Comenzar en Etapa I'}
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
                      disabled={!permissions.canCreate}
                      onClick={() => {
                        const targetStage = stagePopupId;
                        closeStagePopup();
                        onCreateProject({
                          title: '',
                          modality: 'argumentativo',
                          documentType: 'ensayo',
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
                                {proj.meta.title.trim() ||
                                  getDocumentProfile(proj.meta.documentType).untitledLabel}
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
                      disabled={!permissions.canCreate}
                      onClick={() => {
                        const targetStage = stagePopupId;
                        closeStagePopup();
                        onCreateProject({
                          title: '',
                          modality: 'argumentativo',
                          documentType: 'ensayo',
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

      <ModalDialog
        open={inspectExample !== null}
        size="wide"
        label={inspectExample ? `Ejemplo: ${inspectExample.meta.title}` : 'Ejemplo académico'}
        onClose={() => setInspectExample(null)}
      >
        {inspectExample && (
          <div className="dialog-surface stack-md">
            <div className="row-between wrap-row">
              <div className="stack-xs">
                <span className="role-tag tag-example">
                  {DOCUMENT_TYPE_META[inspectExample.meta.documentType ?? 'ensayo'].label} · Solo lectura
                </span>
                <h2 className="section-heading">{inspectExample.meta.title}</h2>
              </div>
              <button
                type="button"
                className="icon-action sm"
                onClick={() => setInspectExample(null)}
                aria-label="Cerrar ejemplo"
              >
                <X size={16} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>

            <div className="public-doc-reader stack-md">
              <div className="stack-xs">
                <span className="meta-label">Pregunta guía</span>
                <p className="muted-sm">
                  {inspectExample.etapa3.refinedProblem || inspectExample.etapa1.initialProblem}
                </p>
              </div>
              <div className="stack-xs">
                <span className="meta-label">Postura / tesis</span>
                <p className="muted-sm">{inspectExample.etapa3.personalPosture}</p>
              </div>
              {inspectExample.facets.map((facet) => (
                <section key={facet.id} className="stack-xs">
                  <h3 className="field-label">{facet.title}</h3>
                  <p className="article-body">{facet.content}</p>
                </section>
              ))}
            </div>

            <div className="row-end wrap-row">
              <button
                type="button"
                className="action-outline"
                onClick={() => setInspectExample(null)}
              >
                Cerrar
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!permissions.canCreate}
                onClick={() => {
                  const chosen = inspectExample;
                  setInspectExample(null);
                  onCloneExample(chosen);
                }}
              >
                <Copy size={14} strokeWidth={1.6} aria-hidden="true" /> Clonar como base editable
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
