import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowLeft, Check, ChevronDown, Cloud, Crown, Download, Feather, Moon, Search, Sun, X } from 'lucide-react';
import { getDocumentProfile } from './config/documentProfiles.ts';
import { canAccessDocumentType } from './config/documentTypes.ts';
import {
  createDefaultLicenseState,
  type LicensePreset,
  type LicenseState,
  resolveLicensePermissions,
} from './config/planConfig.ts';
import {
  getDefaultStageForWorkflowMode,
  getVisibleStageIds,
  getWorkflowStageNavLabel,
  normalizeWorkflowMode,
  resolveStageForWorkflowMode,
} from './config/workflowMode.ts';
import { formatNarrativeCitation, formatParentheticalCitation } from './core/apa.ts';
import { evaluateEssayDiagnostics } from './core/diagnostics.ts';
import {
  AUTH_MAX_ESSAYS,
  GUEST_MAX_ESSAYS,
  mergeProjectLibraries,
  parseEssaiDocument,
} from './core/essaiFormat.ts';
import {
  exportProjectEssai,
  exportProjectToDocxApa7,
  exportProjectToPdfFromEssai,
} from './core/exportApa.ts';
import { optimizeProjectImagesForStorage } from './core/imageCompression.ts';
import { cloneExampleProject, createBlankProject, DOCUMENT_TYPE_META } from './core/sampleProject.ts';
import {
  deleteProjectFromStore,
  duplicateProject,
  importFullBackupJson,
  loadAllProjects,
  loadAppSettings,
  loadUserProfile,
  loadUserProfileFromStore,
  normalizeUserProfile,
  saveAppSettings,
  saveProjectToStore,
  saveUserProfile,
} from './core/storage.ts';
import type {
  AcademicSource,
  AdvisorGuidelines,
  AppSettings,
  AuroraTheme,
  DocumentKind,
  EssayModality,
  EssayProject,
  HubSection,
  RubricSourceFile,
  StageId,
  StudioCard,
  UserProfile,
  WorkflowMode,
} from './core/types.ts';
import { AiPrivacyConsentDialog } from './components/AiPrivacyConsentDialog.tsx';
import { AuthGate } from './components/AuthGate.tsx';
import { HomeHub } from './components/HomeHub.tsx';
import { PublicReviewView } from './components/PublicReviewView.tsx';
import { SourceReader } from './components/SourceReader.tsx';
import { CommandPalette } from './components/ui/CommandPalette.tsx';
import { UndoToast, type ToastNotice } from './components/ui/UndoToast.tsx';
import { WorkshopCanvas } from './components/WorkshopCanvas.tsx';
import { signOutUser, subscribeToAuth } from './services/firebase.ts';
import {
  deleteEssayFromCloud,
  loadUserCloudData,
  saveEssayToCloud,
  saveProfileToCloud,
} from './services/firestoreSync.ts';
import {
  recordCardCreated,
  recordSourceConsultation,
  recordStageTime,
} from './services/metrics/authorshipTracker.ts';
import { defaultLicenseRepository } from './services/repositories/licenseRepository.ts';

const SEVEN_STAGES: Array<{ id: StageId; roman: string; short: string }> = [
  { id: 1, roman: 'I', short: 'Tema' },
  { id: 2, roman: 'II', short: 'Fuentes' },
  { id: 3, roman: 'III', short: 'Reconsiderar' },
  { id: 4, roman: 'IV', short: 'Organizar' },
  { id: 5, roman: 'V', short: 'Planear' },
  { id: 6, roman: 'VI', short: 'Escribir' },
  { id: 7, roman: 'VII', short: 'Revisar' },
];

const HUB_SECTIONS: HubSection[] = [
  'inicio',
  'subir',
  'explorar',
  'curiosidad',
  'ejemplos',
  'guia',
  'planes',
  'ajustes',
  'nosotros',
  'terminos',
  'privacidad',
  'soporte',
  'contacto',
];

function parseHashRoute(): {
  viewMode: 'hub' | 'studio' | 'review';
  hubSection: HubSection;
  projectId: string | null;
  stage: StageId;
  reviewToken: string | null;
} {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean);
  if (parts[0] === 'revision' && parts[1]) {
    return {
      viewMode: 'review',
      hubSection: 'inicio',
      projectId: null,
      stage: 1,
      reviewToken: decodeURIComponent(parts[1]),
    };
  }
  if (parts[0] === 'estudio' && parts[1]) {
    const stageNum = Number(parts[3] ?? parts[2] ?? 1);
    const stage = (stageNum >= 1 && stageNum <= 7 ? stageNum : 1) as StageId;
    return {
      viewMode: 'studio',
      hubSection: 'inicio',
      projectId: decodeURIComponent(parts[1]),
      stage,
      reviewToken: null,
    };
  }
  const sec = parts[0] === 'hub' ? parts[1] : parts[0];
  const hubSection = HUB_SECTIONS.includes(sec as HubSection) ? (sec as HubSection) : 'inicio';
  return { viewMode: 'hub', hubSection, projectId: null, stage: 1, reviewToken: null };
}

function buildHashRoute(
  viewMode: 'hub' | 'studio' | 'review',
  hubSection: HubSection,
  projectId: string,
  stage: StageId,
  reviewToken?: string | null
): string {
  if (viewMode === 'review' && reviewToken) {
    return `#/revision/${encodeURIComponent(reviewToken)}`;
  }
  if (viewMode === 'studio' && projectId) {
    return `#/estudio/${encodeURIComponent(projectId)}/etapa/${stage}`;
  }
  return `#/hub/${hubSection}`;
}

