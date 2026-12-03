import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Lightbulb, X } from 'lucide-react';
import { ENCARTA_GUIDE_CARDS } from '../core/writingToolkit.ts';
import { ModalDialog } from './ui/ModalDialog.tsx';
import { StudioIcon } from './ui/StudioIcon.tsx';

export const GuideSectionView: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const total = ENCARTA_GUIDE_CARDS.length;
  const activeCard = activeIndex !== null ? ENCARTA_GUIDE_CARDS[activeIndex] ?? null : null;

  useEffect(() => {
    if (activeIndex === null) return;
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activeIndex]);

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActiveIndex((prev) => (prev !== null && prev < total - 1 ? prev + 1 : prev));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, total]);

  const handleClose = () => setActiveIndex(null);

  return (
    <div className="hub-body guide-view">
      <div className="section-intro">
        <h1 className="display-sub">Guía del ensayista</h1>
        <p className="muted-sm">
          Ocho referencias prácticas sobre la historia del ensayo, las 7 etapas, las fuentes informativas, las normas APA 7 y las herramientas de Essais. Selecciona cualquier apartado para leerlo completo.
        </p>
      </div>

      <div className="guide-cards-grid" role="list" aria-label="Apartados de la guía del ensayista">
        {ENCARTA_GUIDE_CARDS.map((card, index) => {
          const orderLabel = String(index + 1).padStart(2, '0');
          return (
            <div key={card.id} role="listitem" className="guide-card-item">
              <button
                type="button"
                className="guide-card-btn"
                aria-haspopup="dialog"
                onClick={() => setActiveIndex(index)}
              >
                <span className="guide-card-top">
                  <span className="guide-card-icon" aria-hidden="true">
                    <StudioIcon name={card.iconKey} size={18} />
                  </span>
                  <span className="guide-card-meta">
                    <span className="guide-card-subtitle">{card.subtitle}</span>
                    <span className="guide-card-index mono-num" aria-hidden="true">
                      {orderLabel}
                    </span>
                  </span>
                </span>

                <span className="guide-card-title">{card.title}</span>
                <span className="guide-card-summary">{card.summary}</span>

                <span className="guide-card-bullets">
                  {card.bullets.map((bullet) => (
                    <span key={bullet} className="guide-card-bullet">
                      <span className="guide-card-dot" aria-hidden="true" />
                      <span>{bullet}</span>
                    </span>
                  ))}
                </span>

                <span className="guide-card-footer">
                  <span className="guide-card-cta">
                    <BookOpen size={14} strokeWidth={1.6} aria-hidden="true" />
                    <span>Leer guía completa</span>
                  </span>
                  <ChevronRight size={15} strokeWidth={1.7} className="guide-card-chevron" aria-hidden="true" />
                </span>
              </button>
            </div>
          );
        })}
      </div>

      <ModalDialog
        open={activeCard !== null}
        label={activeCard ? activeCard.title : 'Guía del ensayista'}
        className="guide-modal-dialog"
        onClose={handleClose}
      >
        {activeCard && activeIndex !== null && (
          <div className="guide-modal-surface">
            <header className="guide-modal-header">
              <div className="guide-modal-header-main">
                <div className="guide-modal-icon" aria-hidden="true">
                  <StudioIcon name={activeCard.iconKey} size={22} />
                </div>
                <div className="guide-modal-titles">
                  <div className="guide-modal-kicker">
                    <span className="guide-modal-subtitle">{activeCard.subtitle}</span>
                    <span className="guide-modal-step mono-num">
                      Apartado {activeIndex + 1} de {total}
                    </span>
                  </div>
                  <h2 className="guide-modal-title">{activeCard.title}</h2>
                </div>
              </div>
              <button
                type="button"
                className="icon-action"
                onClick={handleClose}
                aria-label="Cerrar guía"
                title="Cerrar"
              >
                <X size={18} strokeWidth={1.7} aria-hidden="true" />
              </button>
            </header>

            <div ref={bodyRef} className="guide-modal-body" tabIndex={0}>
              <p className="guide-modal-lead">{activeCard.lead}</p>

              <div className="guide-modal-sections">
                {activeCard.sections.map((section) => (
                  <section key={section.heading} className="guide-modal-section">
                    <h3 className="guide-modal-section-heading">{section.heading}</h3>
                    <p className="guide-modal-section-body">{section.body}</p>
                    {section.items && section.items.length > 0 && (
                      <ul className="guide-modal-list">
                        {section.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </section>
                ))}
              </div>

              <aside className="guide-modal-takeaway" aria-label="Clave práctica">
                <span className="guide-modal-takeaway-icon" aria-hidden="true">
                  <Lightbulb size={18} strokeWidth={1.65} />
                </span>
                <div className="guide-modal-takeaway-content">
                  <span className="guide-modal-takeaway-label">Clave práctica</span>
                  <p className="guide-modal-takeaway-text">{activeCard.takeaway}</p>
                </div>
              </aside>
            </div>

            <footer className="guide-modal-footer">
              <div className="guide-modal-nav">
                <button
                  type="button"
                  className="action-outline sm"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev))}
                >
                  <ChevronLeft size={15} strokeWidth={1.7} aria-hidden="true" />
                  <span>Anterior</span>
                </button>
                <span className="guide-modal-counter mono-num" aria-live="polite">
                  {activeIndex + 1} / {total}
                </span>
                <button
                  type="button"
                  className="action-outline sm"
                  disabled={activeIndex === total - 1}
                  onClick={() =>
                    setActiveIndex((prev) => (prev !== null && prev < total - 1 ? prev + 1 : prev))
                  }
                >
                  <span>Siguiente</span>
                  <ChevronRight size={15} strokeWidth={1.7} aria-hidden="true" />
                </button>
              </div>
              <button type="button" className="btn-primary sm" onClick={handleClose}>
                Cerrar
              </button>
            </footer>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};
