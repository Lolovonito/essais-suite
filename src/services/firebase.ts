import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  auth.languageCode = 'es';
  void setPersistence(auth, browserLocalPersistence).catch(() => {});
  db = getFirestore(app);
}

export { db };

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function preferRedirectFlow(): boolean {
  if (typeof window === 'undefined') return false;
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(window.navigator.userAgent);
  return standalone || mobileUa;
}

export async function consumeRedirectAuthError(): Promise<string | null> {
  if (!auth) return null;
  try {
    await getRedirectResult(auth);
    return null;
  } catch (err) {
    return formatAuthError(err);
  }
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User | null> {
  if (!auth) {
    throw new Error('Firebase no está configurado en este entorno (.env.local).');
  }
  await setPersistence(auth, browserLocalPersistence).catch(() => {});

  if (preferRedirectFlow()) {
    await signInWithRedirect(auth, googleProvider);
    return null;
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/configuration-not-found':
      return 'Firebase Authentication aún no está activado en tu proyecto. Entra a Firebase Console → Authentication → Comenzar y habilita el proveedor Google.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Se cerró la ventana de acceso antes de completar el inicio de sesión.';
    case 'auth/operation-not-allowed':
      return 'El inicio de sesión con Google aún no está habilitado en Firebase Console (Authentication → Sign-in method → Google).';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/network-request-failed':
      return 'No hay conexión con Google en este momento. Verifica tu red e intenta de nuevo.';
    default:
      return err instanceof Error ? err.message : 'No se pudo iniciar sesión con Google.';
  }
}
