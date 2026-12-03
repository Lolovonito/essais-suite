import React from 'react';
import { Check, Crown, ShieldAlert, Sparkles } from 'lucide-react';
import {
  type LicensePermissions,
  type LicensePreset,
  type LicenseState,
  PLAN_LIST,
} from '../config/planConfig.ts';

interface PlansViewProps {
  license: LicenseState;
  permissions: LicensePermissions;
  onSelectPreset: (preset: LicensePreset) => void;
}

const PRESET_OPTIONS: Array<{ id: LicensePreset; label: string }> = [
  { id: 'demo', label: 'Modo Demo (Premium)' },
  { id: 'free', label: 'Gratuito (solo Ensayo)' },
  { id: 'basic', label: 'Plan Básico' },
  { id: 'premium', label: 'Plan Premium' },
  { id: 'expired', label: 'Licencia vencida' },
];

export const PlansView: React.FC<PlansViewProps> = ({
  license,
  permissions,
  onSelectPreset,
}) => {
  const activePreset: LicensePreset =
    license.status === 'expired'
      ? 'expired'
      : license.status === 'free' || license.tier === 'free'
        ? 'free'
        : license.status === 'demo'
          ? 'demo'
          : license.tier === 'premium'
            ? 'premium'
            : 'basic';

  return (
    <div className="stack-lg institutional-shell">
      <div className="section-intro">
        <div className="row-between wrap-row">
          <h1 className="display-sub">Planes y licencias académicas</h1>
          <span
            className={
              permissions.isReadOnly
                ? 'role-tag tag-curiosity'
                : permissions.canUseAi
                  ? 'role-tag tag-example'
                  : 'role-tag tag-opinion'
            }
          >
            {permissions.badgeLabel}
          </span>
        </div>
        <p className="muted-sm">
          Precios trimestrales transparentes pensados para ciclos escolares y semestres universitarios, con descuento de apertura de -$50 MXN en ambos planes.
        </p>
      </div>

      {permissions.isReadOnly && (
        <div className="editorial-note tone-warning" role="status">
          <ShieldAlert size={16} strokeWidth={1.5} className="editorial-note-icon" aria-hidden="true" />
          <span>{permissions.restrictionReason}</span>
        </div>
      )}

      <div className="two-col-spacious">
        {PLAN_LIST.map((plan) => {
          const isCurrent =
            license.status !== 'expired' &&
            ((license.status === 'demo' && plan.id === 'premium') ||
              (license.status === 'active' && license.tier === plan.id));

          return (
            <article
              key={plan.id}
              className={`plan-card ${plan.highlighted ? 'highlighted' : ''}`}
            >
              <div className="row-between wrap-row">
                <div className="row-actions-compact">
                  {plan.highlighted ? (
                    <Crown size={18} strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <Sparkles size={18} strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <h2 className="section-heading">{plan.name}</h2>
                </div>
                <span className="role-tag tag-example">
                  -${plan.openingDiscountMxn} MXN apertura
                </span>
              </div>

              <p className="muted-sm">{plan.tagline}</p>

              <div className="plan-price-row">
                <span className="plan-price-strike mono-num">${plan.regularPriceMxn} MXN</span>
                <strong className="plan-price-current mono-num">${plan.effectivePriceMxn} MXN</strong>
                <span className="muted-xs">{plan.billingCycleLabel}</span>
              </div>

              <ul className="plan-feature-list">
                {plan.features.map((feat) => (
                  <li key={feat}>
                    <Check size={15} strokeWidth={1.8} aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="plan-card-foot">
                <button
                  type="button"
                  className={plan.highlighted ? 'btn-primary full-w' : 'action-outline full-w'}
                  onClick={() => onSelectPreset(plan.id)}
                >
                  {isCurrent ? 'Plan activo en prueba' : `Probar ${plan.name}`}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="surface-well stack-sm" aria-label="Simulador de licencia en modo demostración">
        <div className="stack-xs">
          <h2 className="section-heading">Simulador de estados de licencia (Demo local)</h2>
          <p className="muted-sm">
            Alterna entre Demo, Básico, Premium o Licencia vencida para verificar permisos de IA y el modo de solo lectura con exportación preservada.
          </p>
        </div>
        <div className="chip-row" role="radiogroup" aria-label="Simular estado de licencia">
          {PRESET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={activePreset === opt.id}
              className={`chip-option ${activePreset === opt.id ? 'active' : ''}`}
              onClick={() => onSelectPreset(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
