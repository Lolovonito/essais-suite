import React from 'react';
import { Feather } from 'lucide-react';
import type { HubSection } from '../core/types.ts';

interface SiteFooterProps {
  onNavigate: (section: HubSection) => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ onNavigate }) => {
  return (
    <footer className="site-footer no-print" aria-label="Pie de página institucional">
      <div className="site-footer-inner">
        <div className="site-footer-brand">
          <div className="row-actions-compact">
            <span className="brand-seal is-guest sm" aria-hidden="true">
              <Feather size={13} strokeWidth={1.6} />
            </span>
            <span className="brand-wordmark">Essais</span>
          </div>
          <p className="muted-sm">
            Estudio académico sin conexión y con sincronización opcional en nube para investigar fuentes reales, estructurar argumentos y redactar con voz propia bajo norma APA 7.
          </p>
        </div>

        <nav className="site-footer-col" aria-label="Recursos de la plataforma">
          <span className="footer-col-title">Plataforma</span>
          <button type="button" className="footer-link" onClick={() => onNavigate('inicio')}>
            Mis documentos
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('explorar')}>
            Explorar biblioteca pública
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('ejemplos')}>
            Ejemplos y plantillas
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('guia')}>
            Guía de escritura
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('planes')}>
            Planes y licencias
          </button>
        </nav>

        <nav className="site-footer-col" aria-label="Información institucional">
          <span className="footer-col-title">Institucional</span>
          <button type="button" className="footer-link" onClick={() => onNavigate('nosotros')}>
            Nosotros
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('soporte')}>
            Soporte
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('contacto')}>
            Contacto
          </button>
        </nav>

        <nav className="site-footer-col" aria-label="Aviso legal y privacidad">
          <span className="footer-col-title">Legal</span>
          <button type="button" className="footer-link" onClick={() => onNavigate('terminos')}>
            Términos y condiciones
          </button>
          <button type="button" className="footer-link" onClick={() => onNavigate('privacidad')}>
            Política de privacidad
          </button>
        </nav>
      </div>

      <div className="site-footer-base">
        <span className="muted-xs">
          Essais · Aplicación web progresiva y escritorio local (PWA + Tauri v2)
        </span>
      </div>
    </footer>
  );
};
