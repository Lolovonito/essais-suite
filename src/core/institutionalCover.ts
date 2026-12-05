import { getDocumentTypeSpec } from '../config/documentTypes.ts';
import type {
  EssayProject,
  InstitutionalCoverProfile,
  UserProfile,
} from './types.ts';

export const MAX_LOGO_DIMENSION_PX = 300;
export const MAX_LOGO_BYTES = 150_000;

export interface CoverMetaEntry {
  label: string;
  value: string;
}

export interface ResolvedInstitutionalCover {
  enabled: boolean;
  logoDataUrl?: string;
  logoWidth?: number;
  logoHeight?: number;
  institution?: string;
  facultyOrCareer?: string;
  studentName?: string;
  studentId?: string;
  group?: string;
  subject?: string;
  advisorName?: string;
  documentTypeLabel?: string;
  dateStr?: string;
  headerLines: string[];
  metaEntries: CoverMetaEntry[];
  dateLine?: string;
  coverLines: string[];
}

export function createEmptyInstitutionalCover(
  legacy?: Partial<UserProfile>
): InstitutionalCoverProfile {
  return {
    institution: legacy?.institution?.trim() ?? '',
    facultyOrCareer: '',
    studentName: legacy?.name?.trim() ?? '',
    studentId: '',
    group: '',
    advisorName: legacy?.instructor?.trim() ?? '',
    subject: legacy?.course?.trim() ?? '',
  };
}

export function normalizeInstitutionalCover(
  raw?: Partial<InstitutionalCoverProfile> | null,
  legacy?: Partial<UserProfile>
): InstitutionalCoverProfile {
  return {
    institution: (raw?.institution ?? legacy?.institution ?? '').trim(),
    facultyOrCareer: (raw?.facultyOrCareer ?? '').trim(),
    studentName: (raw?.studentName ?? legacy?.name ?? '').trim(),
    studentId: (raw?.studentId ?? '').trim(),
    group: (raw?.group ?? '').trim(),
    advisorName: (raw?.advisorName ?? legacy?.instructor ?? '').trim(),
    subject: (raw?.subject ?? legacy?.course ?? '').trim(),
    logoDataUrl:
      typeof raw?.logoDataUrl === 'string' && raw.logoDataUrl.startsWith('data:image/')
        ? raw.logoDataUrl
        : undefined,
    logoWidth:
      typeof raw?.logoWidth === 'number' && raw.logoWidth > 0 ? Math.round(raw.logoWidth) : undefined,
    logoHeight:
      typeof raw?.logoHeight === 'number' && raw.logoHeight > 0
        ? Math.round(raw.logoHeight)
        : undefined,
  };
}

export function estimateCoverLogoBytes(dataUrl?: string): number {
  if (!dataUrl) return 0;
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  return Math.floor((b64.length * 3) / 4);
}

export function validateInstitutionalCover(
  cover: Partial<InstitutionalCoverProfile> | null | undefined
): { valid: boolean; hasAnyData: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!cover) {
    return { valid: true, hasAnyData: false, errors };
  }

  const fields = [
    cover.institution,
    cover.facultyOrCareer,
    cover.studentName,
    cover.studentId,
    cover.group,
    cover.advisorName,
    cover.subject,
    cover.logoDataUrl,
  ];
  const hasAnyData = fields.some((f) => typeof f === 'string' && f.trim().length > 0);

  if (cover.logoDataUrl) {
    if (!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(cover.logoDataUrl)) {
      errors.push('El escudo debe ser una imagen PNG, JPG o WebP válida.');
    } else if (estimateCoverLogoBytes(cover.logoDataUrl) > MAX_LOGO_BYTES) {
      errors.push('El escudo institucional supera el límite de 150 KB.');
    }
  }
  if (cover.logoWidth && cover.logoWidth > MAX_LOGO_DIMENSION_PX) {
    errors.push('El ancho del escudo supera el límite de 300 px.');
  }
  if (cover.logoHeight && cover.logoHeight > MAX_LOGO_DIMENSION_PX) {
    errors.push('La altura del escudo supera el límite de 300 px.');
  }

  return {
    valid: errors.length === 0,
    hasAnyData,
    errors,
  };
}

/**
 * Resuelve los datos finales de portada APA 7 combinando el perfil institucional
 * reutilizable con los datos o sobrescrituras puntuales del documento activo.
 */
