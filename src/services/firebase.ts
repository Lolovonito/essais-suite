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

interface FirebaseWebConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
}

const viteEnv = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};

const envConfig: FirebaseWebConfig = {
  apiKey: viteEnv.VITE_FIREBASE_API_KEY,
  authDomain: viteEnv.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: viteEnv.VITE_FIREBASE_PROJECT_ID,
  storageBucket: viteEnv.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: viteEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: viteEnv.VITE_FIREBASE_APP_ID,
};

function hasValidFirebaseConfig(cfg: FirebaseWebConfig): boolean {
  return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

export let isFirebaseConfigured = false;

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
export let db: Firestore | null = null;
let initPromise: Promise<boolean> | null = null;

function initFirebaseWithConfig(cfg: FirebaseWebConfig): boolean {
  if (!hasValidFirebaseConfig(cfg)) return false;
  if (app && auth && db) {
    isFirebaseConfigured = true;
    return true;
  }
  app = getApps().length > 0 ? getApps()[0] : initializeApp(cfg);
  auth = getAuth(app);
  auth.languageCode = 'es';
  void setPersistence(auth, browserLocalPersistence).catch(() => {});
  db = getFirestore(app);
  isFirebaseConfigured = true;
  return true;
}

initFirebaseWithConfig(envConfig);

/** En Firebase Hosting carga automáticamente `/__/firebase/init.json` cuando no se inyectó `.env.local` en build. */
export async function ensureFirebaseInitialized(): Promise<boolean> {
  if (isFirebaseConfigured && auth && db) return true;
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return false;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const res = await fetch('/__/firebase/init.json', { cache: 'no-store' });
      if (!res.ok) return false;
      const cfg = (await res.json()) as FirebaseWebConfig;
      return initFirebaseWithConfig(cfg);
    } catch {
      return false;
    } finally {
      if (!isFirebaseConfigured) {
        initPromise = null;
      }
    }
  })();

  return initPromise;
}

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
  await ensureFirebaseInitialized();
  if (!auth) return null;
  try {
    await getRedirectResult(auth);
    return null;
  } catch (err) {
    return formatAuthError(err);
  }
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  if (auth) {
    return onAuthStateChanged(auth, callback);
  }

  let disposed = false;
  let innerUnsub: (() => void) | null = null;

  void ensureFirebaseInitialized().then((ok) => {
    if (disposed) return;
    if (!ok || !auth) {
      callback(null);
      return;
    }
    innerUnsub = onAuthStateChanged(auth, callback);
  });

  return () => {
    disposed = true;
    innerUnsub?.();
  };
}

export async function signInWithGoogle(): Promise<User | null> {
  await ensureFirebaseInitialized();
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