export const App: React.FC = () => {
  const initialRoute = useMemo(() => parseHashRoute(), []);

  const [projects, setProjects] = useState<EssayProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>(initialRoute.projectId ?? '');
  const [viewMode, setViewMode] = useState<'hub' | 'studio' | 'review'>(initialRoute.viewMode);
  const [reviewToken, setReviewToken] = useState<string | null>(initialRoute.reviewToken);
  const [hubSection, setHubSection] = useState<HubSection>(initialRoute.hubSection);
  const [activeStage, setActiveStage] = useState<StageId>(initialRoute.stage);
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [recentlyInsertedBlockId, setRecentlyInsertedBlockId] = useState<string | null>(null);
  const [readerSource, setReaderSource] = useState<AcademicSource | null>(null);
  const [savedIndicator, setSavedIndicator] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notice, setNotice] = useState<ToastNotice | null>(null);
  const [focusWriteMode, setFocusWriteMode] = useState(false);
  const [openNewModalSignal, setOpenNewModalSignal] = useState(0);
  const [citeTriggerSignal, setCiteTriggerSignal] = useState(0);
  const [bibImportSignal, setBibImportSignal] = useState(0);
  const [voiceAuditSignal, setVoiceAuditSignal] = useState(0);
  const [orphanCheckSignal, setOrphanCheckSignal] = useState(0);

  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [license, setLicense] = useState<LicenseState>(() => createDefaultLicenseState());
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalReason, setAuthModalReason] = useState<string | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'local' | 'syncing' | 'synced' | 'error'>('local');

  const saveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<EssayProject | null>(null);
  const cloudSaveTimerRef = useRef<number | null>(null);
  const pendingCloudSaveRef = useRef<EssayProject | null>(null);
  const profileSyncTimerRef = useRef<number | null>(null);
  const lastCloudSigRef = useRef<Record<string, string>>({});
  const authUserRef = useRef<User | null>(null);

  const maxEssays = authUser ? AUTH_MAX_ESSAYS : GUEST_MAX_ESSAYS;
  const permissions = useMemo(() => resolveLicensePermissions(license), [license]);

  useEffect(() => {
    let active = true;
    loadUserProfileFromStore()
      .then((stored) => {
        if (active) setProfile(stored);
      })
      .catch(() => {
        // Mantiene perfil cargado desde localStorage
      });
    defaultLicenseRepository
      .getLicenseState()
      .then((state) => {
        if (active) setLicense(state);
      })
      .catch(() => {
        // Mantiene estado por defecto si IndexedDB no responde
      });
    return () => {
      active = false;
    };
  }, []);

  const openAuthModal = useCallback((reason?: string) => {
    setAuthModalReason(reason ?? null);
    setAuthModalOpen(true);
  }, []);

  const notify = useCallback(
    (message: string, opts?: { tone?: 'info' | 'error'; undoLabel?: string; onUndo?: () => void }) => {
      setNotice({ id: Date.now(), message, ...opts });
    },
    []
  );

  const syncProjectToCloudNow = useCallback(
    async (uid: string, proj: EssayProject) => {
      const sig = `${proj.updatedAt}:${JSON.stringify(proj).length}`;
      if (lastCloudSigRef.current[proj.id] === sig) return;
      setCloudStatus('syncing');
      try {
        await saveEssayToCloud(uid, proj);
        lastCloudSigRef.current[proj.id] = sig;
        setCloudStatus('synced');
      } catch (err) {
        setCloudStatus('error');
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('800 KB')) {
          notify(msg, { tone: 'error' });
        }
      }
    },
    [notify]
  );

  useEffect(() => {
    return subscribeToAuth((user) => {
      authUserRef.current = user;
      setAuthUser(user);
      if (!user) {
        setCloudStatus('local');
        lastCloudSigRef.current = {};
        return;
      }

      setAuthModalOpen(false);
      setAuthModalReason(null);
      setCloudStatus('syncing');

      void (async () => {
        try {
          const [localList, cloud] = await Promise.all([
            loadAllProjects(),
            loadUserCloudData(user.uid),
          ]);

          if (cloud.profile) {
            setProfile((prev) => {
              const prevCover = prev.institutionalCover;
              const cloudCover = cloud.profile?.institutionalCover;
              const mergedProfile = normalizeUserProfile({
                name: prev.name.trim() || cloud.profile?.name || user.displayName || '',
                institution: prev.institution.trim() || cloud.profile?.institution || '',
                course: prev.course.trim() || cloud.profile?.course || 'Lengua y Comunicación III',
                instructor: prev.instructor.trim() || cloud.profile?.instructor || '',
                institutionalCover: {
                  institution: prevCover?.institution || cloudCover?.institution || prev.institution || cloud.profile?.institution || '',
                  facultyOrCareer: prevCover?.facultyOrCareer || cloudCover?.facultyOrCareer || '',
                  studentName: prevCover?.studentName || cloudCover?.studentName || prev.name || cloud.profile?.name || user.displayName || '',
                  studentId: prevCover?.studentId || cloudCover?.studentId || '',
                  group: prevCover?.group || cloudCover?.group || '',
                  advisorName: prevCover?.advisorName || cloudCover?.advisorName || prev.instructor || cloud.profile?.instructor || '',
                  subject: prevCover?.subject || cloudCover?.subject || prev.course || cloud.profile?.course || '',
                  logoDataUrl: prevCover?.logoDataUrl || cloudCover?.logoDataUrl,
                  logoWidth: prevCover?.logoWidth || cloudCover?.logoWidth,
                  logoHeight: prevCover?.logoHeight || cloudCover?.logoHeight,
                },
              });
              saveUserProfile(mergedProfile);
              return mergedProfile;
            });
          } else if (user.displayName) {
            setProfile((prev) => {
              if (prev.name.trim()) return prev;
              const next = { ...prev, name: user.displayName ?? '' };
              saveUserProfile(next);
              void saveProfileToCloud(user.uid, next).catch(() => {});
              return next;
            });
          }

          const merged = mergeProjectLibraries(cloud.projects, localList, AUTH_MAX_ESSAYS);
          const remoteMap = new Map(cloud.projects.map((p) => [p.id, p]));

          for (const proj of merged) {
            await saveProjectToStore(proj);
            const remote = remoteMap.get(proj.id);
            const remoteTs = remote ? new Date(remote.updatedAt).getTime() || 0 : -1;
            const projTs = new Date(proj.updatedAt).getTime() || 0;
            if (!remote || projTs > remoteTs) {
              await saveEssayToCloud(user.uid, proj);
            }
            lastCloudSigRef.current[proj.id] = `${proj.updatedAt}:${JSON.stringify(proj).length}`;
          }

          setProjects(merged);
          if (merged[0]) {
            setActiveId((prev) => (merged.some((p) => p.id === prev) ? prev : merged[0].id));
          }
          setCloudStatus('synced');
        } catch {
          setCloudStatus('error');
          notify(
            'Sesión iniciada, pero aún no se pudo conectar con Cloud Firestore. Tus cambios siguen seguros en este navegador.',
            { tone: 'error' }
          );
        }
      })();
    });
  }, [notify]);

  const updateSettings = useCallback((next: AppSettings) => {
    const normalized: AppSettings = {
      ...next,
      lastLightTheme: next.theme === 'nocturno' ? next.lastLightTheme ?? 'cielo' : next.theme,
    };
    setSettings(normalized);
    saveAppSettings(normalized);
  }, []);

  const handleSelectLicensePreset = useCallback(
    async (preset: LicensePreset) => {
      const updated = await defaultLicenseRepository.applyPreset(preset);
      setLicense(updated);
      const nextPerms = resolveLicensePermissions(updated);
      notify(`Estado de licencia activo: ${nextPerms.badgeLabel}.`);
    },
    [notify]
  );

  // Sync data-mode with theme for dark-mode parity and external OS/audit toggles
  useEffect(() => {
    document.documentElement.dataset.mode = settings.theme === 'nocturno' ? 'dark' : 'light';
  }, [settings.theme]);

  useEffect(() => {
    const obs = new MutationObserver(() => {
      const mode = document.documentElement.dataset.mode;
      if (mode === 'dark' && settings.theme !== 'nocturno') {
        setSettings((prev) => ({
          ...prev,
          lastLightTheme: prev.theme === 'nocturno' ? prev.lastLightTheme ?? 'cielo' : prev.theme,
          theme: 'nocturno',
        }));
      } else if (mode === 'light' && settings.theme === 'nocturno') {
        setSettings((prev) => ({
          ...prev,
          theme: prev.lastLightTheme ?? 'cielo',
        }));
      }
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    return () => obs.disconnect();
  }, [settings.theme]);

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    if (pending) {
      pendingSaveRef.current = null;
      void saveProjectToStore(pending).then(() => setSavedIndicator(true));
    }

    if (cloudSaveTimerRef.current !== null) {
      window.clearTimeout(cloudSaveTimerRef.current);
      cloudSaveTimerRef.current = null;
    }
    const pendingCloud = pendingCloudSaveRef.current;
    const uid = authUserRef.current?.uid;
    if (pendingCloud && uid) {
      pendingCloudSaveRef.current = null;
      void syncProjectToCloudNow(uid, pendingCloud);
    }
  }, [syncProjectToCloudNow]);

  const fetchProjects = useCallback(async () => {
    setLoadingProjects(true);
    setLoadError(null);
    try {
      const list = await loadAllProjects();
      setProjects(list);
      if (list[0]) {
        setActiveId((prev) => {
          const match = prev && list.some((p) => p.id === prev);
          return match ? prev : list[0].id;
        });
        setFocusedBlockId((prev) => prev ?? (list[0].facets[0]?.id ?? null));
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error al abrir tu biblioteca local.');
    } finally {
      setLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const targetHash = buildHashRoute(viewMode, hubSection, activeId, activeStage, reviewToken);
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
  }, [viewMode, hubSection, activeId, activeStage, reviewToken]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseHashRoute();
      setViewMode(parsed.viewMode);
      setReviewToken(parsed.reviewToken);
      setHubSection(parsed.hubSection);
      setActiveStage(parsed.stage);
      if (parsed.projectId) setActiveId(parsed.projectId);
      setMobileMenuOpen(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onBeforeUnload = () => flushPendingSave();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      flushPendingSave();
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [flushPendingSave]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? projects[0] ?? null,
    [projects, activeId]
  );

  const diagnostics = useMemo(
    () => (activeProject ? evaluateEssayDiagnostics(activeProject) : null),
    [activeProject]
  );

  // Global keyboard shortcuts: Ctrl/Cmd+K (0ms command palette) & Ctrl/Cmd+S (save)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushPendingSave();
        if (activeProject) {
          saveProjectToStore(activeProject).then(() => {
            setSavedIndicator(true);
            const uid = authUserRef.current?.uid;
            if (uid) {
              void syncProjectToCloudNow(uid, activeProject);
              notify('Archivo .essai guardado y sincronizado en tu cuenta.');
            } else {
              notify('Archivo .essai guardado en tu biblioteca local.');
            }
          });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeProject, flushPendingSave, notify]);

  const updateActiveProject = useCallback(
    (updater: (prev: EssayProject) => EssayProject) => {
      if (!permissions.canEdit) {
        notify(
          'Tu licencia está vencida (modo solo lectura). Puedes descargar tus documentos o renovar tu plan.',
          { tone: 'error' }
        );
        return;
      }
      setProjects((list) => {
        const current = list.find((p) => p.id === activeId) ?? list[0];
        if (!current) return list;
        const next: EssayProject = {
          ...updater(current),
          updatedAt: new Date().toISOString(),
        };
        pendingSaveRef.current = next;
        setSavedIndicator(false);
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = window.setTimeout(() => {
          const toSave = pendingSaveRef.current;
          pendingSaveRef.current = null;
          saveTimerRef.current = null;
          if (toSave) {
            void saveProjectToStore(toSave).then(() => setSavedIndicator(true));
          }
        }, 350);

        const uid = authUserRef.current?.uid;
        if (uid) {
          pendingCloudSaveRef.current = next;
          if (cloudSaveTimerRef.current !== null) {
            window.clearTimeout(cloudSaveTimerRef.current);
          }
          // Debounce de 3.5 s en nube para proteger cuota de escrituras del plan Spark
          cloudSaveTimerRef.current = window.setTimeout(() => {
            const toSync = pendingCloudSaveRef.current;
            pendingCloudSaveRef.current = null;
            cloudSaveTimerRef.current = null;
            const currentUid = authUserRef.current?.uid;
            if (toSync && currentUid) {
              void syncProjectToCloudNow(currentUid, toSync);
            }
          }, 3500);
        }

        return list.map((p) => (p.id === next.id ? next : p));
      });
    },
    [activeId, notify, permissions.canEdit, syncProjectToCloudNow]
  );

  // Telemetría ligera de tiempo activo por etapa (I a VII) para el Certificado de Proceso de Autoría
  const stageStartMsRef = useRef<number>(Date.now());
  useEffect(() => {
    if (viewMode !== 'studio' || !activeId || !permissions.canEdit) return;
    stageStartMsRef.current = Date.now();

    const flushStageElapsed = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        stageStartMsRef.current = Date.now();
        return;
      }
      const now = Date.now();
      const elapsedSec = Math.floor((now - stageStartMsRef.current) / 1000);
      if (elapsedSec < 5) return;
      stageStartMsRef.current = now;
      updateActiveProject((prev) => ({
        ...prev,
        authorshipMetrics: recordStageTime(prev.authorshipMetrics, activeStage, elapsedSec),
      }));
    };

    const intervalId = window.setInterval(flushStageElapsed, 30_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const elapsedSec = Math.floor((Date.now() - stageStartMsRef.current) / 1000);
        if (elapsedSec >= 5) {
          updateActiveProject((prev) => ({
            ...prev,
            authorshipMetrics: recordStageTime(prev.authorshipMetrics, activeStage, elapsedSec),
          }));
        }
      }
      stageStartMsRef.current = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      const elapsedSec = Math.floor((Date.now() - stageStartMsRef.current) / 1000);
      if (elapsedSec >= 5) {
        updateActiveProject((prev) => ({
          ...prev,
          authorshipMetrics: recordStageTime(prev.authorshipMetrics, activeStage, elapsedSec),
        }));
      }
    };
  }, [viewMode, activeId, activeStage, permissions.canEdit, updateActiveProject]);

  const highlightInsertedBlock = (blockId: string) => {
    setFocusedBlockId(blockId);
    setRecentlyInsertedBlockId(blockId);
    window.setTimeout(() => {
      document.getElementById(`block-${blockId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 40);
    window.setTimeout(() => {
      setRecentlyInsertedBlockId((curr) => (curr === blockId ? null : curr));
    }, 1800);
  };

  const handleOpenProjectAtStage = useCallback(
    (projectId: string, stage: StageId = 1) => {
      flushPendingSave();
      const found = projects.find((p) => p.id === projectId);
      if (!found) return;
      setActiveId(found.id);
      setFocusedBlockId(found.facets[0]?.id ?? null);
      setActiveStage(resolveStageForWorkflowMode(stage, found.workflowMode));
      setViewMode('studio');
      setMobileMenuOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [flushPendingSave, projects]
  );

  const handleOpenProject = useCallback(
    (projectId: string) => {
      const found = projects.find((p) => p.id === projectId);
      handleOpenProjectAtStage(
        projectId,
        getDefaultStageForWorkflowMode(found?.workflowMode)
      );
    },
    [handleOpenProjectAtStage, projects]
  );

  const checkEssayQuota = useCallback(
    (incomingCount = 1): boolean => {
      if (projects.length + incomingCount <= maxEssays) return true;
      if (!authUser) {
        openAuthModal(
          `Has alcanzado el máximo de ${GUEST_MAX_ESSAYS} ensayos sin iniciar sesión. Inicia sesión con Google para guardar hasta ${AUTH_MAX_ESSAYS} archivos .essai en tu cuenta.`
        );
      } else {
        notify(
          `Alcanzaste el límite de ${AUTH_MAX_ESSAYS} ensayos en tu cuenta. Descarga un archivo .essai o elimina alguno para crear uno nuevo.`,
          { tone: 'error' }
        );
      }
      return false;
    },
    [projects.length, maxEssays, authUser, openAuthModal, notify]
  );

  const handleCreateProject = useCallback(
    async (opts: {
      title?: string;
      modality: EssayModality;
      documentType?: DocumentKind;
      workflowMode?: WorkflowMode;
      topic: string;
      question: string;
      initialStage?: StageId;
      rubricFile?: RubricSourceFile;
      advisorGuidelines?: AdvisorGuidelines;
    }) => {
      if (!permissions.canCreate) {
        notify(
          'Tu licencia está vencida. Renueva tu plan para crear nuevos documentos; tus descargas siguen disponibles.',
          { tone: 'error' }
        );
        return;
      }
      const targetDocType = opts.documentType ?? 'ensayo';
      if (!canAccessDocumentType(targetDocType, license)) {
        notify(
          'Este tipo de trabajo requiere un plan de paga activo. Consulta Planes y licencias para desbloquearlo.',
          { tone: 'error' }
        );
        setHubSection('planes');
        setViewMode('hub');
        return;
      }
      if (!checkEssayQuota(1)) return;
      flushPendingSave();
      const targetWorkflowMode = normalizeWorkflowMode(opts.workflowMode);
      const created = createBlankProject(
        profile,
        opts.modality,
        opts.topic,
        opts.question,
        targetDocType,
        {
          rubricFile: opts.rubricFile,
          advisorGuidelines: opts.advisorGuidelines,
          workflowMode: targetWorkflowMode,
        }
      );
      if (opts.title) created.meta.title = opts.title;
      await saveProjectToStore(created);
      setProjects((list) => [created, ...list]);
      setActiveId(created.id);
      setFocusedBlockId(created.facets[0]?.id ?? null);
      const targetStage = opts.initialStage
        ? resolveStageForWorkflowMode(opts.initialStage, targetWorkflowMode)
        : getDefaultStageForWorkflowMode(targetWorkflowMode);
      setActiveStage(targetStage);
      setViewMode('studio');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const uid = authUserRef.current?.uid;
      if (uid) void syncProjectToCloudNow(uid, created);
      const docLabel = DOCUMENT_TYPE_META[created.meta.documentType ?? 'ensayo'].label;
      const modeTag = targetWorkflowMode === 'fast' ? ' · Modo Rápido' : '';
      notify(
        opts.rubricFile
          ? `Nuevo trabajo creado (${docLabel}${modeTag}) con rúbrica «${opts.rubricFile.sourceFileName}».`
          : `Nuevo documento creado (${docLabel}${modeTag}).`
      );
    },
    [
      checkEssayQuota,
      flushPendingSave,
      license,
      notify,
      permissions.canCreate,
      profile,
      syncProjectToCloudNow,
    ]
  );

  const handleUpdateProjectById = useCallback(
    (projectId: string, updater: (prev: EssayProject) => EssayProject) => {
      if (!permissions.canEdit) {
        notify(
          'Tu licencia está vencida (modo solo lectura). Puedes descargar tus documentos o renovar tu plan.',
          { tone: 'error' }
        );
        return;
      }
      setProjects((list) => {
        const current = list.find((p) => p.id === projectId);
        if (!current) return list;
        const next: EssayProject = {
          ...updater(current),
          updatedAt: new Date().toISOString(),
        };
        void saveProjectToStore(next).then(() => setSavedIndicator(true));
        const uid = authUserRef.current?.uid;
        if (uid) {
          void syncProjectToCloudNow(uid, next);
        }
        return list.map((p) => (p.id === next.id ? next : p));
      });
    },
    [notify, permissions.canEdit, syncProjectToCloudNow]
  );

  const handleImportDocumentProject = useCallback(
    async (project: EssayProject): Promise<EssayProject | null> => {
      if (!permissions.canCreate) {
        notify(
          'Tu licencia está vencida. Renueva tu plan para importar documentos nuevos.',
          { tone: 'error' }
        );
        return null;
      }
      const targetDocType = project.meta.documentType ?? 'ensayo';
      if (!canAccessDocumentType(targetDocType, license)) {
        notify(
          'Este tipo de trabajo requiere un plan de paga activo. Consulta Planes y licencias para desbloquearlo.',
          { tone: 'error' }
        );
        setHubSection('planes');
        setViewMode('hub');
        return null;
      }
      if (!checkEssayQuota(1)) return null;
      flushPendingSave();
      await saveProjectToStore(project);
      setProjects((list) => [project, ...list]);
      setActiveId(project.id);
      setFocusedBlockId(project.facets[0]?.id ?? null);
      const uid = authUserRef.current?.uid;
      if (uid) void syncProjectToCloudNow(uid, project);
      return project;
    },
    [
      checkEssayQuota,
      flushPendingSave,
      license,
      notify,
      permissions.canCreate,
      syncProjectToCloudNow,
    ]
  );

  const handleCloneExample = useCallback(
    async (example: EssayProject) => {
      if (!permissions.canCreate) {
        notify('Tu licencia está vencida. Renueva tu plan para clonar plantillas.', {
          tone: 'error',
        });
        return;
      }
      if (!checkEssayQuota(1)) return;
      flushPendingSave();
      const cloned = cloneExampleProject(example, profile);
      await saveProjectToStore(cloned);
      setProjects((list) => [cloned, ...list]);
      setActiveId(cloned.id);
      setFocusedBlockId(cloned.facets[0]?.id ?? null);
      setActiveStage(1);
      setViewMode('studio');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const uid = authUserRef.current?.uid;
      if (uid) void syncProjectToCloudNow(uid, cloned);
      notify(`Ejemplo clonado como base editable: «${cloned.meta.title}».`);
    },
    [checkEssayQuota, flushPendingSave, notify, permissions.canCreate, profile, syncProjectToCloudNow]
  );

  const handleDuplicateProject = async (proj: EssayProject) => {
    if (!permissions.canCreate) {
      notify('Tu licencia está vencida. Renueva tu plan para duplicar documentos.', {
        tone: 'error',
      });
      return;
    }
    if (!checkEssayQuota(1)) return;
    const copy = duplicateProject(proj);
    await saveProjectToStore(copy);
    setProjects((list) => [copy, ...list]);
    const uid = authUserRef.current?.uid;
    if (uid) void syncProjectToCloudNow(uid, copy);
    notify(`Copia .essai creada: «${copy.meta.title}».`);
  };

  const handleDeleteProject = async (projectId: string) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    const removed = projects.find((p) => p.id === projectId);
    if (!removed) return;
    await deleteProjectFromStore(projectId);
    const uid = authUserRef.current?.uid;
    if (uid) {
      delete lastCloudSigRef.current[projectId];
      void deleteEssayFromCloud(uid, projectId).catch(() => {});
    }
    setProjects((list) => {
      const remaining = list.filter((p) => p.id !== projectId);
      if (activeId === projectId) {
        if (remaining[0]) {
          setActiveId(remaining[0].id);
        } else {
          setActiveId('');
          setFocusedBlockId(null);
        }
      }
      return remaining;
    });
    notify(`Se eliminó «${removed.meta.title.trim() || 'Ensayo sin título'}».`, {
      onUndo: () => {
        saveProjectToStore(removed).then(() => {
          setProjects((list) => [removed, ...list]);
          setActiveId(removed.id);
          const currentUid = authUserRef.current?.uid;
          if (currentUid) void syncProjectToCloudNow(currentUid, removed);
        });
      },
    });
  };

  const handleImportProjectFile = (file: File) => {
    if (!permissions.canCreate) {
      notify('Tu licencia está vencida. Renueva tu plan para importar documentos nuevos.', {
        tone: 'error',
      });
      return;
    }
    if (!checkEssayQuota(1)) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = parseEssaiDocument(String(reader.result));
        const optimized = await optimizeProjectImagesForStorage(parsed);
        const imported: EssayProject = {
          ...optimized,
          id: `essais-${Date.now()}`,
          updatedAt: new Date().toISOString(),
        };
        await saveProjectToStore(imported);
        setProjects((list) => [imported, ...list]);
        setActiveId(imported.id);
        setFocusedBlockId(imported.facets[0]?.id ?? null);
        setActiveStage(1);
        setViewMode('studio');
        const uid = authUserRef.current?.uid;
        if (uid) void syncProjectToCloudNow(uid, imported);
        notify('Archivo .essai importado correctamente.');
      } catch {
        notify('El archivo seleccionado no es un archivo .essai válido.', { tone: 'error' });
      }
    };
    reader.readAsText(file);
  };

  const handleImportFullBackup = async (rawText: string) => {
    if (!permissions.canCreate) {
      notify('Tu licencia está vencida. Renueva tu plan para restaurar copias.', {
        tone: 'error',
      });
      return;
    }
    try {
      const restored = importFullBackupJson(rawText);
      const allowedSlots = Math.max(0, maxEssays - projects.length);
      if (allowedSlots === 0) {
        checkEssayQuota(1);
        return;
      }
      const batch = restored.projects.slice(0, allowedSlots);
      const uid = authUserRef.current?.uid;
      for (const proj of batch) {
        const optimized = await optimizeProjectImagesForStorage(proj);
        await saveProjectToStore(optimized);
        if (uid) void syncProjectToCloudNow(uid, optimized);
      }
      if (restored.profile) {
        setProfile(restored.profile);
        saveUserProfile(restored.profile);
        if (uid) void saveProfileToCloud(uid, restored.profile).catch(() => {});
      }
      if (restored.settings) {
        updateSettings(restored.settings);
      }
      await fetchProjects();
      const skipped = restored.projects.length - batch.length;
      notify(
        skipped > 0
          ? `Se restauraron ${batch.length} ensayo(s) hasta el límite de ${maxEssays} (${skipped} omitido(s)).`
          : `Copia restaurada con ${batch.length} ensayo(s).`
      );
    } catch {
      notify('No se pudo leer el archivo de respaldo seleccionado.', { tone: 'error' });
    }
  };

  const handleSaveSource = (src: AcademicSource) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    updateActiveProject((prev) => {
      if (prev.sources.some((s) => s.id === src.id)) return prev;
      return { ...prev, sources: [src, ...prev.sources] };
    });
  };

  const handleImportSources = (
    addedSources: AcademicSource[],
    _summary: { addedCount: number; skippedCount: number; format: 'bib' | 'ris' }
  ) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    if (addedSources.length === 0) return;
    updateActiveProject((prev) => ({
      ...prev,
      sources: [...addedSources, ...prev.sources],
    }));
  };

  const handleChangeWorkflowMode = useCallback(
    (nextMode: WorkflowMode) => {
      if (!activeProject) return;
      const currentMode = normalizeWorkflowMode(activeProject.workflowMode);
      if (currentMode === nextMode) return;
      updateActiveProject((prev) => ({
        ...prev,
        workflowMode: nextMode,
      }));
      setActiveStage((curr) => resolveStageForWorkflowMode(curr, nextMode));
      notify(
        nextMode === 'fast'
          ? 'Modo Rápido activado (Fuentes, Editor y Revisión APA 7). Tus demás datos se conservan intactos.'
          : 'Modo Guiado activado (flujo completo de 7 etapas).'
      );
    },
    [activeProject, notify, updateActiveProject]
  );

  const handleToggleWorkflowMode = useCallback(() => {
    if (!activeProject) return;
    const currentMode = normalizeWorkflowMode(activeProject.workflowMode);
    handleChangeWorkflowMode(currentMode === 'fast' ? 'guided' : 'fast');
  }, [activeProject, handleChangeWorkflowMode]);

  const handleRemoveSource = (sourceId: string) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    const removed = activeProject?.sources.find((s) => s.id === sourceId);
    if (!removed) return;
    updateActiveProject((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== sourceId),
    }));
    notify(`Fuente retirada: «${removed.title.slice(0, 42)}».`, {
      onUndo: () => {
        updateActiveProject((prev) => ({
          ...prev,
          sources: [removed, ...prev.sources],
        }));
      },
    });
  };

  const handleCreateCard = (cardData: Omit<StudioCard, 'id'>) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    const newCard: StudioCard = { ...cardData, id: `card-${Date.now()}` };
    updateActiveProject((prev) => ({
      ...prev,
      cards: [newCard, ...prev.cards],
      authorshipMetrics: recordCardCreated(prev.authorshipMetrics),
    }));
  };

  const handleOpenReaderSource = (src: AcademicSource) => {
    setReaderSource(src);
    if (permissions.canEdit) {
      updateActiveProject((prev) => ({
        ...prev,
        authorshipMetrics: recordSourceConsultation(prev.authorshipMetrics, src.id),
      }));
    }
  };

  const handleUpdateCard = (updated: StudioCard) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    updateActiveProject((prev) => ({
      ...prev,
      cards: prev.cards.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleDeleteCard = (cardId: string) => {
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    const removed = activeProject?.cards.find((c) => c.id === cardId);
    if (!removed) return;
    updateActiveProject((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
    }));
    notify(`Ficha eliminada: «${removed.title.slice(0, 40)}».`, {
      onUndo: () => {
        updateActiveProject((prev) => ({
          ...prev,
          cards: [removed, ...prev.cards],
        }));
      },
    });
  };

  const buildCardSnippet = (card: StudioCard, sources: AcademicSource[]): string => {
    if (card.kind === 'semilla_propia') return card.content;
    const src = sources.find((s) => s.id === card.sourceId);
    if (!src) return card.content;
    if (card.kind === 'cita_textual') {
      return `${card.content} ${formatParentheticalCitation(src, card.locator)}`;
    }
    const fam = src.authors[0]?.family ?? '';
    const mentions = fam && card.content.includes(fam);
    return mentions
      ? card.content
      : `${card.content} ${formatParentheticalCitation(src, card.locator)}`;
  };

  const attachCardToFacet = (facetId: string, cardId: string) => {
    if (!activeProject) return;
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    const facet = activeProject.facets.find((f) => f.id === facetId);
    const card = activeProject.cards.find((c) => c.id === cardId);
    if (!facet || !card) return;

    if (facet.linkedCardIds.includes(card.id)) {
      highlightInsertedBlock(facetId);
      notify(`Esta ficha ya está vinculada al párrafo «${facet.title}».`);
      return;
    }

    const snippet = buildCardSnippet(card, activeProject.sources);
    updateActiveProject((prev) => ({
      ...prev,
      facets: prev.facets.map((f) => {
        if (f.id !== facetId) return f;
        const sep = f.content.trim() ? '\n\n' : '';
        return {
          ...f,
          content: `${f.content}${sep}${snippet}`,
          linkedCardIds: [...f.linkedCardIds, card.id],
          citedSourceIds:
            card.sourceId && !f.citedSourceIds.includes(card.sourceId)
              ? [...f.citedSourceIds, card.sourceId]
              : f.citedSourceIds,
        };
      }),
    }));
    highlightInsertedBlock(facetId);
    notify(`Ficha insertada en «${facet.title}».`);
  };

  const handleInsertCardIntoActive = (card: StudioCard) => {
    if (!activeProject) return;
    const targetId = focusedBlockId || activeProject.facets[0]?.id;
    if (targetId) attachCardToFacet(targetId, card.id);
  };

  const handleQuickCite = (src: AcademicSource, style: 'narrativa' | 'parentetica') => {
    if (!activeProject) return;
    if (!permissions.canEdit) {
      notify('Tu licencia está vencida (modo solo lectura).', { tone: 'error' });
      return;
    }
    const citeText =
      style === 'narrativa' ? formatNarrativeCitation(src) : formatParentheticalCitation(src);
    const targetId = focusedBlockId || activeProject.facets[0]?.id;
    const targetFacet = activeProject.facets.find((f) => f.id === targetId);
    if (!targetId || !targetFacet) return;

    updateActiveProject((prev) => ({
      ...prev,
      facets: prev.facets.map((f) => {
        if (f.id !== targetId) return f;
        const sep = f.content && !f.content.endsWith(' ') ? ' ' : '';
        return {
          ...f,
          content: `${f.content}${sep}${citeText} `,
          citedSourceIds: Array.from(new Set([...f.citedSourceIds, src.id])),
        };
      }),
    }));
    highlightInsertedBlock(targetId);
    notify(`Cita ${citeText} añadida a «${targetFacet.title}».`);
  };

  const handleGoToStage = (stage: StageId, blockId?: string) => {
    setActiveStage(stage);
    setMobileMenuOpen(false);
    if (blockId) {
      setFocusedBlockId(blockId);
      window.setTimeout(() => {
        document.getElementById(`block-${blockId}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectTheme = useCallback(
    (nextTheme: AuroraTheme) => {
      updateSettings({
        ...settings,
        lastLightTheme:
          nextTheme === 'nocturno'
            ? settings.theme === 'nocturno'
              ? settings.lastLightTheme ?? 'cielo'
              : settings.theme
            : nextTheme,
        theme: nextTheme,
      });
    },
    [settings, updateSettings]
  );

  const handleToggleDarkMode = useCallback(() => {
    const target: AuroraTheme =
      settings.theme === 'nocturno' ? settings.lastLightTheme ?? 'cielo' : 'nocturno';
    handleSelectTheme(target);
  }, [handleSelectTheme, settings.lastLightTheme, settings.theme]);

  const handleSignOut = useCallback(async () => {
    flushPendingSave();
    await signOutUser();
    notify('Sesión cerrada. Modo local activo (hasta 2 ensayos).');
  }, [flushPendingSave, notify]);

  const handleUpdateProfile = useCallback((next: UserProfile) => {
    setProfile(next);
    saveUserProfile(next);
    const uid = authUserRef.current?.uid;
    if (uid) {
      if (profileSyncTimerRef.current !== null) {
        window.clearTimeout(profileSyncTimerRef.current);
      }
      profileSyncTimerRef.current = window.setTimeout(() => {
        const currentUid = authUserRef.current?.uid;
        if (currentUid) void saveProfileToCloud(currentUid, next).catch(() => {});
      }, 2000);
    }
  }, []);

  const activeDocProfile = useMemo(
    () => getDocumentProfile(activeProject?.meta.documentType),
    [activeProject?.meta.documentType]
  );

  const activeWorkflowMode = normalizeWorkflowMode(activeProject?.workflowMode);
  const stageNavItems = useMemo(() => {
    const visibleIds = new Set(getVisibleStageIds(activeWorkflowMode));
    return SEVEN_STAGES.filter((st) => visibleIds.has(st.id)).map((st) => ({
      ...st,
      short: getWorkflowStageNavLabel(st.id, activeProject?.meta.documentType, activeWorkflowMode),
    }));
  }, [activeProject?.meta.documentType, activeWorkflowMode]);

  const activeStageMeta = stageNavItems.find((s) => s.id === activeStage) ?? stageNavItems[0];
  const rootClass = `app-root theme-${settings.theme} scale-${settings.fontScale}`;

  return (
    <div className={rootClass}>
      {viewMode === 'review' && reviewToken ? (
        <PublicReviewView
          token={reviewToken}
          theme={settings.theme}
          onToggleDarkMode={handleToggleDarkMode}
          onGoHome={() => {
            setReviewToken(null);
            setHubSection('inicio');
            setViewMode('hub');
          }}
        />
      ) : viewMode === 'hub' || !activeProject || !diagnostics ? (
        <HomeHub
          section={hubSection}
          onChangeSection={setHubSection}
          projects={projects}
          maxEssays={maxEssays}
          cloudStatus={cloudStatus}
          loading={loadingProjects}
          loadError={loadError}
          onRetryLoad={fetchProjects}
          activeProjectId={activeId}
          profile={profile}
          settings={settings}
          license={license}
          permissions={permissions}
          userAccount={
            authUser
              ? {
                  name: authUser.displayName || profile.name || 'Usuario',
                  email: authUser.email || '',
                }
              : null
          }
          onOpenAuth={() => openAuthModal()}
          onSignOut={handleSignOut}
          onOpenProject={handleOpenProject}
          onOpenProjectAtStage={handleOpenProjectAtStage}
          onOpenCommandPalette={() => setCmdOpen(true)}
          onCreateProject={handleCreateProject}
          openNewModalSignal={openNewModalSignal}
          onImportDocumentProject={handleImportDocumentProject}
          onUpdateProjectById={handleUpdateProjectById}
          onCloneExample={handleCloneExample}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
          onImportProjectFile={handleImportProjectFile}
          onImportFullBackup={handleImportFullBackup}
          onNotify={notify}
          onUpdateProfile={handleUpdateProfile}
          onUpdateSettings={updateSettings}
          onSelectLicensePreset={handleSelectLicensePreset}
        />
      ) : (
        <>
          <header className="studio-topbar no-print">
            <div className="studio-brand-col">
              <button
                type="button"
                className="action-quiet"
                aria-label="Volver a la mesa de ensayos"
                onClick={() => {
                  flushPendingSave();
                  setViewMode('hub');
                }}
              >
                <ArrowLeft size={15} strokeWidth={1.6} aria-hidden="true" />
                <span className="studio-home-text">Mesa</span>
              </button>
              <span className="topbar-sep" aria-hidden="true" />
              <div
                className="brand-lockup"
                title={
                  authUser
                    ? `Essais · Sesión activa (${authUser.displayName || authUser.email || 'Google'})`
                    : 'Essais · Modo local (sin sesión)'
                }
              >
                <div
                  className={`brand-seal ${authUser ? 'is-auth' : 'is-guest'}`}
                  aria-hidden="true"
                >
                  <Feather size={14} strokeWidth={1.6} />
                  {authUser && (
                    <span className="brand-seal-badge">
                      <Cloud size={8} strokeWidth={2.4} />
                    </span>
                  )}
                </div>
                <div className="brand-copy">
                  <span className="brand-wordmark">Essais</span>
                  <span className="brand-meta" role="status" aria-live="polite">
                    {activeProject.meta.title.trim() || activeDocProfile.untitledLabel}
                    {savedIndicator ? '' : ' (guardando…)'}
                  </span>
                </div>
              </div>
            </div>

            <nav className="studio-stage-rail" aria-label={`7 etapas de elaboración de ${activeDocProfile.label}`}>
              {stageNavItems.map((st) => {
                const mat = diagnostics.stageMaturity[st.id];
                const isActive = activeStage === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    className={`stage-tab ${isActive ? 'active' : ''} mat-${mat}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleGoToStage(st.id)}
                  >
                    <span className="stage-num">
                      {mat === 'solido' && !isActive ? (
                        <Check size={11} strokeWidth={2.2} aria-hidden="true" />
                      ) : (
                        st.roman
                      )}
                    </span>
                    <span>{st.short}</span>
                  </button>
                );
              })}
            </nav>

            <div className="studio-actions-col">
              <button
                type="button"
                className="mobile-stage-trigger"
                aria-expanded={mobileMenuOpen}
                aria-label={`Seleccionar etapa de ${activeDocProfile.label}`}
                onClick={() => setMobileMenuOpen((v) => !v)}
              >
                <span className="mono-num">
                  {activeWorkflowMode === 'fast'
                    ? `${activeStageMeta.roman} · ${activeStageMeta.short}`
                    : `${activeStageMeta.roman}/VII ${activeStageMeta.short}`}
                </span>
                <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="cmd-trigger-btn compact studio-cmd-btn"
                onClick={() => setCmdOpen(true)}
                aria-label="Abrir paleta de comandos (Ctrl K)"
              >
                <Search size={13} strokeWidth={1.6} aria-hidden="true" />
                <kbd className="desktop-cmd-label">Ctrl K</kbd>
              </button>

              <button
                type="button"
                className="icon-action"
                onClick={() => {
                  flushPendingSave();
                  setHubSection('planes');
                  setViewMode('hub');
                }}
                aria-label={permissions.isReadOnly ? 'Renovar licencia' : 'Ver planes y licencias'}
                title={permissions.isReadOnly ? 'Renovar licencia' : `Licencia: ${permissions.badgeLabel}`}
              >
                <Crown size={15} strokeWidth={1.6} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="icon-action"
                onClick={handleToggleDarkMode}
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

              <button
                type="button"
                className="icon-action"
                onClick={() => {
                  exportProjectEssai(activeProject);
                  notify('Archivo .essai descargado.');
                }}
                aria-label="Descargar archivo estándar .essai"
                title="Descargar archivo .essai"
              >
                <Download size={16} strokeWidth={1.6} aria-hidden="true" />
              </button>
            </div>
          </header>

          {mobileMenuOpen && (
            <div
              className="mobile-menu-overlay no-print"
              role="dialog"
              aria-modal="true"
              aria-label={`Seleccionar etapa de ${activeDocProfile.label}`}
            >
              <div className="row-between" style={{ maxWidth: 480, width: '100%', marginInline: 'auto' }}>
                <span className="brand-wordmark">Etapas · {activeDocProfile.label}</span>
                <button
                  type="button"
                  className="icon-action"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Cerrar selector de etapas"
                >
                  <X size={20} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="mobile-menu-list">
                {stageNavItems.map((st) => {
                  const mat = diagnostics.stageMaturity[st.id];
                  const isActive = activeStage === st.id;
                  const statusLabel =
                    mat === 'solido' ? 'Completa' : mat === 'en_curso' ? 'En progreso' : 'Pendiente';
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`mobile-menu-item ${isActive ? 'active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handleGoToStage(st.id)}
                    >
                      <span>
                        <span className="mono-num">{st.roman}.</span> {st.short}
                      </span>
                      <span className="mobile-menu-status">{statusLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <WorkshopCanvas
            stage={activeStage}
            project={activeProject}
            profile={profile}
            diagnostics={diagnostics}
            license={license}
            permissions={permissions}
            authUserId={authUser?.uid ?? null}
            focusedBlockId={focusedBlockId}
            recentlyInsertedBlockId={recentlyInsertedBlockId}
            focusWriteMode={focusWriteMode}
            citeTriggerSignal={citeTriggerSignal}
            bibImportSignal={bibImportSignal}
            voiceAuditSignal={voiceAuditSignal}
            orphanCheckSignal={orphanCheckSignal}
            onToggleFocusWriteMode={() => setFocusWriteMode((v) => !v)}
            onChangeWorkflowMode={handleChangeWorkflowMode}
            onOpenAuth={() => openAuthModal()}
            onOpenPlans={() => {
              flushPendingSave();
              setHubSection('planes');
              setViewMode('hub');
            }}
            onFocusBlock={setFocusedBlockId}
            onGoToStage={handleGoToStage}
            onChangeProject={updateActiveProject}
            onSaveSource={handleSaveSource}
            onImportSources={handleImportSources}
            onRemoveSource={handleRemoveSource}
            onOpenReader={handleOpenReaderSource}
            onCreateCard={handleCreateCard}
            onUpdateCard={handleUpdateCard}
            onDeleteCard={handleDeleteCard}
            onDropCardOnFacet={attachCardToFacet}
            onInsertCardIntoActive={handleInsertCardIntoActive}
            onQuickCite={handleQuickCite}
            onNotify={notify}
          />
        </>
      )}

      {readerSource && activeProject && (
        <SourceReader
          source={readerSource}
          existingCards={activeProject.cards.filter((c) => c.sourceId === readerSource.id)}
          onClose={() => setReaderSource(null)}
          onCreateCard={handleCreateCard}
          onNotify={notify}
          onQuickCite={
            activeStage === 6
              ? (src, style) => {
                  handleQuickCite(src, style);
                  setReaderSource(null);
                }
              : undefined
          }
        />
      )}

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        viewMode={viewMode === 'studio' ? 'studio' : 'hub'}
        projects={projects}
        activeProject={activeProject}
        stageMaturity={diagnostics?.stageMaturity}
        theme={settings.theme}
        focusWriteMode={focusWriteMode}
        onGoHub={(sec) => {
          flushPendingSave();
          setHubSection(sec);
          setViewMode('hub');
        }}
        onOpenProjectAtStage={handleOpenProjectAtStage}
        onQuickCreate={() => {
          flushPendingSave();
          setHubSection('inicio');
          setViewMode('hub');
          setOpenNewModalSignal((n) => n + 1);
        }}
        onUploadDocument={() => {
          flushPendingSave();
          setHubSection('subir');
          setViewMode('hub');
        }}
        onSelectTheme={() => handleToggleDarkMode()}
        onToggleWorkflowMode={handleToggleWorkflowMode}
        onInsertCitation={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          setActiveId(target.id);
          setViewMode('studio');
          setActiveStage(6);
          setCiteTriggerSignal((n) => n + 1);
        }}
        onOpenSourceReader={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          setActiveId(target.id);
          if (target.sources.length > 0) {
            handleOpenReaderSource(target.sources[0]);
          } else {
            setViewMode('studio');
            setActiveStage(2);
            notify('Guarda o importa una fuente en la Etapa II para abrir el visor.');
          }
        }}
        onImportBibRis={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          setActiveId(target.id);
          setViewMode('studio');
          setActiveStage(2);
          setBibImportSignal((n) => n + 1);
        }}
        onRunVoiceAudit={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          setActiveId(target.id);
          setViewMode('studio');
          setActiveStage(7);
          setVoiceAuditSignal((n) => n + 1);
        }}
        onCheckOrphanCitations={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          setActiveId(target.id);
          setViewMode('studio');
          setActiveStage(7);
          setOrphanCheckSignal((n) => n + 1);
        }}
        onToggleFocusMode={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          setActiveId(target.id);
          setViewMode('studio');
          setActiveStage(6);
          setFocusWriteMode((v) => !v);
        }}
        onExportDocx={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          void exportProjectToDocxApa7(target, { institutionalProfile: profile })
            .then(() => notify('Documento Word (.docx APA 7) descargado.'))
            .catch(() =>
              notify('No pudimos generar el archivo .docx en este momento.', { tone: 'error' })
            );
        }}
        onExportPdf={() => {
          const target = activeProject ?? projects[0];
          if (!target) return;
          void exportProjectToPdfFromEssai(target, { institutionalProfile: profile });
        }}
      />

      <AuthGate
        open={authModalOpen}
        reason={authModalReason}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthModalReason(null);
        }}
      />

      <AiPrivacyConsentDialog />

      <UndoToast notice={notice} onDismiss={() => setNotice(null)} />
    </div>
  );
};