export function resolveDocumentCover(
  project: EssayProject,
  profile?: UserProfile | null
): ResolvedInstitutionalCover {
  const docSpec = getDocumentTypeSpec(project.meta.documentType);
  const useInstitutional = project.meta.useInstitutionalCover !== false;
  const inst = profile?.institutionalCover
    ? normalizeInstitutionalCover(profile.institutionalCover, profile)
    : profile
      ? createEmptyInstitutionalCover(profile)
      : null;

  const hasInstProfile = Boolean(
    inst &&
      (inst.institution ||
        inst.facultyOrCareer ||
        inst.studentName ||
        inst.studentId ||
        inst.group ||
        inst.advisorName ||
        inst.subject ||
        inst.logoDataUrl)
  );

  if (!useInstitutional || !inst || !hasInstProfile) {
    const stdAuthor = project.meta.author.trim() || 'Estudiante';
    const stdInst = project.meta.institution.trim();
    const stdCourse = project.meta.course.trim();
    const stdInstructor = project.meta.instructor.trim();
    const stdDate = project.meta.date.trim();
    const standardLines = [
      stdAuthor,
      docSpec.exportProfile.coverTypeLine ?? '',
      stdInst,
      stdCourse,
      stdInstructor,
      stdDate,
    ].filter(Boolean);

    const stdMetaEntries: CoverMetaEntry[] = [
      { label: 'Alumno(a)', value: stdAuthor },
      ...(stdCourse ? [{ label: 'Asignatura', value: stdCourse }] : []),
      ...(stdInstructor ? [{ label: 'Docente / Asesor', value: stdInstructor }] : []),
    ];

    return {
      enabled: false,
      documentTypeLabel: docSpec.exportProfile.coverTypeLine || docSpec.label,
      dateStr: stdDate || undefined,
      headerLines: stdInst ? [stdInst] : [],
      metaEntries: stdMetaEntries,
      dateLine: stdDate || undefined,
      coverLines: standardLines,
    };
  }

  const institution = inst.institution || project.meta.institution.trim();
  const facultyOrCareer = inst.facultyOrCareer;
  const studentName = project.meta.author.trim() || inst.studentName || 'Estudiante';
  const studentId = inst.studentId;
  const group = inst.group;
  // Permitir sobrescribir asignatura o docente puntualmente para este documento
  const subject = project.meta.course.trim() || inst.subject;
  const advisorName = project.meta.instructor.trim() || inst.advisorName;
  const dateStr = project.meta.date.trim();
  const documentTypeLabel = docSpec.exportProfile.coverTypeLine || docSpec.label;

  const headerLines = [institution, facultyOrCareer].filter(Boolean);
  const metaEntries: CoverMetaEntry[] = [];
  if (studentName) metaEntries.push({ label: 'Alumno(a)', value: studentName });
  if (studentId) metaEntries.push({ label: 'Matrícula', value: studentId });
  if (subject) metaEntries.push({ label: 'Asignatura', value: subject });
  if (group) metaEntries.push({ label: 'Grupo', value: group });
  if (advisorName) metaEntries.push({ label: 'Docente / Asesor', value: advisorName });

  const coverLines: string[] = [];
  if (studentName) coverLines.push(studentName);
  if (studentId) coverLines.push(`Matrícula: ${studentId}`);
  if (docSpec.exportProfile.coverTypeLine) coverLines.push(docSpec.exportProfile.coverTypeLine);
  if (institution && facultyOrCareer) {
    coverLines.push(`${facultyOrCareer}, ${institution}`);
  } else if (institution) {
    coverLines.push(institution);
  } else if (facultyOrCareer) {
    coverLines.push(facultyOrCareer);
  }
  if (subject && group) {
    coverLines.push(`${subject} · ${group}`);
  } else if (subject) {
    coverLines.push(subject);
  } else if (group) {
    coverLines.push(group);
  }
  if (advisorName) coverLines.push(advisorName);
  if (dateStr) coverLines.push(dateStr);

  return {
    enabled: true,
    logoDataUrl: inst.logoDataUrl,
    logoWidth: inst.logoWidth,
    logoHeight: inst.logoHeight,
    institution: institution || undefined,
    facultyOrCareer: facultyOrCareer || undefined,
    studentName: studentName || undefined,
    studentId: studentId || undefined,
    group: group || undefined,
    subject: subject || undefined,
    advisorName: advisorName || undefined,
    documentTypeLabel,
    dateStr: dateStr || undefined,
    headerLines,
    metaEntries,
    dateLine: dateStr || undefined,
    coverLines,
  };
}
