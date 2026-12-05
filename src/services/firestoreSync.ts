import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import {
  AUTH_MAX_ESSAYS,
  estimateUtf8Bytes,
  MAX_FIRESTORE_DOC_BYTES,
  serializeEssaiDocument,
  stripUndefinedDeep,
  type EssaiDocument,
} from '../core/essaiFormat.ts';
import { optimizeProjectImagesForStorage } from '../core/imageCompression.ts';
import { normalizeInstitutionalCover } from '../core/institutionalCover.ts';
import { normalizeProject } from '../core/sampleProject.ts';
import type { EssayProject, UserProfile } from '../core/types.ts';
import { db } from './firebase.ts';

export async function loadUserCloudData(uid: string): Promise<{
  projects: EssayProject[];
  profile: UserProfile | null;
}> {
  if (!db) {
    return { projects: [], profile: null };
  }

  const userRef = doc(db, 'users', uid);
  const essaysCol = collection(db, 'users', uid, 'essays');

  const [userSnap, essaysSnap] = await Promise.all([getDoc(userRef), getDocs(essaysCol)]);

  const profileData = userSnap.exists()
    ? ((userSnap.data()?.profile as Partial<UserProfile> | undefined) ?? null)
    : null;

  const projects: EssayProject[] = [];
  essaysSnap.forEach((docSnap) => {
    const data = docSnap.data() as Partial<EssaiDocument> & { project?: Partial<EssayProject> };
    if (data?.project && typeof data.project === 'object') {
      projects.push(normalizeProject({ ...data.project, id: docSnap.id }));
    }
  });

  projects.sort(
    (a, b) => (new Date(b.updatedAt).getTime() || 0) - (new Date(a.updatedAt).getTime() || 0)
  );

  return {
    projects: projects.slice(0, AUTH_MAX_ESSAYS),
    profile: profileData
      ? {
          name: profileData.name ?? '',
          institution: profileData.institution ?? '',
          course: profileData.course ?? 'Lengua y Comunicación III',
          instructor: profileData.instructor ?? '',
          institutionalCover: profileData.institutionalCover
            ? normalizeInstitutionalCover(profileData.institutionalCover, profileData)
            : undefined,
        }
      : null,
  };
}

export async function saveEssayToCloud(
  uid: string,
  project: EssayProject
): Promise<{ bytes: number }> {
  if (!db) return { bytes: 0 };

  const optimized = await optimizeProjectImagesForStorage(project);
  const essaiDoc = serializeEssaiDocument(optimized);
  const bytes = estimateUtf8Bytes(essaiDoc);

  if (bytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      `Este archivo .essai pesa ${Math.round(bytes / 1024)} KB y supera el límite seguro de nube (800 KB). Reduce o elimina alguna imagen para sincronizarlo.`
    );
  }

  const essayRef = doc(db, 'users', uid, 'essays', essaiDoc.project.id);
  await setDoc(essayRef, essaiDoc);
  return { bytes };
}

export async function deleteEssayFromCloud(uid: string, essayId: string): Promise<void> {
  if (!db) return;
  const essayRef = doc(db, 'users', uid, 'essays', essayId);
  await deleteDoc(essayRef);
}

export async function saveProfileToCloud(uid: string, profile: UserProfile): Promise<void> {
  if (!db) return;
  const userRef = doc(db, 'users', uid);
  await setDoc(
    userRef,
    stripUndefinedDeep({
      profile,
      updatedAt: new Date().toISOString(),
    }),
    { merge: true }
  );
}
