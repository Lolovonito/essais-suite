import React, { useEffect, useState } from 'react';
import { AlertTriangle, Feather, X } from 'lucide-react';
import {
  consumeRedirectAuthError,
  ensureFirebaseInitialized,
  formatAuthError,
  isFirebaseConfigured,
  signInWithGoogle,
} from '../services/firebase.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';

interface AuthGateProps {
  open: boolean;
  reason?: string | null;
  onClose: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ open, reason, onClose }) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(isFirebaseConfigured);
  const [checkingConfig, setCheckingConfig] = useState(!isFirebaseConfigured);

  useEffect(() => {
    let active = true;
    if (!firebaseReady) {
      void ensureFirebaseInitialized().then((ok) => {
        if (!active) return;
        setFirebaseReady(ok);
        setCheckingConfig(false);
      });
    }
    consumeRedirectAuthError().then((msg) => {
      if (active && msg) setError(msg);
    });
    return () => {
      active = false;
    };
  }, [firebaseReady]);

  useEffect(() => {
    if (open) setError(null);
  }, [open]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const user = await signInWithGoogle();
      if (user) {
        onClose();
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog open={open} label="Iniciar sesión con Google" onClose={onClose}>
      <div className="auth-card auth-modal-card">
        <div className="auth-plate" aria-hidden="true">
          <img
            src="/atelier-plate.jpg"
            alt="Cuaderno abierto en papel lino con compás de latón, estilográfica azul Prusia y hoja prensada de ginkgo"
            width={1376}
            height={768}
          />
        </div>

        <section className="auth-body">
          <div className="row-between">
            <div className="brand-lockup">
              <div className="brand-seal" aria-hidden="true">
                <Feather size={15} strokeWidth={1.6} />
              </div>
              <div className="brand-copy">
                <span className="brand-wordmark">Essais</span>
                <span className="brand-meta">Cuenta en la nube (.essai)</span>
              </div>
            </div>
            <button
              type="button"
              className="icon-action sm"
              onClick={onClose}
              aria-label="Cerrar ventana de acceso"
            >
              <X size={16} strokeWidth={1.6} aria-hidden="true" />
            </button>
          </div>

          <div className="stack-sm">
            <h2 className="display-sub">Guarda hasta 10 ensayos en tu cuenta</h2>
            <p className="muted-sm">
              {reason ||
                'Sin iniciar sesión puedes guardar hasta 2 ensayos locales. Con Google sincronizas hasta 10 archivos .essai entre PC y móvil, con imágenes comprimidas automáticamente.'}
            </p>
          </div>

          {checkingConfig ? (
            <p className="muted-sm">Conectando con Firebase…</p>
          ) : !firebaseReady ? (
            <div className="editorial-note tone-warning" role="alert">
              <AlertTriangle size={16} strokeWidth={1.6} aria-hidden="true" />
              <span>
                Falta configurar las variables <code>VITE_FIREBASE_*</code> en <code>.env.local</code>.
              </span>
            </div>
          ) : (
            <div className="stack-sm">
              <button
                type="button"
                className="btn-primary auth-google-btn"
                disabled={submitting}
                onClick={handleGoogleSignIn}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.3-1 2.4-2.1 3.1v2.6h3.4c2-1.8 3-4.5 3-7.6Z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 22c2.8 0 5.1-.9 6.8-2.5l-3.4-2.6c-.9.6-2.1 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2H2.8v2.7C4.5 19.8 8 22 12 22Z"
                  />
                  <path
                    fill="currentColor"
                    d="M6.3 13.7c-.2-.6-.3-1.2-.3-1.7s.1-1.2.3-1.7V7.6H2.8C2.1 9 1.8 10.5 1.8 12s.4 3 1 4.4l3.5-2.7Z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 6.1c1.5 0 2.9.5 3.9 1.5l2.9-2.9C17.1 3.1 14.8 2 12 2 8 2 4.5 4.2 2.8 7.6l3.5 2.7C7.1 7.9 9.4 6.1 12 6.1Z"
                  />
                </svg>
                <span>{submitting ? 'Abriendo Google…' : 'Continuar con Google'}</span>
              </button>

              {error && (
                <div className="editorial-note tone-warning" role="alert">
                  <AlertTriangle size={16} strokeWidth={1.6} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
            </div>
          )}

          <p className="muted-xs">
            Solo se almacena tu archivo ligero <code>.essai</code> en Firestore; los PDF y Word (.docx) se generan al vuelo en tu dispositivo.
          </p>
        </section>
      </div>
    </ModalDialog>
  );
};
