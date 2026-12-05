import React, { useState } from 'react';
import {
  AlertTriangle,
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AtSign,
  Bold,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  History,
  ImagePlus,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minus,
  Network,
  PanelLeft,
  PanelRight,
  Plus,
  Quote,
  Redo2,
  RemoveFormatting,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Square,
  Strikethrough,
  Undo2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { formatNarrativeCitation, formatParentheticalCitation } from '../../core/apa.ts';
import type { EditorFormatAction, WritingStyleReport } from '../../core/editorTools.ts';
import type {
  AcademicSource,
  ComposeWritingMode,
  EssayVersionEntry,
} from '../../core/types.ts';
import { CONNECTOR_GROUPS } from '../../core/writingToolkit.ts';
import { AnchoredPopover } from '../ui/AnchoredPopover.tsx';

export type { ComposeWritingMode };
export type ComposeFontKey = 'garamond' | 'times' | 'georgia' | 'sans';
export type ComposeLineHeight = 1.45 | 1.7 | 2.0;
export type ComposeAlign = 'left' | 'justify' | 'center';
export type ComposePageMode = 'page' | 'pageless';

export interface ComposeViewPrefs {
  font: ComposeFontKey;
  fontSizePt: number;
  lineHeight: ComposeLineHeight;
  align: ComposeAlign;
  apaIndent: boolean;
  pageMode: ComposePageMode;
  zoom: number;
}

export const DEFAULT_COMPOSE_PREFS: ComposeViewPrefs = {
  font: 'garamond',
  fontSizePt: 13,
  lineHeight: 1.7,
  align: 'left',
  apaIndent: false,
  pageMode: 'page',
  zoom: 1,
};

interface ComposeRibbonProps {
  prefs: ComposeViewPrefs;
  onChangePrefs: (updater: (prev: ComposeViewPrefs) => ComposeViewPrefs) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onFormat: (action: EditorFormatAction) => void;
  sources: AcademicSource[];
  onInsertConnector: (phrase: string) => void;
  onInsertCitation: (src: AcademicSource, style: 'narrativa' | 'parentetica') => void;
  onOpenDiagrams: () => void;
  onTriggerImageUpload?: () => void;
  uploadingImage?: boolean;
  showFindBar: boolean;
  onToggleFindBar: () => void;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
  activeBlockLabel: string;
  activeBlockHasText: boolean;
  styleReport: WritingStyleReport;
  onApplyClicheFix: (matchedText: string, replacement: string) => void;
  showLeftPane: boolean;
  showRightPane: boolean;
  onToggleLeftPane: () => void;
  onToggleRightPane: () => void;
  focusWriteMode: boolean;
  onToggleFocusMode: () => void;
  composeMode: ComposeWritingMode;
  onChangeComposeMode: (mode: ComposeWritingMode) => void;
  showCoverPreview: boolean;
  onFillCoverFromProfile: () => void;
  onManualSave?: () => void;
  savingManual?: boolean;
  lastSavedTimeLabel?: string | null;
  versionHistory?: EssayVersionEntry[];
  onRestoreVersion?: (versionId: string) => void;
  isReadOnly?: boolean;
}

function formatVersionTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const ComposeRibbon: React.FC<ComposeRibbonProps> = ({
  prefs,
  onChangePrefs,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onFormat,
  sources,
  onInsertConnector,
  onInsertCitation,
  onOpenDiagrams,
  onTriggerImageUpload,
  uploadingImage = false,
  showFindBar,
  onToggleFindBar,
  isSpeaking,
  onToggleSpeak,
  activeBlockLabel,
  activeBlockHasText,
  styleReport,
  onApplyClicheFix,
  showLeftPane,
  showRightPane,
  onToggleLeftPane,
  onToggleRightPane,
  focusWriteMode,
  onToggleFocusMode,
  composeMode,
  onChangeComposeMode,
  showCoverPreview,
  onFillCoverFromProfile,
  onManualSave,
  savingManual = false,
  lastSavedTimeLabel = null,
  versionHistory = [],
  onRestoreVersion,
  isReadOnly = false,
}) => {
  const [openMenu, setOpenMenu] = useState<'connectors' | 'cite' | 'style' | 'versions' | null>(null);
  const [caseIndex, setCaseIndex] = useState(0);

  const cycleCase = () => {
    const actions: EditorFormatAction[] = ['sentencecase', 'uppercase', 'lowercase'];
    onFormat(actions[caseIndex % actions.length]);
    setCaseIndex((i) => (i + 1) % actions.length);
  };

  const styleAlertCount =
    styleReport.cliches.length + styleReport.repeatedWords.length + styleReport.longSentences.length;

  return (
    <div
      className="compose-ribbon no-print"
      role="toolbar"
      aria-label="Barra de herramientas de escritura y formato"
    >
      {/* 1. Guardado, Versiones e Historial */}
      <div className="ribbon-group" role="group" aria-label="Guardado y versiones">
        {onManualSave && (
          <button
            type="button"
            className="ribbon-btn with-label tone-accent"
            disabled={isReadOnly || savingManual}
            onClick={onManualSave}
            title="Guardar inmediatamente en IndexedDB y crear instantánea de versión (Ctrl+S)"
            aria-label="Guardar versión ahora"
          >
            <Save size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>{savingManual ? 'Guardando…' : 'Guardar'}</span>
          </button>
        )}

        {lastSavedTimeLabel && (
          <span className="ribbon-saved-stamp mono-num" role="status" aria-live="polite">
            Guardado · {lastSavedTimeLabel}
          </span>
        )}

        <AnchoredPopover
          open={openMenu === 'versions'}
          onClose={() => setOpenMenu(null)}
          ariaLabel="Historial de versiones guardadas"
          trigger={
            <button
              type="button"
              className={`ribbon-btn with-label ${openMenu === 'versions' ? 'active' : ''}`}
              aria-expanded={openMenu === 'versions'}
              onClick={() => setOpenMenu((m) => (m === 'versions' ? null : 'versions'))}
              title="Ver y restaurar versiones anteriores del manuscrito"
            >
              <History size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Versiones</span>
              {versionHistory.length > 0 && (
                <span className="ribbon-count-badge mono-num">{versionHistory.length}</span>
              )}
            </button>
          }
        >
          <div className="version-history-popover">
            <span className="popover-heading">
              Versiones guardadas ({versionHistory.length}/15)
            </span>
            {versionHistory.length === 0 ? (
              <p className="muted-xs">
                Aún no hay instantáneas. Pulsa <strong>Guardar</strong> para crear un punto de
                restauración seguro.
              </p>
            ) : (
              <>
                <p className="muted-xs">
                  Al restaurar se guarda primero un respaldo automático de tu texto actual.
                </p>
                <div className="version-history-list">
                  {versionHistory.map((ver) => (
                    <div key={ver.id} className="version-history-item">
                      <div className="version-history-meta">
                        <strong className="version-history-label">{ver.label}</strong>
                        <span className="muted-xs mono-num">
                          {formatVersionTimestamp(ver.savedAt)} · {ver.wordCount} pal.
                        </span>
                      </div>
                      {!isReadOnly && onRestoreVersion && (
                        <button
                          type="button"
                          className="action-outline sm"
                          onClick={() => {
                            onRestoreVersion(ver.id);
                            setOpenMenu(null);
                          }}
                        >
                          <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" /> Restaurar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </AnchoredPopover>

        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly || !canUndo}
          onClick={onUndo}
          title="Deshacer (Ctrl+Z)"
          aria-label="Deshacer"
        >
          <Undo2 size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly || !canRedo}
          onClick={onRedo}
          title="Rehacer (Ctrl+Y)"
          aria-label="Rehacer"
        >
          <Redo2 size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>

      {/* 2. Estilo, Fuente y Tamaño */}
      <div className="ribbon-group" role="group" aria-label="Tipografía y estilo">
        <select
          className="ribbon-select"
          aria-label="Aplicar estilo de bloque"
          disabled={isReadOnly}
          value="normal"
          onChange={(e) => {
            const val = e.target.value;
            if (val === 'h2' || val === 'h3' || val === 'quote' || val === 'clear') {
              onFormat(val);
            }
          }}
        >
          <option value="normal">Texto normal</option>
          <option value="h2">Subtítulo H2</option>
          <option value="h3">Subapartado H3</option>
          <option value="quote">Cita en bloque</option>
          <option value="clear">Limpiar marcas</option>
        </select>

        <select
          className="ribbon-select"
          aria-label="Tipografía del manuscrito"
          value={prefs.font}
          onChange={(e) =>
            onChangePrefs((p) => ({ ...p, font: e.target.value as ComposeFontKey }))
          }
        >
          <option value="garamond">EB Garamond</option>
          <option value="times">Times New Roman (APA)</option>
          <option value="georgia">Georgia</option>
          <option value="sans">IBM Plex Sans</option>
        </select>

        <div className="ribbon-stepper" aria-label="Tamaño de letra">
          <button
            type="button"
            className="ribbon-btn sm"
            disabled={prefs.fontSizePt <= 10}
            onClick={() =>
              onChangePrefs((p) => ({ ...p, fontSizePt: Math.max(10, p.fontSizePt - 1) }))
            }
            aria-label="Reducir tamaño de fuente"
            title="Reducir letra"
          >
            <Minus size={12} strokeWidth={1.7} aria-hidden="true" />
          </button>
          <span className="ribbon-size-readout mono-num">{prefs.fontSizePt} pt</span>
          <button
            type="button"
            className="ribbon-btn sm"
            disabled={prefs.fontSizePt >= 20}
            onClick={() =>
              onChangePrefs((p) => ({ ...p, fontSizePt: Math.min(20, p.fontSizePt + 1) }))
            }
            aria-label="Aumentar tamaño de fuente"
            title="Aumentar letra"
          >
            <Plus size={12} strokeWidth={1.7} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3. Carácter */}
      <div className="ribbon-group" role="group" aria-label="Formato de texto">
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('bold')}
          title="Negrita (Ctrl+B)"
          aria-label="Negrita"
        >
          <Bold size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('italic')}
          title="Cursiva (Ctrl+I)"
          aria-label="Cursiva"
        >
          <Italic size={14} strokeWidth={1.7} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('strike')}
          title="Tachado (~~texto~~)"
          aria-label="Tachado"
        >
          <Strikethrough size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={cycleCase}
          title="Cambiar mayúsculas / minúsculas en la selección"
          aria-label="Cambiar mayúsculas o minúsculas"
        >
          <span className="ribbon-text-icon">Aa</span>
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('clear')}
          title="Limpiar formato de la selección o línea"
          aria-label="Limpiar formato"
        >
          <RemoveFormatting size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>

      {/* 4. Párrafo y Espaciado APA */}
      <div className="ribbon-group" role="group" aria-label="Alineación y párrafo">
        <button
          type="button"
          className={`ribbon-btn ${prefs.align === 'left' ? 'active' : ''}`}
          aria-pressed={prefs.align === 'left'}
          onClick={() => onChangePrefs((p) => ({ ...p, align: 'left' }))}
          title="Alinear a la izquierda (APA 7)"
          aria-label="Alinear a la izquierda"
        >
          <AlignLeft size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`ribbon-btn ${prefs.align === 'justify' ? 'active' : ''}`}
          aria-pressed={prefs.align === 'justify'}
          onClick={() => onChangePrefs((p) => ({ ...p, align: 'justify' }))}
          title="Justificar texto"
          aria-label="Justificar texto"
        >
          <AlignJustify size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`ribbon-btn ${prefs.align === 'center' ? 'active' : ''}`}
          aria-pressed={prefs.align === 'center'}
          onClick={() => onChangePrefs((p) => ({ ...p, align: 'center' }))}
          title="Centrar"
          aria-label="Centrar"
        >
          <AlignCenter size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>

        <select
          className="ribbon-select compact"
          aria-label="Interlineado"
          title="Interlineado del manuscrito"
          value={prefs.lineHeight}
          onChange={(e) =>
            onChangePrefs((p) => ({
              ...p,
              lineHeight: Number(e.target.value) as ComposeLineHeight,
            }))
          }
        >
          <option value={1.45}>1.15×</option>
          <option value={1.7}>1.5×</option>
          <option value={2.0}>2.0× APA</option>
        </select>

        <button
          type="button"
          className={`ribbon-btn ${prefs.apaIndent ? 'active' : ''}`}
          aria-pressed={prefs.apaIndent}
          onClick={() => onChangePrefs((p) => ({ ...p, apaIndent: !p.apaIndent }))}
          title="Sangría de primera línea APA (1.27 cm)"
          aria-label="Sangría de primera línea APA"
        >
          <IndentIncrease size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('ul')}
          title="Lista con viñetas"
          aria-label="Lista con viñetas"
        >
          <List size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('ol')}
          title="Lista numerada"
          aria-label="Lista numerada"
        >
          <ListOrdered size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ribbon-btn"
          disabled={isReadOnly}
          onClick={() => onFormat('quote')}
          title="Comillas latinas o cita en bloque"
          aria-label="Cita en bloque"
        >
          <Quote size={14} strokeWidth={1.6} aria-hidden="true" />
        </button>
      </div>

      {/* 5. Herramientas Académicas y Revisión en Vivo */}
      <div className="ribbon-group" role="group" aria-label="Herramientas de escritura académica">
        <AnchoredPopover
          open={openMenu === 'connectors'}
          onClose={() => setOpenMenu(null)}
          ariaLabel="Insertar conector textual"
          trigger={
            <button
              type="button"
              className={`ribbon-btn with-label ${openMenu === 'connectors' ? 'active' : ''}`}
              disabled={isReadOnly}
              aria-expanded={openMenu === 'connectors'}
              onClick={() => setOpenMenu((m) => (m === 'connectors' ? null : 'connectors'))}
              title="Insertar conector en el bloque activo"
            >
              <Link2 size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Conectores</span>
            </button>
          }
        >
          <span className="popover-heading">Insertar conector en «{activeBlockLabel}»:</span>
          {CONNECTOR_GROUPS.map((grp) => (
            <div key={grp.id} className="popover-group">
              <strong className="popover-group-title">{grp.label}</strong>
              <div className="popover-btn-list">
                {grp.items.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    className="popover-option"
                    onClick={() => {
                      onInsertConnector(phrase);
                      setOpenMenu(null);
                    }}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </AnchoredPopover>

        <AnchoredPopover
          open={openMenu === 'cite'}
          onClose={() => setOpenMenu(null)}
          ariaLabel="Insertar cita APA 7"
          trigger={
            <button
              type="button"
              className={`ribbon-btn with-label tone-accent ${openMenu === 'cite' ? 'active' : ''}`}
              disabled={isReadOnly}
              aria-expanded={openMenu === 'cite'}
              onClick={() => setOpenMenu((m) => (m === 'cite' ? null : 'cite'))}
              title="Insertar cita APA 7 en el bloque activo (atajo @)"
            >
              <AtSign size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Citar APA</span>
            </button>
          }
        >
          <span className="popover-heading">Citar en «{activeBlockLabel}» (atajo @):</span>
          {sources.length === 0 ? (
            <p className="muted-xs">Aún no guardas lecturas. Agrégalas en la Etapa II.</p>
          ) : (
            sources.map((src) => (
              <div key={src.id} className="popover-group">
                <strong className="popover-group-title">{src.title}</strong>
                <div className="popover-btn-list">
                  <button
                    type="button"
                    className="popover-option"
                    onClick={() => {
                      onInsertCitation(src, 'narrativa');
                      setOpenMenu(null);
                    }}
                  >
                    Narrativa: <strong>{formatNarrativeCitation(src)}</strong>
                  </button>
                  <button
                    type="button"
                    className="popover-option"
                    onClick={() => {
                      onInsertCitation(src, 'parentetica');
                      setOpenMenu(null);
                    }}
                  >
                    Parentética: <strong>{formatParentheticalCitation(src)}</strong>
                  </button>
                </div>
              </div>
            ))
          )}
        </AnchoredPopover>

        <button
          type="button"
          className={`ribbon-btn with-label ${showCoverPreview ? 'active' : ''}`}
          disabled={isReadOnly}
          onClick={onFillCoverFromProfile}
          title="Rellenar portada APA con los datos de tu perfil y el título del ensayo"
        >
          <UserCheck size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>Portada</span>
        </button>

        <button
          type="button"
          className="ribbon-btn with-label"
          disabled={isReadOnly || uploadingImage || !onTriggerImageUpload}
          onClick={onTriggerImageUpload}
          title="Subir imagen o figura y configurar su distribución en la hoja"
        >
          <ImagePlus size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>{uploadingImage ? 'Subiendo…' : 'Imagen'}</span>
        </button>

        <button
          type="button"
          className="ribbon-btn with-label"
          onClick={onOpenDiagrams}
          title="Insertar figuras Mermaid y tablas APA 7"
        >
          <Network size={14} strokeWidth={1.5} aria-hidden="true" />
          <span>Figuras / Tablas</span>
        </button>

        <button
          type="button"
          className={`ribbon-btn with-label ${showFindBar ? 'active' : ''}`}
          aria-pressed={showFindBar}
          onClick={onToggleFindBar}
          title="Buscar y reemplazar en todo el documento (Ctrl+H)"
        >
          <Search size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>Buscar</span>
        </button>

        <button
          type="button"
          className={`ribbon-btn with-label ${isSpeaking ? 'active' : ''}`}
          aria-pressed={isSpeaking}
          onClick={onToggleSpeak}
          title={isSpeaking ? 'Detener lectura en voz alta' : 'Escuchar bloque activo en voz alta'}
        >
          {isSpeaking ? (
            <Square size={12} strokeWidth={1.8} aria-hidden="true" />
          ) : (
            <Volume2 size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
          <span>{isSpeaking ? 'Detener' : 'Voz alta'}</span>
        </button>

        <AnchoredPopover
          open={openMenu === 'style'}
          onClose={() => setOpenMenu(null)}
          ariaLabel="Asistente de estilo del bloque activo"
          trigger={
            <button
              type="button"
              className={`ribbon-btn with-label ${openMenu === 'style' ? 'active' : ''}`}
              aria-expanded={openMenu === 'style'}
              onClick={() => setOpenMenu((m) => (m === 'style' ? null : 'style'))}
              title="Revisar clichés, muletillas, repeticiones y oraciones largas"
            >
              <Sparkles size={14} strokeWidth={1.6} aria-hidden="true" />
              <span>Estilo</span>
              {activeBlockHasText && styleAlertCount > 0 && (
                <span className="ribbon-count-badge mono-num">{styleAlertCount}</span>
              )}
            </button>
          }
        >
          <div className="style-assistant-popover">
            <span className="popover-heading">
              Revisión en vivo · {activeBlockLabel}
            </span>
            {!activeBlockHasText ? (
              <p className="muted-xs">
                Empieza a escribir en este bloque para revisar repeticiones, muletillas y ritmo de
                oraciones.
              </p>
            ) : styleAlertCount === 0 ? (
              <div className="style-clean-note">
                <CheckCircle2 size={15} strokeWidth={1.6} aria-hidden="true" />
                <span>
                  Sin clichés ni repeticiones excesivas ({styleReport.wordCount} pal. ·{' '}
                  {styleReport.sentenceCount} oraciones).
                </span>
              </div>
            ) : (
              <>
                {styleReport.cliches.length > 0 && (
                  <div className="popover-group">
                    <strong className="popover-group-title">
                      Muletillas o clichés ({styleReport.cliches.length})
                    </strong>
                    <div className="popover-btn-list">
                      {styleReport.cliches.slice(0, 4).map((cliche) => (
                        <div key={cliche.id} className="style-alert-row">
                          <div className="style-alert-copy">
                            <strong>«{cliche.matchedText}»</strong>
                            <span className="muted-xs">{cliche.suggestion}</span>
                          </div>
                          {!isReadOnly && (
                            <button
                              type="button"
                              className="action-outline sm"
                              onClick={() =>
                                onApplyClicheFix(cliche.matchedText, cliche.replacement)
                              }
                            >
                              {cliche.replacement ? `Usar «${cliche.replacement}»` : 'Quitar'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {styleReport.repeatedWords.length > 0 && (
                  <div className="popover-group">
                    <strong className="popover-group-title">Palabras repetidas en el bloque</strong>
                    <div className="style-chip-row">
                      {styleReport.repeatedWords.map((rw) => (
                        <span key={rw.word} className="style-repeat-chip mono-num">
                          {rw.word} ×{rw.count}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {styleReport.longSentences.length > 0 && (
                  <div className="popover-group">
                    <strong className="popover-group-title">
                      Oraciones muy largas (&gt;35 pal.)
                    </strong>
                    {styleReport.longSentences.map((ls, idx) => (
                      <div key={idx} className="style-long-item">
                        <AlertTriangle size={13} strokeWidth={1.7} aria-hidden="true" />
                        <span>
                          <strong className="mono-num">{ls.words} pal.:</strong> {ls.snippet}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </AnchoredPopover>
      </div>

      {/* 6. Paneles y Vista de Página */}
      <div className="ribbon-group ribbon-group-end" role="group" aria-label="Paneles y vista">
        <div
          className="seg-group ribbon-mode-seg"
          role="tablist"
          aria-label="Modo de escritura"
          title="Alterna entre composición guiada por apartados y escritura libre continua"
        >
          <button
            type="button"
            role="tab"
            aria-selected={composeMode === 'guided'}
            className={composeMode === 'guided' ? 'seg-tab active' : 'seg-tab'}
            onClick={() => onChangeComposeMode('guided')}
          >
            Guiada
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={composeMode === 'free'}
            className={composeMode === 'free' ? 'seg-tab active' : 'seg-tab'}
            onClick={() => onChangeComposeMode('free')}
          >
            Escritura libre
          </button>
        </div>

        <button
          type="button"
          className={`ribbon-btn with-label ${showLeftPane && !focusWriteMode ? 'active' : ''}`}
          aria-pressed={showLeftPane && !focusWriteMode}
          onClick={onToggleLeftPane}
          title="Mostrar u ocultar panel izquierdo (Esquema y Fichero)"
        >
          <PanelLeft size={14} strokeWidth={1.6} aria-hidden="true" />
          <span className="hide-compact">Panel izq.</span>
        </button>

        <button
          type="button"
          className={`ribbon-btn with-label ${showRightPane && !focusWriteMode ? 'active' : ''}`}
          aria-pressed={showRightPane && !focusWriteMode}
          onClick={onToggleRightPane}
          title="Mostrar u ocultar panel derecho (Mapa lógico)"
        >
          <PanelRight size={14} strokeWidth={1.6} aria-hidden="true" />
          <span className="hide-compact">Mapa</span>
        </button>

        <button
          type="button"
          className={`ribbon-btn with-label ${prefs.pageMode === 'pageless' ? 'active' : ''}`}
          aria-pressed={prefs.pageMode === 'pageless'}
          onClick={() =>
            onChangePrefs((p) => ({
              ...p,
              pageMode: p.pageMode === 'page' ? 'pageless' : 'page',
            }))
          }
          title={
            prefs.pageMode === 'page'
              ? 'Cambiar a ancho completo sin márgenes de hoja'
              : 'Cambiar a vista Hoja Carta APA'
          }
        >
          {prefs.pageMode === 'page' ? (
            <Maximize2 size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <FileText size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
          <span className="hide-compact">
            {prefs.pageMode === 'page' ? 'Ancho total' : 'Hoja Carta'}
          </span>
        </button>

        <button
          type="button"
          className={`ribbon-btn with-label ${focusWriteMode ? 'active' : ''}`}
          aria-pressed={focusWriteMode}
          onClick={onToggleFocusMode}
          title="Ocultar todos los paneles para escribir sin distracciones"
        >
          {focusWriteMode ? (
            <Eye size={14} strokeWidth={1.6} aria-hidden="true" />
          ) : (
            <EyeOff size={14} strokeWidth={1.6} aria-hidden="true" />
          )}
          <span className="hide-compact">{focusWriteMode ? 'Ver paneles' : 'Enfoque'}</span>
        </button>
      </div>
    </div>
  );
};
