import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import {
  registerAiPrivacyConsentRequester,
  type AiPrivacyConsentInfo,
} from '../services/ai/aiClient.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';

export const AiPrivacyConsentDialog: React.FC = () => {
  const [pendingInfo, setPendingInfo] = useState<AiPrivacyConsentInfo | null>(null);
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  useEffect(() => {
    const unregister = registerAiPrivacyConsentRequester((info) => {
      return new Promise<boolean>((resolve) => {
        resolverRef.current = resolve;
        setPendingInfo(info);
      });
    });

    return () => {
      unregister();
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
    };
  }, []);

  const settle = (accepted: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setPendingInfo(null);
    resolve?.(accepted);
  };

  return (
    <ModalDialog
      open={Boolean(pendingInfo)}
      label="Aviso de privacidad antes de usar IA externa"
      onClose={() => settle(false)}
    >
      <div className="dialog-surface stack-md">
        <div className="row-between">
          <div className="row-actions-compact">
            <ShieldAlert size={18} strokeWidth={1.6} aria-hidden="true" />
            <h2 className="dialog-title">Aviso de privacidad para IA externa</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Cerrar aviso"
            onClick={() => settle(false)}
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <p className="muted-sm">
          Antes de enviar texto fuera de tu dispositivo, confirma que deseas usar el asistente de IA
          con la configuración actual:
        </p>

        <ul className="guide-list">
          <li>
            <strong>Proveedor configurado:</strong> El fragmento de tu texto se enviará a{' '}
            <strong>{pendingInfo?.providerName ?? 'tu proveedor de IA'}</strong>{' '}
            {pendingInfo?.model ? (
              <>
                (modelo <span className="mono-num">{pendingInfo.model}</span>)
              </>
            ) : null}
            .
          </li>
          <li>
            <strong>Modelos gratuitos (<code>:free</code>) de terceros:</strong> Los modelos
            gratuitos externos pueden registrar o utilizar los fragmentos enviados para evaluar o
            mejorar sus servicios. Evita incluir datos personales o confidenciales.
          </li>
          <li>
            <strong>Modo local sin IA disponible siempre:</strong> Si prefieres no enviar texto a
            servicios externos, puedes cancelar y seguir usando todas las herramientas deterministas
            de Essais (auditor local, citas huérfanas APA 7, exportación Word/PDF y respaldos
            heurísticos locales).
          </li>
        </ul>

        <div className="row-end wrap-row">
          <button
            type="button"
            className="action-outline sm"
            onClick={() => settle(false)}
          >
            Cancelar y seguir en modo local
          </button>
          <button
            type="button"
            className="btn-primary sm"
            onClick={() => settle(true)}
          >
            Aceptar y enviar fragmento
          </button>
        </div>
      </div>
    </ModalDialog>
  );
};
