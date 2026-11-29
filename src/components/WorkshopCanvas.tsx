import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  HelpCircle,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  countWords,
  formatNarrativeCitation,
  formatParentheticalCitation,
  formatShortSourceBadge,
} from '../core/apa';
import {
  AcademicSource,
  DiagnosticReport,
  EssayProject,
  FacetBlock,
  FacetKind,
  StageId,
  StudioCard,
} from '../core/types';
import { CONNECTOR_GROUPS, insertAtCursor } from '../core/writingToolkit.ts';
import { LogicMirrorPanel } from './LogicMirrorPanel.tsx';
import { ManuscriptPreview } from './ManuscriptPreview.tsx';
import { ResearchPanel } from './ResearchPanel.tsx';

interface WorkshopCanvasProps {
  stage: StageId;
  project: EssayProject;
  diagnostics: DiagnosticReport;
  focusedBlockId: string | null;
  onFocusBlock: (id: string | null) => void;
  onGoToStage: (stage: StageId, blockId?: string) => void;
  onChangeProject: (updater: (prev: EssayProject) => EssayProject) => void;
  onSaveSource: (src: AcademicSource) => void;
  onRemoveSource: (id: string) => void;
  onOpenReader: (src: AcademicSource) => void;
  onCreateCard: (card: Omit<StudioCard, 'id'>) => void;
  onUpdateCard: (card: StudioCard) => void;
  onDeleteCard: (id: string) => void;
  onDropCardOnFacet: (facetId: string, cardId: string) => void;
  onInsertCardIntoActive: (card: StudioCard) => void;
  onQuickCite: (src: AcademicSource, style: 'narrativa' | 'parentetica') => void;
}

const STARTER_TOPICS = [
  {
    topic: 'Los videojuegos y la amistad',
    problem: '¿Los videojuegos nos aíslan o nos ayudan a convivir y trabajar en equipo?',
  },
  {
    topic: 'Celulares en la escuela',
    problem: '¿El celular en el salón distrae o puede ser una herramienta útil si aprendemos a usarlo?',
  },
  {
    topic: 'Inteligencia artificial en las tareas',
    problem: '¿Usar IA para hacer tareas nos hace aprender más rápido o nos quita el hábito de pensar?',
  },
  {
    topic: 'Cuidado del agua en mi ciudad',
    problem: '¿Qué cambios pequeños podemos hacer los jóvenes para cuidar el agua todos los días?',
  },
];

const GROUP_META: Array<{ kind: FacetKind; emoji: string; label: string; help: string }> = [
  {
    kind: 'juicio_propio',
    emoji: '💭',
    label: 'Mi opinión',
    help: 'Lo que tú piensas y tus razones propias.',
  },
  {
    kind: 'ejemplo_ilustrativo',
    emoji: '🌟',
    label: 'Ejemplo real',
    help: 'Una historia o caso cotidiano que hace clarísima tu idea.',
  },
  {
    kind: 'confrontacion_autores',
    emoji: '📚',
    label: 'Lo que leí',
    help: 'Datos o ideas de un experto para apoyar o comparar tu postura.',
  },
  {
    kind: 'digresion_reflexiva',
    emoji: '🧭',
    label: 'Dato curioso',
    help: 'Una curiosidad interesante que luego conectas de vuelta al tema.',
  },
];

const STAGE_HEADERS: Record<
  StageId,
  { badge: string; icon: string; title: string; subtitle: string; why: string }
> = {
  1: {
    badge: 'Etapa I de 7 · Selección del tema o problema',
    icon: '🌱',
    title: '¿Sobre qué te gustaría pensar hoy?',
    subtitle:
      'El primer paso es elegir algo que te dé curiosidad y convertirlo en una pregunta interesante para discutir.',
    why: 'Un ensayo no es copiar datos de memoria: nace cuando eliges una pregunta viva sobre la que existen distintas opiniones y decides explorar qué piensas tú.',
  },
  2: {
    badge: 'Etapa II de 7 · Consulta de fuentes (directas e indirectas)',
    icon: '🔎',
    title: 'Investiga y guarda tus mejores hallazgos',
    subtitle:
      'Combina lecturas confiables (fuentes indirectas) con experiencias reales o testimonios (fuentes directas).',
    why: 'Investigar antes de escribir te da argumentos sólidos y evita inventar datos. En Essais solo aparecen artículos académicos verificados en acceso abierto.',
  },
  3: {
    badge: 'Etapa III de 7 · Reconsideración del tema o problema',
    icon: '🧭',
    title: 'Ahora que investigaste, afina tu mirada',
    subtitle:
      'Compara tu duda inicial con lo que descubriste en tus fuentes. ¡Cambiar o precisar tu idea es señal de que aprendiste!',
    why: 'En Lengua y Comunicación III esta etapa es clave: nadie opina igual después de leer evidencias reales. Aquí decides tu pregunta definitiva y tu postura personal.',
  },
  4: {
    badge: 'Etapa IV de 7 · Análisis y organización de las ideas',
    icon: '🧩',
    title: 'Ordena tus fichas y mira nacer tu mapa',
    subtitle:
      'Clasifica lo que juntaste (opiniones, ejemplos, lecturas o curiosidades) y observa cómo se conectan alrededor de tu pregunta.',
    why: 'Organizar tus ideas en un mapa visual antes de redactar elimina el bloqueo frente a la hoja en blanco: verás al instante si te faltan ejemplos o voces distintas.',
  },
  5: {
    badge: 'Etapa V de 7 · Planeación del ensayo',
    icon: '🗺️',
    title: 'Arma el esqueleto de tu ensayo',
    subtitle:
      'Elige el estilo con el que vas a contar tus ideas y decide el orden exacto de tu Inicio, Desarrollo y Cierre.',
    why: 'Planear es como trazar la ruta antes de salir de viaje: sabrás exactamente de qué tratará cada párrafo antes de ponerte a redactar.',
  },
  6: {
    badge: 'Etapa VI de 7 · Composición del ensayo',
    icon: '✍️',
    title: '¡Hora de escribir con tu propia voz!',
    subtitle:
      'Convierte tu esqueleto en párrafos fluidos. Usa tus fichas a la izquierda y mira tu mapa en vivo a la derecha.',
    why: 'Aquí unes tus ideas con lenguaje claro y natural. Recuerda que las citas APA se insertan en un clic y sirven para conversar con otros autores, no para esconder tu voz.',
  },
  7: {
    badge: 'Etapa VII de 7 · Revisión y entrega APA 7',
    icon: '🎓',
    title: 'Revisa, escucha y descarga tu ensayo',
    subtitle:
      'Comprueba que tus ideas se entienden con claridad, escucha cómo suena leído en voz alta y llévatelo listo en formato APA 7.',
    why: 'Revisar y leer en voz alta te ayuda a descubrir repeticiones o frases confusas que a simple vista se escapan. ¡Tu ensayo quedará impecable!',
  },
};

