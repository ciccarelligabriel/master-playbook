import type {
  RouteParentAnchor,
  RoutePoint,
  RouteSegmentStyle,
} from '../types/playbook';

export const MIN_CANVAS_ZOOM = 1;
export const MAX_CANVAS_ZOOM = 3.5;

export interface Point2D {
  x: number;
  y: number;
}

export interface FitTransform {
  fitScale: number;
  x: number;
  y: number;
}

export interface ViewportTransform {
  zoom: number;
  x: number;
  y: number;
}

export interface DraftRouteState {
  playerId?: string;
  parentRouteId?: string;
  parentAnchor?: RouteParentAnchor;
  points: RoutePoint[];
  segmentStyles: RouteSegmentStyle[];
}

export type PlayerTapTransition =
  | { action: 'start'; nextDraft: DraftRouteState }
  | { action: 'cancel'; nextDraft: null }
  | { action: 'noop'; nextDraft: DraftRouteState }
  | { action: 'switch'; nextDraft: DraftRouteState }
  | {
      action: 'finish-and-start';
      commitDraft: DraftRouteState;
      nextDraft: DraftRouteState;
    };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function computeFitTransform(
  viewportW: number,
  viewportH: number,
  stageW: number,
  stageH: number,
  padding = 20,
): FitTransform {
  const safeVW = Math.max(0, viewportW);
  const safeVH = Math.max(0, viewportH);
  const safeSW = Math.max(1, stageW);
  const safeSH = Math.max(1, stageH);

  const availW = Math.max(1, safeVW - padding * 2);
  const availH = Math.max(1, safeVH - padding * 2);
  const fitScale = Math.max(
    0.18,
    Math.min(availW / safeSW, availH / safeSH, 1.15),
  );

  return {
    fitScale,
    x: (safeVW - safeSW * fitScale) / 2,
    y: (safeVH - safeSH * fitScale) / 2,
  };
}

export function clampViewportPan(
  panX: number,
  panY: number,
  effectiveScale: number,
  viewportW: number,
  viewportH: number,
  stageW: number,
  stageH: number,
  edgeMargin = 16,
): Point2D {
  const scaledW = stageW * effectiveScale;
  const scaledH = stageH * effectiveScale;

  const x =
    scaledW <= viewportW
      ? (viewportW - scaledW) / 2
      : clamp(panX, viewportW - scaledW - edgeMargin, edgeMargin);
  const y =
    scaledH <= viewportH
      ? (viewportH - scaledH) / 2
      : clamp(panY, viewportH - scaledH - edgeMargin, edgeMargin);

  return { x, y };
}

export function computePinchTransform(params: {
  prevScale: number;
  prevX: number;
  prevY: number;
  prevCenter: Point2D;
  nextCenter: Point2D;
  prevDist: number;
  nextDist: number;
  fitScale: number;
  viewportW: number;
  viewportH: number;
  stageW: number;
  stageH: number;
}): ViewportTransform {
  const {
    prevScale,
    prevX,
    prevY,
    prevCenter,
    nextCenter,
    prevDist,
    nextDist,
    fitScale,
    viewportW,
    viewportH,
    stageW,
    stageH,
  } = params;

  if (prevDist <= 0 || fitScale <= 0 || prevScale <= 0) {
    const safeZoom = fitScale > 0 && prevScale > 0
      ? clamp(prevScale / fitScale, MIN_CANVAS_ZOOM, MAX_CANVAS_ZOOM)
      : MIN_CANVAS_ZOOM;
    const clamped = clampViewportPan(
      prevX,
      prevY,
      fitScale * safeZoom,
      viewportW,
      viewportH,
      stageW,
      stageH,
    );
    return { zoom: safeZoom, x: clamped.x, y: clamped.y };
  }

  const worldX = (prevCenter.x - prevX) / prevScale;
  const worldY = (prevCenter.y - prevY) / prevScale;
  const nextZoom = clamp(
    (prevScale / fitScale) * (nextDist / prevDist),
    MIN_CANVAS_ZOOM,
    MAX_CANVAS_ZOOM,
  );
  const nextScale = fitScale * nextZoom;
  const rawX = nextCenter.x - worldX * nextScale;
  const rawY = nextCenter.y - worldY * nextScale;
  const clamped = clampViewportPan(
    rawX,
    rawY,
    nextScale,
    viewportW,
    viewportH,
    stageW,
    stageH,
  );

  return { zoom: nextZoom, x: clamped.x, y: clamped.y };
}

export function computeZoomAroundPoint(params: {
  currentZoom: number;
  targetZoom: number;
  focalPoint: Point2D;
  prevX: number;
  prevY: number;
  fitScale: number;
  viewportW: number;
  viewportH: number;
  stageW: number;
  stageH: number;
}): ViewportTransform {
  const {
    currentZoom,
    targetZoom,
    focalPoint,
    prevX,
    prevY,
    fitScale,
    viewportW,
    viewportH,
    stageW,
    stageH,
  } = params;

  const safeFit = Math.max(0.0001, fitScale);
  const prevScale = safeFit * clamp(currentZoom, MIN_CANVAS_ZOOM, MAX_CANVAS_ZOOM);
  const nextZoom = clamp(targetZoom, MIN_CANVAS_ZOOM, MAX_CANVAS_ZOOM);
  const nextScale = safeFit * nextZoom;

  const worldX = (focalPoint.x - prevX) / prevScale;
  const worldY = (focalPoint.y - prevY) / prevScale;
  const rawX = focalPoint.x - worldX * nextScale;
  const rawY = focalPoint.y - worldY * nextScale;
  const clamped = clampViewportPan(
    rawX,
    rawY,
    nextScale,
    viewportW,
    viewportH,
    stageW,
    stageH,
  );

  return { zoom: nextZoom, x: clamped.x, y: clamped.y };
}

export function resolvePlayerTapTransition(
  currentDraft: DraftRouteState | null,
  tappedPlayer: { id: string; x: number; y: number },
): PlayerTapTransition {
  const startDraft: DraftRouteState = {
    playerId: tappedPlayer.id,
    points: [{ x: tappedPlayer.x, y: tappedPlayer.y }],
    segmentStyles: [],
  };

  if (!currentDraft) {
    return { action: 'start', nextDraft: startDraft };
  }

  if (currentDraft.playerId === tappedPlayer.id) {
    if (currentDraft.points.length <= 1) {
      return { action: 'cancel', nextDraft: null };
    }
    return { action: 'noop', nextDraft: currentDraft };
  }

  if (currentDraft.points.length >= 2) {
    return {
      action: 'finish-and-start',
      commitDraft: currentDraft,
      nextDraft: startDraft,
    };
  }

  return { action: 'switch', nextDraft: startDraft };
}
