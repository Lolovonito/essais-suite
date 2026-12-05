import type { EssayFigure, FigureLayoutMode, FigureWidthPercent } from './types.ts';

export const FIGURE_WIDTH_OPTIONS: FigureWidthPercent[] = [35, 50, 75, 100];

export const FIGURE_LAYOUT_OPTIONS: Array<{
  id: FigureLayoutMode;
  label: string;
  shortLabel: string;
}> = [
  { id: 'left', label: 'Alineada a la izquierda', shortLabel: 'Izquierda' },
  { id: 'center', label: 'Centrada en la hoja', shortLabel: 'Centrada' },
  { id: 'right', label: 'Alineada a la derecha', shortLabel: 'Derecha' },
  { id: 'float-left', label: 'Flotar a la izquierda con texto', shortLabel: 'Flotar izq.' },
  { id: 'float-right', label: 'Flotar a la derecha con texto', shortLabel: 'Flotar der.' },
];

export interface NormalizedFigureLayout {
  layout: FigureLayoutMode;
  widthPercent: FigureWidthPercent;
  anchorBlockId: string;
  framed: boolean;
}

/** Normaliza las preferencias de distribución de una figura sobre la hoja. */
export function normalizeFigureLayout(fig: EssayFigure): NormalizedFigureLayout {
  const layout: FigureLayoutMode = fig.layout ?? 'center';
  const rawWidth: FigureWidthPercent = fig.widthPercent ?? 75;
  const isFloat = layout === 'float-left' || layout === 'float-right';
  const widthPercent: FigureWidthPercent = isFloat && rawWidth === 100 ? 50 : rawWidth;
  return {
    layout,
    widthPercent,
    anchorBlockId: fig.anchorBlockId?.trim() || 'end',
    framed: Boolean(fig.framed),
  };
}

export function resolveFigureAnchor(fig: EssayFigure, validBlockIds: Set<string>): string {
  const anchor = fig.anchorBlockId?.trim();
  if (anchor && validBlockIds.has(anchor)) {
    return anchor;
  }
  return 'end';
}

export function groupFiguresByAnchor(
  figures: EssayFigure[],
  validBlockIds: Set<string>
): Map<string, EssayFigure[]> {
  const grouped = new Map<string, EssayFigure[]>();
  for (const fig of figures) {
    const key = resolveFigureAnchor(fig, validBlockIds);
    const list = grouped.get(key);
    if (list) {
      list.push(fig);
    } else {
      grouped.set(key, [fig]);
    }
  }
  return grouped;
}

export function isFloatedFigure(fig: EssayFigure): boolean {
  const norm = normalizeFigureLayout(fig);
  return norm.layout === 'float-left' || norm.layout === 'float-right';
}