export const WorkshopCanvas: React.FC<WorkshopCanvasProps> = ({
  stage,
  project,
  diagnostics,
  focusedBlockId,
  onFocusBlock,
  onGoToStage,
  onChangeProject,
  onSaveSource,
  onRemoveSource,
  onOpenReader,
  onCreateCard,
  onUpdateCard,
  onDeleteCard,
  onDropCardOnFacet,
  onInsertCardIntoActive,
  onQuickCite,
}) => {
  const [showWhy, setShowWhy] = useState(false);
  const [quickIdeaText, setQuickIdeaText] = useState('');
  const [quickIdeaGroup, setQuickIdeaGroup] = useState<FacetKind>('juicio_propio');
  const [openCiteMenu, setOpenCiteMenu] = useState<string | null>(null);
  const [openConnectorMenu, setOpenConnectorMenu] = useState<string | null>(null);
  const [focusWriteMode, setFocusWriteMode] = useState(false);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);
  const [cursorMap, setCursorMap] = useState<Record<string, { start: number; end: number }>>({});

  const header = STAGE_HEADERS[stage];
  const sourceMap = new Map(project.sources.map((s) => [s.id, s]));
  const cardMap = new Map(project.cards.map((c) => [c.id, c]));

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const fullText = [
      project.meta.title,
      project.intro.content,
      ...project.facets.map((f) => f.content),
      project.conclusion.content,
    ]
      .filter(Boolean)
      .join('. ');
    if (!fullText.trim()) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(fullText);
    utter.lang = 'es-MX';
    utter.rate = speechRate;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
    onChangeProject((p) => ({
      ...p,
      reviewChecks: { ...p.reviewChecks, readAloud: true },
    }));
  };

  const addQuickIdeaCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickIdeaText.trim()) return;
    onCreateCard({
      kind: 'semilla_propia',
      seedType: quickIdeaGroup === 'ejemplo_ilustrativo' ? 'ejemplo' : 'intuicion',
      title: quickIdeaText.trim().slice(0, 52),
      content: quickIdeaText.trim(),
      stance: 'respaldo',
      group: quickIdeaGroup,
    });
    setQuickIdeaText('');
  };

  const syncCardsToOutline = () => {
    onChangeProject((prev) => {
      const existingLinked = new Set(prev.facets.flatMap((f) => f.linkedCardIds));
      const newBlocks: FacetBlock[] = prev.cards
        .filter((c) => !existingLinked.has(c.id))
        .map((c, idx) => ({
          id: `facet-${Date.now()}-${idx}`,
          title: c.title,
          kind: c.group,
          planNote: c.content.slice(0, 120),
          content: '',
          linkedCardIds: [c.id],
          citedSourceIds: c.sourceId ? [c.sourceId] : [],
          reconnectsToTheme: true,
        }));
      return {
        ...prev,
        facets: newBlocks.length > 0 ? [...prev.facets, ...newBlocks] : prev.facets,
      };
    });
    onGoToStage(5);
  };

  const moveFacet = (index: number, delta: -1 | 1) => {
    const next = index + delta;
    if (next < 0 || next >= project.facets.length) return;
    onChangeProject((prev) => {
      const copy = [...prev.facets];
      const [item] = copy.splice(index, 1);
      copy.splice(next, 0, item);
      return { ...prev, facets: copy };
    });
  };

  const addFacet = (kind: FacetKind = 'juicio_propio') => {
    const id = `facet-${Date.now()}`;
    const label = GROUP_META.find((g) => g.kind === kind)?.label ?? 'Nueva idea';
    onChangeProject((prev) => ({
      ...prev,
      facets: [
        ...prev.facets,
        {
          id,
          title: `${label} ${prev.facets.length + 1}`,
          kind,
          planNote: '',
          content: '',
          linkedCardIds: [],
          citedSourceIds: [],
          reconnectsToTheme: true,
        },
      ],
    }));
    onFocusBlock(id);
  };

  const insertTextIntoBlock = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    snippet: string,
    sourceId?: string
  ) => {
    const pos = cursorMap[key];
    onChangeProject((prev) => {
      if (target === 'intro') {
        const res = insertAtCursor(prev.intro.content, snippet, pos?.start, pos?.end);
        return {
          ...prev,
          intro: {
            ...prev.intro,
            content: res.nextText,
            citedSourceIds: sourceId
              ? Array.from(new Set([...prev.intro.citedSourceIds, sourceId]))
              : prev.intro.citedSourceIds,
          },
        };
      }
      if (target === 'conclusion') {
        const res = insertAtCursor(prev.conclusion.content, snippet, pos?.start, pos?.end);
        return {
          ...prev,
          conclusion: {
            ...prev.conclusion,
            content: res.nextText,
            citedSourceIds: sourceId
              ? Array.from(new Set([...prev.conclusion.citedSourceIds, sourceId]))
              : prev.conclusion.citedSourceIds,
          },
        };
      }
      return {
        ...prev,
        facets: prev.facets.map((f) => {
          if (f.id !== target.facetId) return f;
          const res = insertAtCursor(f.content, snippet, pos?.start, pos?.end);
          return {
            ...f,
            content: res.nextText,
            citedSourceIds: sourceId
              ? Array.from(new Set([...f.citedSourceIds, sourceId]))
              : f.citedSourceIds,
          };
        }),
      };
    });
  };

  const insertInlineCitation = (
    key: string,
    target: 'intro' | 'conclusion' | { facetId: string },
    src: AcademicSource,
    style: 'narrativa' | 'parentetica'
  ) => {
    const snippet =
      style === 'narrativa' ? formatNarrativeCitation(src) : formatParentheticalCitation(src);
    insertTextIntoBlock(key, target, snippet, src.id);
    setOpenCiteMenu(null);
  };

  const renderConnectorMenu = (key: string, target: 'intro' | 'conclusion' | { facetId: string }) => (
    <div className="cite-anchor">
      <button
        type="button"
        className="btn-glass-pill sm"
        onClick={() => {
          setOpenCiteMenu(null);
          setOpenConnectorMenu(openConnectorMenu === key ? null : key);
        }}
      >
        <Link2 size={13} /> Conectores
      </button>
      {openConnectorMenu === key && (
        <div className="glass-popover">
          <span className="popover-hint">Inserta una frase puente donde está tu cursor:</span>
          {CONNECTOR_GROUPS.map((grp) => (
            <div key={grp.id} className="popover-src-item">
              <strong>
                {grp.emoji} {grp.label}
              </strong>
              <div className="popover-btn-pair">
                {grp.items.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => {
                      insertTextIntoBlock(key, target, phrase);
                      setOpenConnectorMenu(null);
                    }}
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderCiteMenu = (key: string, target: 'intro' | 'conclusion' | { facetId: string }) => (
    <div className="cite-anchor">
      <button
        type="button"
        className="btn-glass-pill sm cite-accent"
        onClick={() => {
          setOpenConnectorMenu(null);
          setOpenCiteMenu(openCiteMenu === key ? null : key);
        }}
      >
        <BookOpen size={13} /> + Citar lectura APA
      </button>
      {openCiteMenu === key && (
        <div className="glass-popover">
          <span className="popover-hint">Elige cómo aparecerá en tu oración (atajo @):</span>
          {project.sources.length === 0 ? (
            <p className="muted-xs">Aún no guardas lecturas. Agrégalas en la Etapa II.</p>
          ) : (
            project.sources.map((src) => (
              <div key={src.id} className="popover-src-item">
                <strong>{src.title}</strong>
                <div className="popover-btn-pair">
                  <button
                    type="button"
                    onClick={() => insertInlineCitation(key, target, src, 'narrativa')}
                  >
                    En mi frase: <b>{formatNarrativeCitation(src)}</b>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertInlineCitation(key, target, src, 'parentetica')}
                  >
                    Al final: <b>{formatParentheticalCitation(src)}</b>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );

  const renderStageHero = () => (
    <header className="glass-card stage-hero no-print">
      <div className="stage-hero-main">
        <div className="stage-emoji-orb">{header.icon}</div>
        <div className="stage-hero-copy">
          <span className="kicker-chip">{header.badge}</span>
          <h2>{header.title}</h2>
          <p>{header.subtitle}</p>
        </div>
        <button
          type="button"
          className="btn-glass-pill sm"
          onClick={() => setShowWhy((v) => !v)}
        >
          <HelpCircle size={14} /> {showWhy ? 'Ocultar ayuda' : '¿Por qué este paso?'}
        </button>
      </div>
      {showWhy && <div className="why-explainer-bar">{header.why}</div>}
    </header>
  );

  const renderStageFooter = () => (
    <footer className="stage-nav-footer no-print">
      {stage > 1 ? (
        <button
          type="button"
          className="btn-glass-pill"
          onClick={() => onGoToStage((stage - 1) as StageId)}
        >
          <ArrowLeft size={15} /> Etapa anterior
        </button>
      ) : (
        <span />
      )}
      {stage < 7 && (
        <button
          type="button"
          className="btn-liquid-primary"
          onClick={() => onGoToStage((stage + 1) as StageId)}
        >
          Continuar a Etapa {stage + 1} <ArrowRight size={16} />
        </button>
      )}
    </footer>
  );

  return (
    <main className={stage === 6 ? 'stage-canvas wide-compose' : 'stage-canvas centered-stage'}>
      {renderStageHero()}

      {/* ETAPA I: SELECCIÓN DEL TEMA O PROBLEMA */}
      {stage === 1 && (
        <section className="stack-lg">
          <div className="glass-card card-pad stack-md">
            <div className="stack-xs">
              <span className="mini-heading">¿Sin ideas todavía? Prueba tocar uno de estos temas:</span>
              <div className="starter-chips-wrap">
                {STARTER_TOPICS.map((st) => (
                  <button
                    key={st.topic}
                    type="button"
                    className="starter-pill"
                    onClick={() =>
                      onChangeProject((p) => ({
                        ...p,
                        etapa1: {
                          ...p.etapa1,
                          generalTopic: st.topic,
                          initialProblem: st.problem,
                        },
                      }))
                    }
                  >
                    ✨ {st.topic}
                  </button>
                ))}
              </div>
            </div>

            <div className="two-col-spacious">
              <label className="clean-field">
                <span>1. ¿Qué tema general te llama la atención?</span>
                <input
                  type="text"
                  placeholder="Ej. Los videojuegos, el uso del celular, el reciclaje..."
                  value={project.etapa1.generalTopic}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      etapa1: { ...p.etapa1, generalTopic: e.target.value },
                    }))
                  }
                />
              </label>

              <label className="clean-field highlight">
                <span>2. Conviértelo en una pregunta o problema a discutir *</span>
                <input
                  type="text"
                  placeholder="Ej. ¿Los videojuegos nos aíslan o nos ayudan a hacer amigos?"
                  value={project.etapa1.initialProblem}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      etapa1: { ...p.etapa1, initialProblem: e.target.value },
                    }))
                  }
                />
              </label>
            </div>

            <label className="clean-field">
              <span>3. ¿Por qué te importa o te da curiosidad este tema?</span>
              <textarea
                rows={3}
                placeholder="Cuéntalo como si se lo platicaras a un amigo..."
                value={project.etapa1.whyItMatters}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa1: { ...p.etapa1, whyItMatters: e.target.value },
                  }))
                }
              />
            </label>
          </div>
          {renderStageFooter()}
        </section>
      )}

      {/* ETAPA II: CONSULTA DE FUENTES (DIRECTAS E INDIRECTAS) */}
      {stage === 2 && (
        <section className="stack-lg">
          <ResearchPanel
            layout="stage"
            sources={project.sources}
            cards={project.cards}
            usedSourceIds={diagnostics.usedSourceIds}
            onSaveSource={onSaveSource}
            onRemoveSource={onRemoveSource}
            onOpenReader={onOpenReader}
            onCreateCard={onCreateCard}
            onDeleteCard={onDeleteCard}
          />
          {renderStageFooter()}
        </section>
      )}

      {/* ETAPA III: RECONSIDERACIÓN DEL TEMA O PROBLEMA */}
      {stage === 3 && (
        <section className="stack-lg">
          <div className="two-col-spacious">
            <div className="glass-card card-pad stack-sm">
              <span className="kicker-chip">Lo que pensabas al inicio (Etapa I)</span>
              <h3 className="card-h3">
                {project.etapa1.initialProblem || 'Aún no escribes tu pregunta inicial'}
              </h3>
              <p className="muted-sm">
                {project.etapa1.whyItMatters || 'Vuelve a la Etapa I si quieres anotar por qué elegiste este tema.'}
              </p>
            </div>

            <div className="glass-card card-pad stack-sm">
              <span className="kicker-chip">Lo que descubriste investigando (Etapa II)</span>
              <h3 className="card-h3">
                {project.sources.length} lectura(s) y {project.cards.length} ficha(s)
              </h3>
              <ul className="compact-findings-list">
                {project.cards.slice(0, 3).map((c) => (
                  <li key={c.id}>
                    <strong>{c.title}:</strong> {c.content.slice(0, 88)}
                    {c.content.length > 88 ? '…' : ''}
                  </li>
                ))}
                {project.cards.length === 0 && (
                  <li className="muted-sm">Todavía no guardas fichas en la Etapa II.</li>
                )}
              </ul>
            </div>
          </div>

          <div className="glass-card card-pad stack-md">
            <label className="clean-field">
              <span>1. Después de consultar fuentes, ¿qué cambió o qué nuevo ángulo descubriste?</span>
              <textarea
                rows={2}
                placeholder="Ej. Descubrí que no todos los juegos son iguales: los cooperativos sí fomentan amistad, pero importa cuánto tiempo jugamos..."
                value={project.etapa3.reflectionAfterResearch}
                onChange={(e) =>
                  onChangeProject((p) => ({
                    ...p,
                    etapa3: { ...p.etapa3, reflectionAfterResearch: e.target.value },
                  }))
                }
              />
            </label>

            <div className="two-col-spacious">
              <label className="clean-field highlight">
                <span>2. Tu pregunta o problema definitivo (más preciso) *</span>
                <textarea
                  rows={2}
                  placeholder="Escribe aquí la versión mejorada de tu pregunta..."
                  value={project.etapa3.refinedProblem}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      etapa3: { ...p.etapa3, refinedProblem: e.target.value },
                    }))
                  }
                />
              </label>

              <label className="clean-field highlight">
                <span>3. Tu postura personal (¿qué opinas tú ahora?) *</span>
                <textarea
                  rows={2}
                  placeholder="Ej. Pienso que jugados con medida, los videojuegos cooperativos nos ayudan a convivir..."
                  value={project.etapa3.personalPosture}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      etapa3: { ...p.etapa3, personalPosture: e.target.value },
                    }))
                  }
                />
              </label>
            </div>
          </div>
          {renderStageFooter()}
        </section>
      )}

      {/* ETAPA IV: ANÁLISIS Y ORGANIZACIÓN DE LAS IDEAS */}
      {stage === 4 && (
        <section className="stack-lg">
          <div className="stage4-grid">
            <div className="glass-card card-pad stack-md">
              <div>
                <span className="kicker-chip">Clasifica tus ideas</span>
                <h3 className="card-h3">¿Qué papel juega cada ficha en tu ensayo?</h3>
                <p className="muted-sm">
                  Toca una etiqueta en cada ficha para organizarla y mira cómo cambia tu mapa a la derecha.
                </p>
              </div>

              <form className="quick-idea-bar" onSubmit={addQuickIdeaCard}>
                <select
                  value={quickIdeaGroup}
                  onChange={(e) => setQuickIdeaGroup(e.target.value as FacetKind)}
                >
                  {GROUP_META.map((g) => (
                    <option key={g.kind} value={g.kind}>
                      {g.emoji} {g.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Agrega otra idea, argumento o ejemplo rápido..."
                  value={quickIdeaText}
                  onChange={(e) => setQuickIdeaText(e.target.value)}
                />
                <button type="submit" className="btn-liquid-primary sm">
                  <Plus size={15} /> Sumar
                </button>
              </form>

              <div className="stack-sm">
                {project.cards.map((card) => (
                  <div key={card.id} className="glass-mini-card stack-xs">
                    <div className="row-between">
                      <strong>{card.title}</strong>
                      <button
                        type="button"
                        className="btn-icon-glass danger"
                        onClick={() => onDeleteCard(card.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className="mini-card-body">{card.content}</p>
                    <div className="group-chip-selector">
                      {GROUP_META.map((g) => (
                        <button
                          key={g.kind}
                          type="button"
                          className={card.group === g.kind ? 'group-pill active' : 'group-pill'}
                          onClick={() =>
                            onChangeProject((p) => ({
                              ...p,
                              cards: p.cards.map((c) =>
                                c.id === card.id ? { ...c, group: g.kind } : c
                              ),
                            }))
                          }
                        >
                          {g.emoji} {g.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button type="button" className="btn-glass-pill" onClick={syncCardsToOutline}>
                <Wand2 size={15} /> Pasar todas mis fichas al esqueleto de la Etapa V
              </button>
            </div>

            <LogicMirrorPanel
              layout="stage"
              project={project}
              diagnostics={diagnostics}
              focusedBlockId={focusedBlockId}
              onJumpToStage={onGoToStage}
            />
          </div>
          {renderStageFooter()}
        </section>
      )}

      {/* ETAPA V: PLANEACIÓN DEL ENSAYO */}
      {stage === 5 && (
        <section className="stack-lg">
          <div className="glass-card card-pad stack-md">
            <div className="row-between wrap-row">
              <h3 className="card-h3">1. ¿Cómo quieres presentar tus ideas?</h3>
              <label className="apa-toggle-pill">
                <input
                  type="checkbox"
                  checked={project.meta.useApaBibliography}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      meta: { ...p.meta, useApaBibliography: e.target.checked },
                    }))
                  }
                />
                <span>Usar citas y Referencias APA 7</span>
              </label>
            </div>

            <div className="two-col-spacious">
              <button
                type="button"
                className={`style-choice-card ${project.meta.logic === 'deductivo' ? 'selected' : ''}`}
                onClick={() =>
                  onChangeProject((p) => ({ ...p, meta: { ...p.meta, logic: 'deductivo' } }))
                }
              >
                <span className="choice-emoji">🎯</span>
                <div>
                  <strong>Directo al punto</strong>
                  <p>
                    Dices tu postura desde el Inicio y luego la defiendes con razones y ejemplos.{' '}
                    <em>(Orden deductivo)</em>
                  </p>
                </div>
              </button>

              <button
                type="button"
                className={`style-choice-card ${project.meta.logic === 'inductivo' ? 'selected' : ''}`}
                onClick={() =>
                  onChangeProject((p) => ({ ...p, meta: { ...p.meta, logic: 'inductivo' } }))
                }
              >
                <span className="choice-emoji">🔍</span>
                <div>
                  <strong>Como un detective</strong>
                  <p>
                    Primero muestras pistas, lecturas y ejemplos, y revelas tu postura al final.{' '}
                    <em>(Orden inductivo)</em>
                  </p>
                </div>
              </button>
            </div>
          </div>

          <div className="glass-card card-pad stack-md">
            <h3 className="card-h3">2. Esqueleto de tu ensayo (Inicio → Desarrollo → Cierre)</h3>

            <label className="clean-field">
              <span>🚀 Título tentativo de tu ensayo</span>
              <input
                type="text"
                placeholder="Un título que invite a leer..."
                value={project.meta.title}
                onChange={(e) =>
                  onChangeProject((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))
                }
              />
            </label>

            <label className="clean-field">
              <span>Plan del Inicio (¿cómo atraparás al lector?)</span>
              <input
                type="text"
                placeholder="Ej. Empezar con una escena cotidiana y lanzar mi pregunta principal..."
                value={project.intro.planHook}
                onChange={(e) =>
                  onChangeProject((p) => ({ ...p, intro: { ...p.intro, planHook: e.target.value } }))
                }
              />
            </label>

            <div className="stack-sm">
              <div className="row-between">
                <span className="mini-heading">Orden de los párrafos del Desarrollo</span>
                <div className="row-end">
                  <button
                    type="button"
                    className="btn-glass-pill sm"
                    onClick={() => addFacet('juicio_propio')}
                  >
                    <Plus size={13} /> Opinión
                  </button>
                  <button
                    type="button"
                    className="btn-glass-pill sm"
                    onClick={() => addFacet('ejemplo_ilustrativo')}
                  >
                    <Plus size={13} /> Ejemplo
                  </button>
                  <button
                    type="button"
                    className="btn-glass-pill sm"
                    onClick={() => addFacet('confrontacion_autores')}
                  >
                    <Plus size={13} /> Lectura
                  </button>
                </div>
              </div>

              {project.facets.map((f, idx) => (
                <div key={f.id} className="skeleton-row-glass">
                  <span className="num-bubble">{idx + 1}</span>
                  <div className="skeleton-row-inputs">
                    <input
                      type="text"
                      className="skeleton-title-in"
                      placeholder="Idea principal de este párrafo..."
                      value={f.title}
                      onChange={(e) =>
                        onChangeProject((p) => ({
                          ...p,
                          facets: p.facets.map((x) =>
                            x.id === f.id ? { ...x, title: e.target.value } : x
                          ),
                        }))
                      }
                    />
                    <input
                      type="text"
                      className="skeleton-note-in"
                      placeholder="Nota breve: ¿qué ejemplo o lectura usarás aquí?"
                      value={f.planNote}
                      onChange={(e) =>
                        onChangeProject((p) => ({
                          ...p,
                          facets: p.facets.map((x) =>
                            x.id === f.id ? { ...x, planNote: e.target.value } : x
                          ),
                        }))
                      }
                    />
                  </div>
                  <select
                    className="skeleton-kind-sel"
                    value={f.kind}
                    onChange={(e) =>
                      onChangeProject((p) => ({
                        ...p,
                        facets: p.facets.map((x) =>
                          x.id === f.id ? { ...x, kind: e.target.value as FacetKind } : x
                        ),
                      }))
                    }
                  >
                    {GROUP_META.map((g) => (
                      <option key={g.kind} value={g.kind}>
                        {g.emoji} {g.label}
                      </option>
                    ))}
                  </select>
                  <div className="row-end">
                    <button
                      type="button"
                      className="btn-icon-glass"
                      disabled={idx === 0}
                      onClick={() => moveFacet(idx, -1)}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon-glass"
                      disabled={idx === project.facets.length - 1}
                      onClick={() => moveFacet(idx, 1)}
                    >
                      <ArrowDown size={13} />
                    </button>
                    {project.facets.length > 1 && (
                      <button
                        type="button"
                        className="btn-icon-glass danger"
                        onClick={() =>
                          onChangeProject((p) => ({
                            ...p,
                            facets: p.facets.filter((x) => x.id !== f.id),
                          }))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="two-col-spacious">
              <label className="clean-field">
                <span>🏁 Plan del Cierre (tu conclusión principal)</span>
                <input
                  type="text"
                  placeholder="¿Con qué idea quieres que se quede tu lector?"
                  value={project.conclusion.planSynthesis}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      conclusion: { ...p.conclusion, planSynthesis: e.target.value },
                    }))
                  }
                />
              </label>

              <label className="clean-field">
                <span>Pregunta abierta final para invitar a pensar</span>
                <input
                  type="text"
                  placeholder="Ej. ¿Qué pasaría si probáramos...?"
                  value={project.conclusion.readerQuestion}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      conclusion: { ...p.conclusion, readerQuestion: e.target.value },
                    }))
                  }
                />
              </label>
            </div>
          </div>

          {renderStageFooter()}
        </section>
      )}

      {/* ETAPA VI: COMPOSICIÓN DEL ENSAYO (Estudio de redacción fluido con paneles) */}
      {stage === 6 && (
        <section className={focusWriteMode ? 'compose-focus-grid' : 'compose-3col-grid'}>
          {!focusWriteMode && (
            <ResearchPanel
              layout="drawer"
              sources={project.sources}
              cards={project.cards}
              usedSourceIds={diagnostics.usedSourceIds}
              onSaveSource={onSaveSource}
              onRemoveSource={onRemoveSource}
              onOpenReader={onOpenReader}
              onQuickCite={onQuickCite}
              onCreateCard={onCreateCard}
              onUpdateCard={onUpdateCard}
              onInsertCardIntoActive={onInsertCardIntoActive}
              onDeleteCard={onDeleteCard}
            />
          )}

          <div className="compose-center-col stack-md">
            <div className="glass-card card-pad stack-xs">
              <div className="row-between">
                <input
                  type="text"
                  className="compose-title-input"
                  placeholder="Título de tu ensayo..."
                  value={project.meta.title}
                  onChange={(e) =>
                    onChangeProject((p) => ({ ...p, meta: { ...p.meta, title: e.target.value } }))
                  }
                />
                <button
                  type="button"
                  className="btn-glass-pill sm"
                  onClick={() => setFocusWriteMode((v) => !v)}
                  title="Ocultar paneles laterales para concentrarte al escribir"
                >
                  {focusWriteMode ? <Eye size={14} /> : <EyeOff size={14} />}
                  {focusWriteMode ? 'Ver paneles' : 'Modo Enfoque'}
                </button>
              </div>
              {(project.etapa3.refinedProblem || project.etapa1.initialProblem) && (
                <div className="compass-strip">
                  <Compass size={14} />
                  <span>
                    <b>Brújula:</b> {project.etapa3.refinedProblem || project.etapa1.initialProblem}
                  </span>
                </div>
              )}
            </div>

            {/* Bloque de Introducción */}
            <article className="glass-card compose-block">
              <div className="row-between wrap-row">
                <span className="block-part-badge">🚀 Inicio (Introducción)</span>
                <div className="row-end">
                  <span className="muted-xs">{countWords(project.intro.content)} palabras</span>
                  {renderConnectorMenu('intro', 'intro')}
                  {renderCiteMenu('intro', 'intro')}
                </div>
              </div>
              {project.intro.planHook && (
                <p className="plan-whisper">Tu plan: {project.intro.planHook}</p>
              )}
              <textarea
                className="liquid-prose-area"
                rows={5}
                placeholder="Redacta aquí el inicio de tu ensayo presentando tu gran pregunta (escribe @ para citar rápido)..."
                value={project.intro.content}
                onSelect={(e) =>
                  setCursorMap((m) => ({
                    ...m,
                    intro: {
                      start: e.currentTarget.selectionStart,
                      end: e.currentTarget.selectionEnd,
                    },
                  }))
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.endsWith('@')) setOpenCiteMenu('intro');
                  onChangeProject((p) => ({
                    ...p,
                    intro: { ...p.intro, content: val },
                  }));
                }}
              />
            </article>

            {/* Bloques del Desarrollo */}
            {project.facets.map((facet, idx) => {
              const linked = facet.linkedCardIds
                .map((id) => cardMap.get(id))
                .filter((c): c is StudioCard => Boolean(c));
              const groupInfo = GROUP_META.find((g) => g.kind === facet.kind) ?? GROUP_META[0];

              return (
                <article
                  key={facet.id}
                  id={`block-${facet.id}`}
                  className={`glass-card compose-block ${
                    focusedBlockId === facet.id ? 'focused' : ''
                  } ${dragOverId === facet.id ? 'drag-over' : ''}`}
                  onClick={() => onFocusBlock(facet.id)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverId(facet.id);
                  }}
                  onDragLeave={() => setDragOverId(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverId(null);
                    const cardId = e.dataTransfer.getData('application/x-essais-card');
                    if (cardId) onDropCardOnFacet(facet.id, cardId);
                  }}
                >
                  <div className="row-between wrap-row">
                    <div className="row-start">
                      <span className="block-part-badge dev">
                        {groupInfo.emoji} Párrafo {idx + 1} · {groupInfo.label}
                      </span>
                      <input
                        type="text"
                        className="inline-block-title"
                        value={facet.title}
                        onChange={(e) =>
                          onChangeProject((p) => ({
                            ...p,
                            facets: p.facets.map((f) =>
                              f.id === facet.id ? { ...f, title: e.target.value } : f
                            ),
                          }))
                        }
                      />
                    </div>
                    <div className="row-end">
                      <span className="muted-xs">{countWords(facet.content)} pal.</span>
                      {renderConnectorMenu(facet.id, { facetId: facet.id })}
                      {renderCiteMenu(facet.id, { facetId: facet.id })}
                    </div>
                  </div>

                  {facet.planNote && <p className="plan-whisper">Tu plan: {facet.planNote}</p>}

                  {facet.kind === 'digresion_reflexiva' && (
                    <label className="curiosity-check-pill">
                      <input
                        type="checkbox"
                        checked={facet.reconnectsToTheme}
                        onChange={(e) =>
                          onChangeProject((p) => ({
                            ...p,
                            facets: p.facets.map((f) =>
                              f.id === facet.id ? { ...f, reconnectsToTheme: e.target.checked } : f
                            ),
                          }))
                        }
                      />
                      <span>Al final de este párrafo reconecté la curiosidad con mi pregunta central</span>
                    </label>
                  )}

                  <textarea
                    className="liquid-prose-area"
                    rows={5}
                    placeholder="Desarrolla tu idea aquí o arrastra una ficha desde la izquierda (escribe @ para citar rápido)..."
                    value={facet.content}
                    onSelect={(e) =>
                      setCursorMap((m) => ({
                        ...m,
                        [facet.id]: {
                          start: e.currentTarget.selectionStart,
                          end: e.currentTarget.selectionEnd,
                        },
                      }))
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.endsWith('@')) setOpenCiteMenu(facet.id);
                      onChangeProject((p) => ({
                        ...p,
                        facets: p.facets.map((f) =>
                          f.id === facet.id ? { ...f, content: val } : f
                        ),
                      }));
                    }}
                  />

                  <div className="drop-tray-line">
                    {linked.length === 0 ? (
                      <span className="muted-xs">
                        💡 Suelta aquí una ficha de la izquierda para integrarla con su cita APA
                      </span>
                    ) : (
                      <div className="attached-wrap">
                        {linked.map((c) => {
                          const s = c.sourceId ? sourceMap.get(c.sourceId) : undefined;
                          return (
                            <span key={c.id} className="attached-chip">
                              {s ? `📖 ${formatShortSourceBadge(s)}` : `🌟 ${c.title}`}
                              <button
                                type="button"
                                onClick={() =>
                                  onChangeProject((p) => ({
                                    ...p,
                                    facets: p.facets.map((f) =>
                                      f.id === facet.id
                                        ? {
                                            ...f,
                                            linkedCardIds: f.linkedCardIds.filter((id) => id !== c.id),
                                          }
                                        : f
                                    ),
                                  }))
                                }
                              >
                                ×
                              </button>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}

            <div className="row-center">
              <button type="button" className="btn-glass-pill" onClick={() => addFacet('juicio_propio')}>
                <Plus size={14} /> Agregar otro párrafo al Desarrollo
              </button>
            </div>

            {/* Bloque de Conclusión */}
            <article className="glass-card compose-block">
              <div className="row-between wrap-row">
                <span className="block-part-badge end">🏁 Cierre (Conclusión)</span>
                <div className="row-end">
                  <span className="muted-xs">{countWords(project.conclusion.content)} palabras</span>
                  {renderConnectorMenu('conclusion', 'conclusion')}
                  {renderCiteMenu('conclusion', 'conclusion')}
                </div>
              </div>
              {project.conclusion.planSynthesis && (
                <p className="plan-whisper">Tu plan: {project.conclusion.planSynthesis}</p>
              )}
              <textarea
                className="liquid-prose-area"
                rows={5}
                placeholder="Recapitula tu recorrido, afirma tu postura y deja una pregunta abierta a tu lector..."
                value={project.conclusion.content}
                onSelect={(e) =>
                  setCursorMap((m) => ({
                    ...m,
                    conclusion: {
                      start: e.currentTarget.selectionStart,
                      end: e.currentTarget.selectionEnd,
                    },
                  }))
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.endsWith('@')) setOpenCiteMenu('conclusion');
                  onChangeProject((p) => ({
                    ...p,
                    conclusion: { ...p.conclusion, content: val },
                  }));
                }}
              />
            </article>

            {renderStageFooter()}
          </div>

          {!focusWriteMode && (
            <LogicMirrorPanel
              layout="sidebar"
              project={project}
              diagnostics={diagnostics}
              focusedBlockId={focusedBlockId}
              onJumpToStage={onGoToStage}
              onReorderFacets={(fromIdx, toIdx) => moveFacet(fromIdx, toIdx > fromIdx ? 1 : -1)}
              onAddFacetFromMap={() => addFacet('juicio_propio')}
            />
          )}
        </section>
      )}

      {/* ETAPA VII: REVISIÓN Y ENTREGA APA 7 */}
      {stage === 7 && (
        <section className="stack-lg">
          <div className="glass-card card-pad stack-md no-print">
            <div className="row-between wrap-row">
              <div>
                <span className="kicker-chip">Control de calidad amigable</span>
                <h3 className="card-h3">Revisión final antes de entregar</h3>
              </div>
              <div className="row-end">
                <div className="segmented-liquid mini">
                  {[0.9, 1, 1.15].map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={speechRate === r ? 'seg-btn active' : 'seg-btn'}
                      onClick={() => setSpeechRate(r)}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={speaking ? 'btn-liquid-primary' : 'btn-glass-pill'}
                  onClick={toggleReadAloud}
                >
                  {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  {speaking ? 'Detener lectura' : 'Escuchar mi ensayo en voz alta'}
                </button>
              </div>
            </div>

            <div className="review-grid-3">
              <label className={`check-glass-tile ${project.reviewChecks.readAloud ? 'done' : ''}`}>
                <input
                  type="checkbox"
                  checked={project.reviewChecks.readAloud}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      reviewChecks: { ...p.reviewChecks, readAloud: e.target.checked },
                    }))
                  }
                />
                <div>
                  <strong>Lo leí o escuché en voz alta</strong>
                  <span>Comprobé que las oraciones fluyen sin trabarse.</span>
                </div>
              </label>

              <label
                className={`check-glass-tile ${project.reviewChecks.spellingChecked ? 'done' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={project.reviewChecks.spellingChecked}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      reviewChecks: { ...p.reviewChecks, spellingChecked: e.target.checked },
                    }))
                  }
                />
                <div>
                  <strong>Revisé ortografía y puntuación</strong>
                  <span>Cuidé acentos, mayúsculas y signos de pregunta.</span>
                </div>
              </label>

              <label className={`check-glass-tile ${project.reviewChecks.clearVoice ? 'done' : ''}`}>
                <input
                  type="checkbox"
                  checked={project.reviewChecks.clearVoice}
                  onChange={(e) =>
                    onChangeProject((p) => ({
                      ...p,
                      reviewChecks: { ...p.reviewChecks, clearVoice: e.target.checked },
                    }))
                  }
                />
                <div>
                  <strong>Mi voz y postura son claras ({diagnostics.ownVoicePercent}%)</strong>
                  <span>El ensayo expresa lo que yo pienso con respeto y claridad.</span>
                </div>
              </label>
            </div>

            {diagnostics.items.some((i) => i.severity !== 'logro') && (
              <div className="review-tips-strip">
                {diagnostics.items
                  .filter((i) => i.severity !== 'logro')
                  .slice(0, 3)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="btn-glass-pill sm"
                      onClick={() => onGoToStage(item.stage, item.blockId)}
                    >
                      <Sparkles size={13} /> {item.title}
                    </button>
                  ))}
              </div>
            )}

            {diagnostics.items.every((i) => i.severity === 'logro') && (
              <div className="toast-ok-pill">
                <CheckCircle2 size={15} /> ¡Excelente trabajo! Tu ensayo cumplió todas las revisiones estructurales.
              </div>
            )}
          </div>

          <ManuscriptPreview project={project} onChangeProject={onChangeProject} />
          {renderStageFooter()}
        </section>
      )}
    </main>
  );
};
