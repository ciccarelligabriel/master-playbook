import { Check, Minus, Plus, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Ellipse, Group, Layer, Line, Rect, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import type {
  CanvasTool,
  DefensePlayer,
  LineEnding,
  PlayAnnotation,
  PlayCanvasState,
  PlayPlayer,
  PlayRoute,
  PlayZone,
  RoutePoint,
  RouteSegmentStyle,
  RouteTemplate,
} from '../../types/playbook';
import {
  MIN_CANVAS_ZOOM,
  clampViewportPan,
  computeFitTransform,
  computePinchTransform,
  computeZoomAroundPoint,
  resolvePlayerTapTransition,
  type DraftRouteState,
} from '../../utils/canvasViewport';
import { ROUTE_COLOR_SWATCHES } from '../../utils/defaults';
import {
  PX_PER_YARD,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  buildZigzagPoints,
  canvasToYard,
  clampFieldYard,
  collectAttachedRouteIds,
  distanceYards,
  findNearestRouteAnchor,
  groupRouteSegmentRuns,
  roundYard,
  routePointsToCanvasFlat,
  snapValue,
  translatePlayerAndAttachedRoutes,
  translateRouteWithDescendants,
  yardToCanvas,
} from '../../utils/fieldGeometry';
import { applyRouteTemplateToCanvas } from '../../utils/templates';
import { FieldLayer } from './FieldLayer';
import { PlayerEditPopover, type EditingPlayerTarget } from './PlayerEditPopover';
import { PlayerQuickRoutePopover } from './PlayerQuickRoutePopover';
import { RouteShape } from './RouteShape';

export type SelectedElement =
  | { kind: 'route'; id: string }
  | { kind: 'zone'; id: string }
  | { kind: 'annotation'; id: string }
  | null;

type DraftRoute = DraftRouteState;

interface DraftZone {
  tool: CanvasTool;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface SnapPreview {
  kind: 'player' | 'route';
  point: RoutePoint;
}

interface AnnotationDraftModal {
  mode: 'create' | 'edit';
  id?: string;
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
}

interface PlayCanvasProps {
  canvas: PlayCanvasState;
  activeTool: CanvasTool;
  activeSegmentStyle: RouteSegmentStyle;
  activeColor: string;
  activeEnding: LineEnding;
  activeZoneShape: 'oval' | 'rect';
  selectedElement: SelectedElement;
  routeTemplates: RouteTemplate[];
  onSelectElement: (sel: SelectedElement) => void;
  onChangeCanvas: (
    updater: (prev: PlayCanvasState) => PlayCanvasState,
    recordHistory?: boolean,
  ) => void;
  onCommitCanvasTransition: (before: PlayCanvasState, after: PlayCanvasState) => void;
  onSelectTool: (tool: CanvasTool) => void;
  onChangeSegmentStyle: (style: RouteSegmentStyle) => void;
  onDeleteRouteTemplate: (templateId: string) => void;
  onRequestSaveRouteTemplate: (routeId: string, playerId?: string) => void;
}

const PILL_STYLES: Array<{ id: RouteSegmentStyle; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'curved', label: 'Curved' },
  { id: 'waggle', label: 'Waggle' },
  { id: 'dashed', label: 'Dotted' },
];

export function PlayCanvas({
  canvas,
  activeTool,
  activeSegmentStyle,
  activeColor,
  activeEnding,
  activeZoneShape,
  selectedElement,
  routeTemplates,
  onSelectElement,
  onChangeCanvas,
  onCommitCanvasTransition,
  onSelectTool,
  onChangeSegmentStyle,
  onDeleteRouteTemplate,
  onRequestSaveRouteTemplate,
}: PlayCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageWrapperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);

  const [viewportSize, setViewportSize] = useState({ width: 900, height: 560 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const [draftRoute, setDraftRoute] = useState<DraftRoute | null>(null);
  const [hoverPoint, setHoverPoint] = useState<RoutePoint | null>(null);
  const [snapPreview, setSnapPreview] = useState<SnapPreview | null>(null);
  const [draftZone, setDraftZone] = useState<DraftZone | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<EditingPlayerTarget | null>(null);
  const [quickRoutePlayer, setQuickRoutePlayer] = useState<{
    playerId: string;
    anchorX: number;
    anchorY: number;
    containerWidth: number;
    containerHeight: number;
  } | null>(null);
  const [annotationModal, setAnnotationModal] = useState<AnnotationDraftModal | null>(
    null,
  );

  // Refs for clean drag-to-undo snapshots and gesture tracking
  const dragBeforeRef = useRef<PlayCanvasState | null>(null);
  const activeDragNodeRef = useRef<Konva.Node | null>(null);
  const playerDraggedRef = useRef(false);
  const latestCanvasRef = useRef<PlayCanvasState>(canvas);
  const latestDraftRouteRef = useRef<DraftRoute | null>(draftRoute);

  const isPinchingRef = useRef(false);
  const lastGestureEndRef = useRef(0);
  const pinchStateRef = useRef<{
    dist: number;
    center: { x: number; y: number };
    scale: number;
    panX: number;
    panY: number;
  } | null>(null);
  const singleTouchRef = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    latestCanvasRef.current = canvas;
  }, [canvas]);

  useEffect(() => {
    latestDraftRouteRef.current = draftRoute;
  }, [draftRoute]);

  const isRouteTool =
    activeTool === 'straight' ||
    activeTool === 'curved' ||
    activeTool === 'waggle' ||
    activeTool === 'block';

  const prevIsRouteToolRef = useRef(isRouteTool);

  // Keep draft route active across all route/line tools so users can switch styles mid-draw!
  const activeDraftRoute = isRouteTool ? draftRoute : null;
  const activeDraftZone =
    activeTool === 'zone' && draftZone?.tool === 'zone' ? draftZone : null;

  const viewportPadding = viewportSize.width < 768 ? 8 : 20;
  const fitTransform = useMemo(
    () =>
      computeFitTransform(
        viewportSize.width,
        viewportSize.height,
        STAGE_WIDTH,
        STAGE_HEIGHT,
        viewportPadding,
      ),
    [viewportPadding, viewportSize.height, viewportSize.width],
  );

  const effectiveScale = fitTransform.fitScale * zoom;
  const clampedPan = useMemo(() => {
    if (zoom <= 1.001) {
      return { x: fitTransform.x, y: fitTransform.y };
    }
    return clampViewportPan(
      pan.x,
      pan.y,
      effectiveScale,
      viewportSize.width,
      viewportSize.height,
      STAGE_WIDTH,
      STAGE_HEIGHT,
    );
  }, [
    effectiveScale,
    fitTransform.x,
    fitTransform.y,
    pan.x,
    pan.y,
    viewportSize.height,
    viewportSize.width,
    zoom,
  ]);

  const viewportStateRef = useRef({
    zoom,
    pan: clampedPan,
    fitScale: fitTransform.fitScale,
    effectiveScale,
    viewportW: viewportSize.width,
    viewportH: viewportSize.height,
    activeTool,
  });

  useEffect(() => {
    viewportStateRef.current = {
      zoom,
      pan: clampedPan,
      fitScale: fitTransform.fitScale,
      effectiveScale,
      viewportW: viewportSize.width,
      viewportH: viewportSize.height,
      activeTool,
    };
  }, [
    activeTool,
    clampedPan,
    effectiveScale,
    fitTransform.fitScale,
    viewportSize.height,
    viewportSize.width,
    zoom,
  ]);

  // ResizeObserver for crisp responsive full-viewport Stage fit
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const width = Math.max(240, el.clientWidth);
      const height = Math.max(200, el.clientHeight);
      setViewportSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shouldSuppressTap = useCallback(
    () => isPinchingRef.current || Date.now() - lastGestureEndRef.current < 280,
    [],
  );

  // Field-only pinch-to-zoom, 2-finger pan, 1-finger pan when zoomed, and Ctrl+Wheel zoom
  useEffect(() => {
    const el = stageWrapperRef.current;
    if (!el) return;

    const getTouchPoint = (touch: Touch, rect: DOMRect) => ({
      x: touch.clientX - rect.left,
      y: touch.clientY - rect.top,
    });

    const getPinchMetrics = (t1: Touch, t2: Touch, rect: DOMRect) => {
      const p1 = getTouchPoint(t1, rect);
      const p2 = getTouchPoint(t2, rect);
      return {
        dist: Math.hypot(p2.x - p1.x, p2.y - p1.y),
        center: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
      };
    };

    const onGesturePrevent = (e: Event) => {
      e.preventDefault();
    };

    const onTouchStart = (e: TouchEvent) => {
      const rect = el.getBoundingClientRect();
      const vs = viewportStateRef.current;

      if (e.touches.length >= 2) {
        e.preventDefault();
        isPinchingRef.current = true;
        singleTouchRef.current = null;

        // Cancel any in-progress Konva drag and restore pre-drag snapshot
        if (activeDragNodeRef.current) {
          activeDragNodeRef.current.stopDrag();
          activeDragNodeRef.current = null;
        }
        if (dragBeforeRef.current) {
          const restored = dragBeforeRef.current;
          dragBeforeRef.current = null;
          onChangeCanvas(() => restored, false);
        }
        setDraftZone(null);

        const { dist, center } = getPinchMetrics(e.touches[0], e.touches[1], rect);
        pinchStateRef.current = {
          dist,
          center,
          scale: vs.effectiveScale,
          panX: vs.pan.x,
          panY: vs.pan.y,
        };
        return;
      }

      if (e.touches.length === 1 && vs.zoom > 1.02 && vs.activeTool !== 'zone') {
        const pt = getTouchPoint(e.touches[0], rect);
        singleTouchRef.current = {
          x: pt.x,
          y: pt.y,
          panX: vs.pan.x,
          panY: vs.pan.y,
          moved: false,
        };
      } else {
        singleTouchRef.current = null;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const rect = el.getBoundingClientRect();
      const vs = viewportStateRef.current;

      if (e.touches.length >= 2 && pinchStateRef.current) {
        e.preventDefault();
        const { dist, center } = getPinchMetrics(e.touches[0], e.touches[1], rect);
        const prev = pinchStateRef.current;
        const next = computePinchTransform({
          prevScale: prev.scale,
          prevX: prev.panX,
          prevY: prev.panY,
          prevCenter: prev.center,
          nextCenter: center,
          prevDist: prev.dist,
          nextDist: dist,
          fitScale: vs.fitScale,
          viewportW: vs.viewportW,
          viewportH: vs.viewportH,
          stageW: STAGE_WIDTH,
          stageH: STAGE_HEIGHT,
        });
        setZoom(next.zoom);
        setPan({ x: next.x, y: next.y });
        pinchStateRef.current = {
          dist,
          center,
          scale: vs.fitScale * next.zoom,
          panX: next.x,
          panY: next.y,
        };
        return;
      }

      if (
        e.touches.length === 1 &&
        singleTouchRef.current &&
        !isPinchingRef.current &&
        vs.zoom > 1.02 &&
        vs.activeTool !== 'zone' &&
        !activeDragNodeRef.current
      ) {
        const pt = getTouchPoint(e.touches[0], rect);
        const dx = pt.x - singleTouchRef.current.x;
        const dy = pt.y - singleTouchRef.current.y;
        if (!singleTouchRef.current.moved && Math.hypot(dx, dy) > 10) {
          singleTouchRef.current.moved = true;
        }
        if (singleTouchRef.current.moved) {
          e.preventDefault();
          const clamped = clampViewportPan(
            singleTouchRef.current.panX + dx,
            singleTouchRef.current.panY + dy,
            vs.effectiveScale,
            vs.viewportW,
            vs.viewportH,
            STAGE_WIDTH,
            STAGE_HEIGHT,
          );
          setPan(clamped);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (isPinchingRef.current && e.touches.length < 2) {
        isPinchingRef.current = false;
        pinchStateRef.current = null;
        lastGestureEndRef.current = Date.now();
      }
      if (e.touches.length === 0) {
        if (singleTouchRef.current?.moved) {
          lastGestureEndRef.current = Date.now();
        }
        singleTouchRef.current = null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const vs = viewportStateRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const next = computeZoomAroundPoint({
        currentZoom: vs.zoom,
        targetZoom: vs.zoom * factor,
        focalPoint: { x: e.clientX - rect.left, y: e.clientY - rect.top },
        prevX: vs.pan.x,
        prevY: vs.pan.y,
        fitScale: vs.fitScale,
        viewportW: vs.viewportW,
        viewportH: vs.viewportH,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      setZoom(next.zoom);
      setPan({ x: next.x, y: next.y });
    };

    el.addEventListener('gesturestart', onGesturePrevent, { passive: false });
    el.addEventListener('gesturechange', onGesturePrevent, { passive: false });
    el.addEventListener('gestureend', onGesturePrevent, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      el.removeEventListener('gesturestart', onGesturePrevent);
      el.removeEventListener('gesturechange', onGesturePrevent);
      el.removeEventListener('gestureend', onGesturePrevent);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [onChangeCanvas]);

  const applyButtonZoom = useCallback(
    (targetZoom: number) => {
      const next = computeZoomAroundPoint({
        currentZoom: zoom,
        targetZoom,
        focalPoint: { x: viewportSize.width / 2, y: viewportSize.height / 2 },
        prevX: clampedPan.x,
        prevY: clampedPan.y,
        fitScale: fitTransform.fitScale,
        viewportW: viewportSize.width,
        viewportH: viewportSize.height,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      setZoom(next.zoom);
      setPan({ x: next.x, y: next.y });
    },
    [clampedPan.x, clampedPan.y, fitTransform.fitScale, viewportSize.height, viewportSize.width, zoom],
  );

  const commitDraftRoute = useCallback(
    (
      draft: DraftRoute,
      pointsOverride?: RoutePoint[],
      stylesOverride?: RouteSegmentStyle[],
    ) => {
      const pts = pointsOverride ?? draft.points;
      const segStyles = stylesOverride ?? draft.segmentStyles;
      if (pts.length < 2) return;

      const normalizedStyles =
        segStyles.length === pts.length - 1
          ? segStyles
          : Array.from({ length: pts.length - 1 }, (_, idx) =>
              segStyles[idx] ?? activeSegmentStyle,
            );

      const allCurved = normalizedStyles.every((s) => s === 'curved');
      const allWaggleOrDashed = normalizedStyles.every(
        (s) => s === 'waggle' || s === 'dashed',
      );
      const lineType =
        activeTool === 'block'
          ? 'block'
          : allCurved
            ? 'curved'
            : allWaggleOrDashed
              ? 'waggle'
              : 'straight';

      const newRoute: PlayRoute = {
        id: crypto.randomUUID(),
        playerId: draft.playerId,
        parentRouteId: draft.parentRouteId,
        parentAnchor: draft.parentAnchor,
        lineType,
        waggleStyle:
          lineType === 'waggle'
            ? normalizedStyles[0] === 'dashed'
              ? 'dashed'
              : 'zigzag'
            : undefined,
        segmentStyles: normalizedStyles,
        ending: activeEnding,
        color: activeColor,
        strokeWidth: lineType === 'block' ? 3.2 : 3,
        points: pts,
      };

      onChangeCanvas(
        (prev) => ({
          ...prev,
          routes: [...prev.routes, newRoute],
        }),
        true,
      );
      onSelectElement({ kind: 'route', id: newRoute.id });
    },
    [activeColor, activeEnding, activeSegmentStyle, activeTool, onChangeCanvas, onSelectElement],
  );

  const finishDraftRoute = useCallback(
    (
      pointsOverride?: RoutePoint[],
      stylesOverride?: RouteSegmentStyle[],
      draftOverride?: DraftRoute,
      options?: { preserveDraft?: boolean },
    ) => {
      const targetDraft = draftOverride ?? activeDraftRoute;
      if (!targetDraft) return;
      commitDraftRoute(targetDraft, pointsOverride, stylesOverride);
      if (!options?.preserveDraft) {
        setDraftRoute(null);
        setHoverPoint(null);
        setSnapPreview(null);
      }
    },
    [activeDraftRoute, commitDraftRoute],
  );

  // Auto-commit an in-progress draft when switching from a route tool to a non-route tool
  useEffect(() => {
    const wasRouteTool = prevIsRouteToolRef.current;
    prevIsRouteToolRef.current = isRouteTool;
    if (wasRouteTool && !isRouteTool && latestDraftRouteRef.current) {
      const pending = latestDraftRouteRef.current;
      if (pending.points.length >= 2) {
        commitDraftRoute(pending);
      }
      setDraftRoute(null);
      setHoverPoint(null);
      setSnapPreview(null);
    }
  }, [commitDraftRoute, isRouteTool]);

  const popLastDraftPoint = useCallback(() => {
    setDraftRoute((prev) => {
      if (!prev || prev.points.length <= 1) return prev;
      return {
        ...prev,
        points: prev.points.slice(0, -1),
        segmentStyles: prev.segmentStyles.slice(0, -1),
      };
    });
  }, []);

  // Enter / Backspace / Escape keyboard shortcuts for active route draft
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'Enter' && activeDraftRoute) {
        e.preventDefault();
        finishDraftRoute();
      } else if (e.key === 'Backspace' && activeDraftRoute) {
        if (activeDraftRoute.points.length > 1) {
          e.preventDefault();
          popLastDraftPoint();
        }
      } else if (e.key === 'Escape') {
        if (quickRoutePlayer) {
          e.preventDefault();
          setQuickRoutePlayer(null);
        } else if (activeDraftRoute) {
          e.preventDefault();
          setDraftRoute(null);
          setHoverPoint(null);
        } else if (selectedElement) {
          onSelectElement(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeDraftRoute,
    finishDraftRoute,
    onSelectElement,
    popLastDraftPoint,
    quickRoutePlayer,
    selectedElement,
  ]);

  const getYardPointer = useCallback((): RoutePoint | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pos = stage.getRelativePointerPosition();
    if (!pos) return null;
    const raw = canvasToYard(pos.x, pos.y);
    return clampFieldYard(
      snapValue(raw.x, canvas.snapStepYards, canvas.gridSnap),
      snapValue(raw.y, canvas.snapStepYards, canvas.gridSnap),
    );
  }, [canvas.gridSnap, canvas.snapStepYards]);

  const getUnsnappedYardPointer = useCallback((): RoutePoint | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pos = stage.getRelativePointerPosition();
    if (!pos) return null;
    const raw = canvasToYard(pos.x, pos.y);
    return clampFieldYard(raw.x, raw.y);
  }, []);

  const findNearestOffensePlayer = useCallback(
    (pt: RoutePoint, maxRadiusYards = 1.6): PlayPlayer | null => {
      let best: PlayPlayer | null = null;
      let bestDist = maxRadiusYards;
      for (const p of canvas.offense) {
        const d = Math.hypot(p.x - pt.x, p.y - pt.y);
        if (d <= bestDist) {
          bestDist = d;
          best = p;
        }
      }
      return best;
    },
    [canvas.offense],
  );

  const handleStagePointerDown = (
    e: Konva.KonvaEventObject<MouseEvent | TouchEvent>,
    isTouch: boolean,
  ) => {
    if (shouldSuppressTap()) return;
    if (!isTouch && (e.evt as MouseEvent).button !== 0) return;

    if (activeTool === 'zone') {
      const pt = getYardPointer();
      if (!pt) return;
      setDraftZone({
        tool: 'zone',
        startX: pt.x,
        startY: pt.y,
        endX: pt.x,
        endY: pt.y,
      });
      return;
    }

    if (activeTool === 'select' && e.target === e.target.getStage()) {
      onSelectElement(null);
      setQuickRoutePlayer(null);
    }
  };

  const handleStageMouseMove = (isTouch = false) => {
    if (isPinchingRef.current) return;
    if (activeDraftZone) {
      const pt = getYardPointer();
      if (pt) {
        setDraftZone((prev) => (prev ? { ...prev, endX: pt.x, endY: pt.y } : null));
      }
      return;
    }
    if (isTouch) return;
    if (activeDraftRoute) {
      const pt = getYardPointer();
      if (pt) setHoverPoint(pt);
      if (snapPreview) setSnapPreview(null);
      return;
    }
    if (isRouteTool) {
      const rawPt = getUnsnappedYardPointer();
      if (!rawPt) {
        if (snapPreview) setSnapPreview(null);
        return;
      }
      const nearPlayer = findNearestOffensePlayer(rawPt, 1.6);
      if (nearPlayer) {
        setSnapPreview({ kind: 'player', point: { x: nearPlayer.x, y: nearPlayer.y } });
        return;
      }
      const nearRoute = findNearestRouteAnchor(rawPt, canvas.routes, 1.2);
      if (nearRoute) {
        setSnapPreview({ kind: 'route', point: nearRoute.point });
        return;
      }
      if (snapPreview) setSnapPreview(null);
    }
  };

  const handleStageMouseUp = () => {
    if (activeDraftZone) {
      const minX = Math.min(activeDraftZone.startX, activeDraftZone.endX);
      const maxX = Math.max(activeDraftZone.startX, activeDraftZone.endX);
      const minY = Math.min(activeDraftZone.startY, activeDraftZone.endY);
      const maxY = Math.max(activeDraftZone.startY, activeDraftZone.endY);
      const width = roundYard(maxX - minX);
      const height = roundYard(maxY - minY);

      if (width >= 1 && height >= 1) {
        const newZone: PlayZone = {
          id: crypto.randomUUID(),
          shape: activeZoneShape,
          x: activeZoneShape === 'rect' ? minX : roundYard((minX + maxX) / 2),
          y: activeZoneShape === 'rect' ? minY : roundYard((minY + maxY) / 2),
          width,
          height,
          fill: activeColor,
          stroke: activeColor,
          opacity: 0.18,
        };
        onChangeCanvas(
          (prev) => ({
            ...prev,
            zones: [...prev.zones, newZone],
          }),
          true,
        );
        onSelectElement({ kind: 'zone', id: newZone.id });
        onSelectTool('select');
      }
      setDraftZone(null);
    }
  };

  const handleStageSelectOrPlot = (
    e: Konva.KonvaEventObject<MouseEvent | TouchEvent>,
    isTouch: boolean,
  ) => {
    if (shouldSuppressTap()) return;
    if (!isTouch && (e.evt as MouseEvent).button !== 0) return;

    if (activeTool === 'text') {
      const pt = getYardPointer();
      if (!pt) return;
      setAnnotationModal({
        mode: 'create',
        x: pt.x,
        y: pt.y,
        text: '',
        color: activeColor,
        fontSize: 15,
      });
      return;
    }

    if (!isRouteTool) return;
    // Ignore the second click of a desktop double-click so onDblClick cleanly terminates
    if (!isTouch && (e.evt as MouseEvent).detail >= 2) return;

    const pt = getYardPointer();
    const rawPt = getUnsnappedYardPointer() ?? pt;
    if (!pt || !rawPt) return;

    if (!activeDraftRoute) {
      const snappedPlayer = findNearestOffensePlayer(rawPt, isTouch ? 2.2 : 1.6);
      if (snappedPlayer) {
        const startPt = { x: snappedPlayer.x, y: snappedPlayer.y };
        setDraftRoute({
          playerId: snappedPlayer.id,
          points: [startPt],
          segmentStyles: [],
        });
        setHoverPoint(isTouch ? null : startPt);
        setSnapPreview(null);
        return;
      }

      const routeAnchor = findNearestRouteAnchor(rawPt, canvas.routes, isTouch ? 1.6 : 1.2);
      if (routeAnchor) {
        setDraftRoute({
          playerId: routeAnchor.route.playerId,
          parentRouteId: routeAnchor.route.id,
          parentAnchor: {
            routeId: routeAnchor.route.id,
            segmentIndex: routeAnchor.segmentIndex,
            t: routeAnchor.t,
          },
          points: [routeAnchor.point],
          segmentStyles: [],
        });
        setHoverPoint(isTouch ? null : routeAnchor.point);
        setSnapPreview(null);
        return;
      }

      setDraftRoute({
        points: [pt],
        segmentStyles: [],
      });
      setHoverPoint(isTouch ? null : pt);
      setSnapPreview(null);
      return;
    }

    const lastPt = activeDraftRoute.points[activeDraftRoute.points.length - 1];
    if (distanceYards(lastPt, pt) < 0.25) return;

    setDraftRoute((prev) =>
      prev
        ? {
            ...prev,
            points: [...prev.points, pt],
            segmentStyles: [...prev.segmentStyles, activeSegmentStyle],
          }
        : null,
    );
  };

  const handleStageDblClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (!activeDraftRoute || shouldSuppressTap()) return;
    e.cancelBubble = true;
    const pt = getYardPointer();
    let finalPoints = activeDraftRoute.points;
    let finalStyles = activeDraftRoute.segmentStyles;
    if (pt) {
      const last = finalPoints[finalPoints.length - 1];
      if (distanceYards(last, pt) >= 0.35) {
        finalPoints = [...finalPoints, pt];
        finalStyles = [...finalStyles, activeSegmentStyle];
      }
    }
    finishDraftRoute(finalPoints, finalStyles);
  };

  const handlePlayerClickInRouteMode = (player: PlayPlayer, isTouch = false) => {
    if (!isRouteTool || shouldSuppressTap()) return;
    const transition = resolvePlayerTapTransition(activeDraftRoute, player);
    const playerPt = { x: player.x, y: player.y };

    if (transition.action === 'finish-and-start') {
      finishDraftRoute(undefined, undefined, transition.commitDraft, {
        preserveDraft: true,
      });
      setDraftRoute(transition.nextDraft);
      setHoverPoint(isTouch ? null : playerPt);
      setSnapPreview(null);
      return;
    }

    if (transition.action === 'start' || transition.action === 'switch') {
      setDraftRoute(transition.nextDraft);
      setHoverPoint(isTouch ? null : playerPt);
      setSnapPreview(null);
      return;
    }

    if (transition.action === 'cancel') {
      setDraftRoute(null);
      setHoverPoint(null);
      setSnapPreview(null);
    }
  };

  const handleOffenseDragMove = (
    player: PlayPlayer,
    e: Konva.KonvaEventObject<DragEvent>,
  ) => {
    const raw = canvasToYard(e.target.x(), e.target.y());
    const snapped = clampFieldYard(
      snapValue(raw.x, canvas.snapStepYards, canvas.gridSnap),
      snapValue(raw.y, canvas.snapStepYards, canvas.gridSnap),
    );
    const nextPos = yardToCanvas(snapped.x, snapped.y);
    e.target.position({ x: nextPos.cx, y: nextPos.cy });

    onChangeCanvas((prev) => {
      const moved = translatePlayerAndAttachedRoutes(
        prev.offense,
        prev.routes,
        player.id,
        snapped.x,
        snapped.y,
      );
      if (moved.offense === prev.offense && moved.routes === prev.routes) {
        return prev;
      }
      return {
        ...prev,
        offense: moved.offense,
        routes: moved.routes,
      };
    }, false);
  };

  const handleDefenseDragMove = (
    def: DefensePlayer,
    e: Konva.KonvaEventObject<DragEvent>,
  ) => {
    const raw = canvasToYard(e.target.x(), e.target.y());
    const snapped = clampFieldYard(
      snapValue(raw.x, canvas.snapStepYards, canvas.gridSnap),
      snapValue(raw.y, canvas.snapStepYards, canvas.gridSnap),
    );
    const nextPos = yardToCanvas(snapped.x, snapped.y);
    e.target.position({ x: nextPos.cx, y: nextPos.cy });

    onChangeCanvas(
      (prev) => ({
        ...prev,
        defense: prev.defense.map((d) =>
          d.id === def.id ? { ...d, x: snapped.x, y: snapped.y } : d,
        ),
      }),
      false,
    );
  };

  const renderDraftPreview = () => {
    if (!activeDraftRoute || activeDraftRoute.points.length === 0) return null;
    const pts = hoverPoint
      ? [...activeDraftRoute.points, hoverPoint]
      : activeDraftRoute.points;
    if (pts.length < 2) {
      const start = yardToCanvas(pts[0].x, pts[0].y);
      return (
        <Circle
          x={start.cx}
          y={start.cy}
          radius={5}
          fill={activeColor}
          opacity={0.75}
          listening={false}
        />
      );
    }

    const previewStyles: RouteSegmentStyle[] = hoverPoint
      ? [...activeDraftRoute.segmentStyles, activeSegmentStyle]
      : activeDraftRoute.segmentStyles;
    const runs = groupRouteSegmentRuns(pts, previewStyles);

    return (
      <Group listening={false}>
        {runs.map((run) => {
          const flat = routePointsToCanvasFlat(run.points);
          if (flat.length < 4) return null;
          const drawPts = run.style === 'waggle' ? buildZigzagPoints(flat) : flat;
          return (
            <Line
              key={`draft-run-${run.startSegmentIndex}-${run.style}`}
              points={drawPts}
              stroke={activeColor}
              strokeWidth={3}
              opacity={0.82}
              tension={run.style === 'curved' ? 0.45 : 0}
              dash={run.style === 'dashed' ? [9, 6] : undefined}
              lineCap="round"
              lineJoin="round"
              listening={false}
            />
          );
        })}
        {activeDraftRoute.points.slice(1).map((wp, idx) => {
          const { cx, cy } = yardToCanvas(wp.x, wp.y);
          return (
            <Circle
              key={`draft-wp-${idx + 1}`}
              x={cx}
              y={cy}
              radius={4.5}
              fill={activeColor}
              stroke="#FFFFFF"
              strokeWidth={1.8}
              listening={false}
            />
          );
        })}
      </Group>
    );
  };

  const renderSnapPreview = () => {
    if (!isRouteTool || activeDraftRoute || !snapPreview) return null;
    const { cx, cy } = yardToCanvas(snapPreview.point.x, snapPreview.point.y);
    const isPlayer = snapPreview.kind === 'player';
    return (
      <Group listening={false}>
        <Circle
          x={cx}
          y={cy}
          radius={isPlayer ? 18 : 9}
          stroke={isPlayer ? '#2563EB' : '#D97706'}
          strokeWidth={2}
          dash={[4, 3]}
          opacity={0.85}
        />
        {!isPlayer && (
          <Circle x={cx} y={cy} radius={3.5} fill="#D97706" opacity={0.95} />
        )}
      </Group>
    );
  };

  const renderDraftZonePreview = () => {
    if (!activeDraftZone) return null;
    const minX = Math.min(activeDraftZone.startX, activeDraftZone.endX);
    const maxX = Math.max(activeDraftZone.startX, activeDraftZone.endX);
    const minY = Math.min(activeDraftZone.startY, activeDraftZone.endY);
    const maxY = Math.max(activeDraftZone.startY, activeDraftZone.endY);
    const wPx = Math.max(6, (maxX - minX) * PX_PER_YARD);
    const hPx = Math.max(6, (maxY - minY) * PX_PER_YARD);

    if (activeZoneShape === 'rect') {
      const topLeft = yardToCanvas(minX, maxY);
      return (
        <Rect
          x={topLeft.cx}
          y={topLeft.cy}
          width={wPx}
          height={hPx}
          fill={activeColor}
          stroke={activeColor}
          strokeWidth={1.8}
          dash={[6, 4]}
          opacity={0.2}
          listening={false}
        />
      );
    }

    const center = yardToCanvas((minX + maxX) / 2, (minY + maxY) / 2);
    return (
      <Ellipse
        x={center.cx}
        y={center.cy}
        radiusX={wPx / 2}
        radiusY={hPx / 2}
        fill={activeColor}
        stroke={activeColor}
        strokeWidth={1.8}
        dash={[6, 4]}
        opacity={0.2}
        listening={false}
      />
    );
  };

  const cursorClass =
    activeTool === 'select'
      ? 'cursor-default'
      : activeTool === 'text'
        ? 'cursor-text'
        : 'cursor-crosshair';

  const activeDraftPlayerId = activeDraftRoute?.playerId;
  const activeDraftPlayer = activeDraftPlayerId
    ? canvas.offense.find((p) => p.id === activeDraftPlayerId)
    : undefined;

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-0 flex-1 overflow-hidden bg-[#0B172A]"
    >
      {/* Active route drawing helper pill with mid-route style switcher */}
      {activeDraftRoute && (
        <div className="absolute top-3 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#253D63] bg-[#0F223D]/95 px-2.5 py-1.5 text-xs text-slate-200 shadow-xl backdrop-blur sm:rounded-full sm:px-3">
          <div className="flex items-center gap-1.5 pr-0.5">
            {activeDraftPlayer && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-blue-400/70 bg-blue-600 px-1.5 text-[10px] font-bold text-white">
                {activeDraftPlayer.label}
              </span>
            )}
            <span className="font-mono text-[11px] whitespace-nowrap text-slate-300">
              {activeDraftRoute.points.length <= 1
                ? 'Tap field to draw'
                : `${activeDraftRoute.points.length}pt${
                    activeDraftRoute.parentRouteId ? ' · Branch' : ''
                  }`}
            </span>
          </div>

          <div className="flex items-center gap-0.5 rounded-full bg-[#0B172A] p-0.5">
            {PILL_STYLES.map((st) => (
              <button
                key={st.id}
                id={`pill-style-${st.id}`}
                type="button"
                onClick={() => onChangeSegmentStyle(st.id)}
                className={`rounded-full px-2 py-1 text-[11px] font-semibold transition sm:py-0.5 ${
                  activeSegmentStyle === st.id
                    ? 'bg-[#B91C1C] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {activeDraftRoute.points.length > 1 && (
            <button
              id="btn-undo-route-pt"
              type="button"
              onClick={popLastDraftPoint}
              title="Undo last waypoint (Backspace)"
              className="flex items-center gap-1 rounded-full border border-[#253D63] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 sm:px-2 sm:py-0.5"
            >
              <Undo2 className="h-3 w-3" />
              <span>Undo Pt</span>
            </button>
          )}

          {activeDraftRoute.points.length >= 2 && (
            <button
              id="btn-finish-route-draft"
              type="button"
              onClick={() => finishDraftRoute()}
              className="flex items-center gap-1 rounded-full bg-[#B91C1C] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#991B1B] sm:px-2.5 sm:py-0.5"
            >
              <Check className="h-3 w-3" />
              <span>Done</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setDraftRoute(null);
              setHoverPoint(null);
            }}
            className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white sm:p-0.5"
            title="Cancel (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Full-Viewport Interactive Field Stage (pinch-zoom & pan strictly scoped here) */}
      <div
        ref={stageWrapperRef}
        className={`absolute inset-0 touch-none overscroll-contain select-none ${cursorClass}`}
      >
        <Stage
          ref={stageRef}
          width={viewportSize.width}
          height={viewportSize.height}
          x={clampedPan.x}
          y={clampedPan.y}
          scaleX={effectiveScale}
          scaleY={effectiveScale}
          onMouseDown={(e) => handleStagePointerDown(e, false)}
          onTouchStart={(e) => handleStagePointerDown(e, true)}
          onMouseMove={() => handleStageMouseMove(false)}
          onTouchMove={() => handleStageMouseMove(true)}
          onMouseLeave={() => setSnapPreview(null)}
          onMouseUp={handleStageMouseUp}
          onTouchEnd={handleStageMouseUp}
          onClick={(e) => handleStageSelectOrPlot(e, false)}
          onTap={(e) => handleStageSelectOrPlot(e, true)}
          onDblClick={handleStageDblClick}
        >
          <FieldLayer
            fieldView={canvas.fieldView}
            ballPlacement={canvas.ballPlacement}
            gridSnap={canvas.gridSnap}
            snapStepYards={canvas.snapStepYards}
          />

          <Layer>
            {/* 1. Shaded Zones */}
            {canvas.zones.map((zone) => {
              const isSelected =
                selectedElement?.kind === 'zone' && selectedElement.id === zone.id;
              const isRect = zone.shape === 'rect';
              const pos = isRect
                ? yardToCanvas(zone.x, zone.y + zone.height)
                : yardToCanvas(zone.x, zone.y);
              const wPx = zone.width * PX_PER_YARD;
              const hPx = zone.height * PX_PER_YARD;

              const cornerHandlePos = isRect
                ? yardToCanvas(zone.x + zone.width, zone.y)
                : yardToCanvas(zone.x + zone.width / 2, zone.y - zone.height / 2);

              return (
                <Group key={zone.id}>
                  {isRect ? (
                    <Rect
                      x={pos.cx}
                      y={pos.cy}
                      width={wPx}
                      height={hPx}
                      fill={zone.fill}
                      stroke={isSelected ? '#2563EB' : zone.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      dash={[6, 4]}
                      opacity={zone.opacity}
                      cornerRadius={6}
                      draggable={activeTool === 'select'}
                      dragDistance={6}
                      listening={activeTool === 'select'}
                      onClick={(e) => {
                        if (activeTool !== 'select' || shouldSuppressTap()) return;
                        e.cancelBubble = true;
                        onSelectElement({ kind: 'zone', id: zone.id });
                      }}
                      onTap={(e) => {
                        if (activeTool !== 'select' || shouldSuppressTap()) return;
                        e.cancelBubble = true;
                        onSelectElement({ kind: 'zone', id: zone.id });
                      }}
                      onDragStart={(e) => {
                        activeDragNodeRef.current = e.target;
                        dragBeforeRef.current = latestCanvasRef.current;
                      }}
                      onDragMove={(e) => {
                        const topLeftYard = canvasToYard(e.target.x(), e.target.y());
                        const nextX = snapValue(
                          topLeftYard.x,
                          canvas.snapStepYards,
                          canvas.gridSnap,
                        );
                        const nextY = snapValue(
                          topLeftYard.y - zone.height,
                          canvas.snapStepYards,
                          canvas.gridSnap,
                        );
                        const snappedCanvas = yardToCanvas(nextX, nextY + zone.height);
                        e.target.position({ x: snappedCanvas.cx, y: snappedCanvas.cy });
                        onChangeCanvas(
                          (prev) => ({
                            ...prev,
                            zones: prev.zones.map((z) =>
                              z.id === zone.id ? { ...z, x: nextX, y: nextY } : z,
                            ),
                          }),
                          false,
                        );
                      }}
                      onDragEnd={() => {
                        activeDragNodeRef.current = null;
                        if (dragBeforeRef.current) {
                          onCommitCanvasTransition(
                            dragBeforeRef.current,
                            latestCanvasRef.current,
                          );
                          dragBeforeRef.current = null;
                        }
                      }}
                    />
                  ) : (
                    <Ellipse
                      x={pos.cx}
                      y={pos.cy}
                      radiusX={wPx / 2}
                      radiusY={hPx / 2}
                      fill={zone.fill}
                      stroke={isSelected ? '#2563EB' : zone.stroke}
                      strokeWidth={isSelected ? 2.5 : 1.8}
                      dash={[6, 4]}
                      opacity={zone.opacity}
                      draggable={activeTool === 'select'}
                      dragDistance={6}
                      listening={activeTool === 'select'}
                      onClick={(e) => {
                        if (activeTool !== 'select' || shouldSuppressTap()) return;
                        e.cancelBubble = true;
                        onSelectElement({ kind: 'zone', id: zone.id });
                      }}
                      onTap={(e) => {
                        if (activeTool !== 'select' || shouldSuppressTap()) return;
                        e.cancelBubble = true;
                        onSelectElement({ kind: 'zone', id: zone.id });
                      }}
                      onDragStart={(e) => {
                        activeDragNodeRef.current = e.target;
                        dragBeforeRef.current = latestCanvasRef.current;
                      }}
                      onDragMove={(e) => {
                        const raw = canvasToYard(e.target.x(), e.target.y());
                        const nextX = snapValue(
                          raw.x,
                          canvas.snapStepYards,
                          canvas.gridSnap,
                        );
                        const nextY = snapValue(
                          raw.y,
                          canvas.snapStepYards,
                          canvas.gridSnap,
                        );
                        const snappedCanvas = yardToCanvas(nextX, nextY);
                        e.target.position({ x: snappedCanvas.cx, y: snappedCanvas.cy });
                        onChangeCanvas(
                          (prev) => ({
                            ...prev,
                            zones: prev.zones.map((z) =>
                              z.id === zone.id ? { ...z, x: nextX, y: nextY } : z,
                            ),
                          }),
                          false,
                        );
                      }}
                      onDragEnd={() => {
                        activeDragNodeRef.current = null;
                        if (dragBeforeRef.current) {
                          onCommitCanvasTransition(
                            dragBeforeRef.current,
                            latestCanvasRef.current,
                          );
                          dragBeforeRef.current = null;
                        }
                      }}
                    />
                  )}

                  {/* Bottom-right resize handle for selected zone */}
                  {isSelected && activeTool === 'select' && (
                    <Circle
                      x={cornerHandlePos.cx}
                      y={cornerHandlePos.cy}
                      radius={6}
                      hitStrokeWidth={22}
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth={2}
                      draggable
                      onMouseDown={(e) => {
                        e.cancelBubble = true;
                      }}
                      onTouchStart={(e) => {
                        e.cancelBubble = true;
                      }}
                      onDragStart={(e) => {
                        activeDragNodeRef.current = e.target;
                        dragBeforeRef.current = latestCanvasRef.current;
                      }}
                      onDragMove={(e) => {
                        const cornerYard = canvasToYard(e.target.x(), e.target.y());
                        if (isRect) {
                          const nextW = Math.max(
                            1.5,
                            roundYard(cornerYard.x - zone.x),
                          );
                          const topEdgeY = zone.y + zone.height;
                          const nextH = Math.max(
                            1.5,
                            roundYard(topEdgeY - cornerYard.y),
                          );
                          const nextY = roundYard(topEdgeY - nextH);
                          onChangeCanvas(
                            (prev) => ({
                              ...prev,
                              zones: prev.zones.map((z) =>
                                z.id === zone.id
                                  ? { ...z, y: nextY, width: nextW, height: nextH }
                                  : z,
                              ),
                            }),
                            false,
                          );
                        } else {
                          const nextW = Math.max(
                            2,
                            roundYard(Math.abs(cornerYard.x - zone.x) * 2),
                          );
                          const nextH = Math.max(
                            2,
                            roundYard(Math.abs(zone.y - cornerYard.y) * 2),
                          );
                          onChangeCanvas(
                            (prev) => ({
                              ...prev,
                              zones: prev.zones.map((z) =>
                                z.id === zone.id
                                  ? { ...z, width: nextW, height: nextH }
                                  : z,
                              ),
                            }),
                            false,
                          );
                        }
                      }}
                      onDragEnd={() => {
                        activeDragNodeRef.current = null;
                        if (dragBeforeRef.current) {
                          onCommitCanvasTransition(
                            dragBeforeRef.current,
                            latestCanvasRef.current,
                          );
                          dragBeforeRef.current = null;
                        }
                      }}
                    />
                  )}
                </Group>
              );
            })}

            {renderDraftZonePreview()}

            {/* 2. Routes & Blocking Lines */}
            {canvas.routes.map((route) => (
              <RouteShape
                key={route.id}
                route={route}
                isSelected={
                  selectedElement?.kind === 'route' && selectedElement.id === route.id
                }
                canInteract={activeTool === 'select'}
                gridSnap={canvas.gridSnap}
                snapStepYards={canvas.snapStepYards}
                onSelect={(id) => onSelectElement({ kind: 'route', id })}
                onUpdatePoint={(routeId, ptIdx, nextX, nextY) => {
                  if (!dragBeforeRef.current) {
                    dragBeforeRef.current = latestCanvasRef.current;
                  }
                  onChangeCanvas((prev) => {
                    const targetRoute = prev.routes.find((r) => r.id === routeId);
                    if (!targetRoute) return prev;
                    const nextPoints = targetRoute.points.map((pt, idx) =>
                      idx === ptIdx ? { x: nextX, y: nextY } : pt,
                    );
                    return {
                      ...prev,
                      routes: translateRouteWithDescendants(
                        prev.routes,
                        routeId,
                        nextPoints,
                      ),
                    };
                  }, false);
                }}
                onCommit={() => {
                  if (dragBeforeRef.current) {
                    onCommitCanvasTransition(
                      dragBeforeRef.current,
                      latestCanvasRef.current,
                    );
                    dragBeforeRef.current = null;
                  }
                }}
              />
            ))}

            {renderDraftPreview()}
            {renderSnapPreview()}

            {/* 3. Offensive 12 Players */}
            {canvas.offense.map((player) => {
              const { cx, cy } = yardToCanvas(player.x, player.y);
              const isSelectedForDraw = activeDraftPlayerId === player.id;
              const fontSize =
                player.label.length >= 4 ? 9 : player.label.length === 3 ? 10 : 11;

              const openQuickRoute = () => {
                setQuickRoutePlayer({
                  playerId: player.id,
                  anchorX: clampedPan.x + cx * effectiveScale,
                  anchorY: clampedPan.y + cy * effectiveScale,
                  containerWidth: viewportSize.width,
                  containerHeight: viewportSize.height,
                });
              };

              const openOffenseEdit = () => {
                setQuickRoutePlayer(null);
                setEditingPlayer({
                  kind: 'offense',
                  id: player.id,
                  label: player.label,
                  shape: player.shape,
                  fill: player.fill,
                  stroke: player.stroke,
                  textColor: player.textColor,
                });
              };

              return (
                <Group
                  key={player.id}
                  x={cx}
                  y={cy}
                  draggable={activeTool === 'select'}
                  dragDistance={6}
                  onClick={(e) => {
                    if (shouldSuppressTap()) return;
                    if (isRouteTool) {
                      if (e.evt.detail >= 2) return;
                      e.cancelBubble = true;
                      handlePlayerClickInRouteMode(player, false);
                      return;
                    }
                    if (activeTool === 'select') {
                      if (e.evt.detail >= 2) return;
                      if (playerDraggedRef.current) {
                        playerDraggedRef.current = false;
                        return;
                      }
                      e.cancelBubble = true;
                      openQuickRoute();
                    }
                  }}
                  onTap={(e) => {
                    if (shouldSuppressTap()) return;
                    if (isRouteTool) {
                      e.cancelBubble = true;
                      handlePlayerClickInRouteMode(player, true);
                      return;
                    }
                    if (activeTool === 'select') {
                      if (playerDraggedRef.current) {
                        playerDraggedRef.current = false;
                        return;
                      }
                      e.cancelBubble = true;
                      openQuickRoute();
                    }
                  }}
                  onDblClick={(e) => {
                    if (isRouteTool || shouldSuppressTap()) return;
                    e.cancelBubble = true;
                    openOffenseEdit();
                  }}
                  onDblTap={(e) => {
                    if (isRouteTool || shouldSuppressTap()) return;
                    e.cancelBubble = true;
                    openOffenseEdit();
                  }}
                  onDragStart={(e) => {
                    activeDragNodeRef.current = e.target;
                    playerDraggedRef.current = false;
                    setQuickRoutePlayer(null);
                    dragBeforeRef.current = latestCanvasRef.current;
                  }}
                  onDragMove={(e) => {
                    playerDraggedRef.current = true;
                    handleOffenseDragMove(player, e);
                  }}
                  onDragEnd={() => {
                    activeDragNodeRef.current = null;
                    if (dragBeforeRef.current) {
                      onCommitCanvasTransition(
                        dragBeforeRef.current,
                        latestCanvasRef.current,
                      );
                      dragBeforeRef.current = null;
                    }
                  }}
                >
                  {/* Selection Highlight Halo when drawing route from this player */}
                  {isSelectedForDraw &&
                    (player.shape === 'square' ? (
                      <>
                        <Rect
                          x={-19}
                          y={-19}
                          width={38}
                          height={38}
                          cornerRadius={8}
                          fill="#2563EB"
                          opacity={0.22}
                          listening={false}
                        />
                        <Rect
                          x={-19}
                          y={-19}
                          width={38}
                          height={38}
                          cornerRadius={8}
                          stroke="#2563EB"
                          strokeWidth={2.5}
                          dash={[5, 3]}
                          listening={false}
                        />
                      </>
                    ) : (
                      <>
                        <Circle
                          x={0}
                          y={0}
                          radius={21}
                          fill="#2563EB"
                          opacity={0.22}
                          listening={false}
                        />
                        <Circle
                          x={0}
                          y={0}
                          radius={21}
                          stroke="#2563EB"
                          strokeWidth={2.5}
                          dash={[5, 3]}
                          listening={false}
                        />
                      </>
                    ))}

                  {/* Invisible finger-friendly touch target */}
                  <Circle x={0} y={0} radius={18} fill="transparent" />

                  {player.shape === 'square' ? (
                    <Rect
                      x={-13}
                      y={-13}
                      width={26}
                      height={26}
                      cornerRadius={4}
                      fill={player.fill}
                      stroke={isSelectedForDraw ? '#1D4ED8' : player.stroke}
                      strokeWidth={isSelectedForDraw ? 3 : 2.2}
                    />
                  ) : (
                    <Circle
                      x={0}
                      y={0}
                      radius={14}
                      fill={player.fill}
                      stroke={isSelectedForDraw ? '#1D4ED8' : player.stroke}
                      strokeWidth={isSelectedForDraw ? 3 : 2.2}
                    />
                  )}

                  <Text
                    x={-16}
                    y={-fontSize / 2 - 1}
                    width={32}
                    align="center"
                    text={player.label}
                    fontSize={fontSize}
                    fontFamily="Inter, sans-serif"
                    fontStyle="bold"
                    fill={player.textColor}
                    listening={false}
                  />
                </Group>
              );
            })}

            {/* 4. Defensive Overlay (Customizable) */}
            {canvas.showDefense &&
              canvas.defense.map((def) => {
                const { cx, cy } = yardToCanvas(def.x, def.y);
                const fontSize = def.label.length >= 3 ? 9.5 : 11;
                const defShape = def.shape ?? 'circle';
                const defFill = def.fill ?? '#FEF2F2';
                const defStroke = def.stroke ?? '#B91C1C';
                const defTextColor = def.textColor ?? '#991B1B';

                const openDefenseEdit = () => {
                  setQuickRoutePlayer(null);
                  setEditingPlayer({
                    kind: 'defense',
                    id: def.id,
                    label: def.label,
                    shape: defShape,
                    group: def.group,
                    fill: defFill,
                    stroke: defStroke,
                    textColor: defTextColor,
                  });
                };

                return (
                  <Group
                    key={def.id}
                    x={cx}
                    y={cy}
                    draggable={activeTool === 'select'}
                    dragDistance={6}
                    onTap={(e) => {
                      if (activeTool !== 'select' || shouldSuppressTap()) return;
                      if (playerDraggedRef.current) {
                        playerDraggedRef.current = false;
                        return;
                      }
                      e.cancelBubble = true;
                      openDefenseEdit();
                    }}
                    onDblClick={(e) => {
                      if (isRouteTool || shouldSuppressTap()) return;
                      e.cancelBubble = true;
                      openDefenseEdit();
                    }}
                    onDblTap={(e) => {
                      if (isRouteTool || shouldSuppressTap()) return;
                      e.cancelBubble = true;
                      openDefenseEdit();
                    }}
                    onDragStart={(e) => {
                      activeDragNodeRef.current = e.target;
                      playerDraggedRef.current = false;
                      dragBeforeRef.current = latestCanvasRef.current;
                    }}
                    onDragMove={(e) => {
                      playerDraggedRef.current = true;
                      handleDefenseDragMove(def, e);
                    }}
                    onDragEnd={() => {
                      activeDragNodeRef.current = null;
                      if (dragBeforeRef.current) {
                        onCommitCanvasTransition(
                          dragBeforeRef.current,
                          latestCanvasRef.current,
                        );
                        dragBeforeRef.current = null;
                      }
                    }}
                  >
                    {/* Invisible finger-friendly touch target */}
                    <Circle x={0} y={0} radius={18} fill="transparent" />

                    {defShape === 'square' ? (
                      <Rect
                        x={-12.5}
                        y={-12.5}
                        width={25}
                        height={25}
                        cornerRadius={4}
                        fill={defFill}
                        stroke={defStroke}
                        strokeWidth={2}
                      />
                    ) : (
                      <Circle
                        x={0}
                        y={0}
                        radius={13}
                        fill={defFill}
                        stroke={defStroke}
                        strokeWidth={2}
                      />
                    )}
                    <Text
                      x={-15}
                      y={-fontSize / 2 - 1}
                      width={30}
                      align="center"
                      text={def.label}
                      fontSize={fontSize}
                      fontFamily="Inter, sans-serif"
                      fontStyle="bold"
                      fill={defTextColor}
                      listening={false}
                    />
                  </Group>
                );
              })}

            {/* 5. Text Annotations */}
            {canvas.annotations.map((ann) => {
              const { cx, cy } = yardToCanvas(ann.x, ann.y);
              const isSelected =
                selectedElement?.kind === 'annotation' && selectedElement.id === ann.id;
              const openAnnotationEdit = () => {
                setAnnotationModal({
                  mode: 'edit',
                  id: ann.id,
                  x: ann.x,
                  y: ann.y,
                  text: ann.text,
                  color: ann.color,
                  fontSize: ann.fontSize,
                });
              };
              return (
                <Group
                  key={ann.id}
                  x={cx}
                  y={cy}
                  draggable={activeTool === 'select'}
                  dragDistance={6}
                  listening={activeTool === 'select'}
                  onClick={(e) => {
                    if (activeTool !== 'select' || shouldSuppressTap()) return;
                    e.cancelBubble = true;
                    onSelectElement({ kind: 'annotation', id: ann.id });
                  }}
                  onTap={(e) => {
                    if (activeTool !== 'select' || shouldSuppressTap()) return;
                    e.cancelBubble = true;
                    onSelectElement({ kind: 'annotation', id: ann.id });
                  }}
                  onDblClick={(e) => {
                    if (activeTool !== 'select' || shouldSuppressTap()) return;
                    e.cancelBubble = true;
                    openAnnotationEdit();
                  }}
                  onDblTap={(e) => {
                    if (activeTool !== 'select' || shouldSuppressTap()) return;
                    e.cancelBubble = true;
                    openAnnotationEdit();
                  }}
                  onDragStart={(e) => {
                    activeDragNodeRef.current = e.target;
                    dragBeforeRef.current = latestCanvasRef.current;
                  }}
                  onDragMove={(e) => {
                    const raw = canvasToYard(e.target.x(), e.target.y());
                    const snapped = clampFieldYard(
                      snapValue(raw.x, canvas.snapStepYards, canvas.gridSnap),
                      snapValue(raw.y, canvas.snapStepYards, canvas.gridSnap),
                    );
                    const nextCanvas = yardToCanvas(snapped.x, snapped.y);
                    e.target.position({ x: nextCanvas.cx, y: nextCanvas.cy });
                    onChangeCanvas(
                      (prev) => ({
                        ...prev,
                        annotations: prev.annotations.map((a) =>
                          a.id === ann.id ? { ...a, x: snapped.x, y: snapped.y } : a,
                        ),
                      }),
                      false,
                    );
                  }}
                  onDragEnd={() => {
                    activeDragNodeRef.current = null;
                    if (dragBeforeRef.current) {
                      onCommitCanvasTransition(
                        dragBeforeRef.current,
                        latestCanvasRef.current,
                      );
                      dragBeforeRef.current = null;
                    }
                  }}
                >
                  {isSelected && (
                    <Rect
                      x={-4}
                      y={-3}
                      width={Math.max(40, ann.text.length * ann.fontSize * 0.62 + 8)}
                      height={ann.fontSize + 8}
                      stroke="#2563EB"
                      strokeWidth={1.5}
                      dash={[4, 3]}
                      cornerRadius={3}
                    />
                  )}
                  <Text
                    text={ann.text}
                    fontSize={ann.fontSize}
                    fontFamily="Inter, sans-serif"
                    fontStyle="bold"
                    fill={ann.color}
                  />
                </Group>
              );
            })}
          </Layer>
        </Stage>
      </div>

      {/* Floating Field Zoom Controls (Bottom-Right) */}
      <div className="pointer-events-auto absolute right-3 bottom-3 z-20 flex items-center gap-0.5 rounded-full border border-[#253D63] bg-[#0F223D]/95 p-1 text-slate-200 shadow-lg backdrop-blur">
        <button
          id="btn-canvas-zoom-out"
          type="button"
          aria-label="Zoom out field"
          disabled={zoom <= MIN_CANVAS_ZOOM + 0.01}
          onClick={() => applyButtonZoom(zoom - 0.35)}
          className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/10 disabled:opacity-35"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          id="btn-canvas-zoom-reset"
          type="button"
          aria-label="Reset field zoom"
          onClick={() => {
            setZoom(1);
            setPan({ x: fitTransform.x, y: fitTransform.y });
          }}
          className={`min-w-[44px] rounded-full px-1.5 py-1 font-mono text-[10px] font-bold transition ${
            zoom > 1.01
              ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
              : 'text-slate-300 hover:bg-white/10'
          }`}
          title="Reset zoom to fit"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          id="btn-canvas-zoom-in"
          type="button"
          aria-label="Zoom in field"
          onClick={() => applyButtonZoom(zoom + 0.35)}
          className="rounded-full p-1.5 text-slate-200 transition hover:bg-white/10 disabled:opacity-35"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Click-a-player Quick Route Picker */}
      {quickRoutePlayer &&
        activeTool === 'select' &&
        (() => {
          const targetPlayer = canvas.offense.find(
            (p) => p.id === quickRoutePlayer.playerId,
          );
          if (!targetPlayer) return null;
          const playerRoutes = canvas.routes.filter(
            (r) => r.playerId === targetPlayer.id,
          );
          return (
            <PlayerQuickRoutePopover
              player={targetPlayer}
              anchorX={quickRoutePlayer.anchorX}
              anchorY={quickRoutePlayer.anchorY}
              containerWidth={quickRoutePlayer.containerWidth}
              containerHeight={quickRoutePlayer.containerHeight}
              routeTemplates={routeTemplates}
              hasExistingRoute={playerRoutes.length > 0}
              onStartDrawRoute={() => {
                setQuickRoutePlayer(null);
                if (!isRouteTool) {
                  onSelectTool('straight');
                }
                setDraftRoute({
                  playerId: targetPlayer.id,
                  points: [{ x: targetPlayer.x, y: targetPlayer.y }],
                  segmentStyles: [],
                });
                setHoverPoint(null);
                setSnapPreview(null);
              }}
              onApplyRoute={(template, flipHorizontal) => {
                let createdId: string | null = null;
                onChangeCanvas((prev) => {
                  const res = applyRouteTemplateToCanvas(prev, template, targetPlayer.id, {
                    flipHorizontal,
                    colorOverride: template.route.color ?? activeColor,
                    replaceExisting: true,
                  });
                  createdId = res.createdRouteId;
                  return res.canvas;
                }, true);
                if (createdId) {
                  onSelectElement({ kind: 'route', id: createdId });
                }
                setQuickRoutePlayer(null);
              }}
              onDeleteRouteTemplate={onDeleteRouteTemplate}
              onClearPlayerRoutes={() => {
                onChangeCanvas((prev) => {
                  const toRemove = collectAttachedRouteIds(prev.routes, targetPlayer.id);
                  return {
                    ...prev,
                    routes: prev.routes.filter((r) => !toRemove.has(r.id)),
                  };
                }, true);
                onSelectElement(null);
                setQuickRoutePlayer(null);
              }}
              onSavePlayerRouteAsTemplate={() => {
                const firstRoute = playerRoutes[0];
                if (firstRoute) {
                  onRequestSaveRouteTemplate(firstRoute.id, targetPlayer.id);
                }
                setQuickRoutePlayer(null);
              }}
              onEditPlayer={() => {
                setQuickRoutePlayer(null);
                setEditingPlayer({
                  kind: 'offense',
                  id: targetPlayer.id,
                  label: targetPlayer.label,
                  shape: targetPlayer.shape,
                  fill: targetPlayer.fill,
                  stroke: targetPlayer.stroke,
                  textColor: targetPlayer.textColor,
                });
              }}
              onClose={() => setQuickRoutePlayer(null)}
            />
          );
        })()}

      {/* Double-click Player Edit Popover */}
      {editingPlayer && (
        <PlayerEditPopover
          target={editingPlayer}
          onClose={() => setEditingPlayer(null)}
          onDelete={
            editingPlayer.kind === 'defense'
              ? () => {
                  onChangeCanvas(
                    (prev) => ({
                      ...prev,
                      defense: prev.defense.filter((d) => d.id !== editingPlayer.id),
                    }),
                    true,
                  );
                  setEditingPlayer(null);
                }
              : undefined
          }
          onSave={(updates) => {
            if (editingPlayer.kind === 'offense') {
              onChangeCanvas(
                (prev) => ({
                  ...prev,
                  offense: prev.offense.map((p) =>
                    p.id === editingPlayer.id
                      ? {
                          ...p,
                          label: updates.label,
                          shape: updates.shape,
                          fill: updates.fill,
                          stroke: updates.stroke,
                          textColor: updates.textColor,
                        }
                      : p,
                  ),
                }),
                true,
              );
            } else {
              onChangeCanvas(
                (prev) => ({
                  ...prev,
                  defense: prev.defense.map((d) =>
                    d.id === editingPlayer.id
                      ? {
                          ...d,
                          label: updates.label,
                          group: updates.group ?? d.group,
                          shape: updates.shape,
                          fill: updates.fill,
                          stroke: updates.stroke,
                          textColor: updates.textColor,
                        }
                      : d,
                  ),
                }),
                true,
              );
            }
            setEditingPlayer(null);
          }}
        />
      )}

      {/* Annotation Create/Edit Modal */}
      {annotationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="annotation-modal-title"
            className="w-full max-w-xs rounded-2xl border border-[#253D63] bg-[#0F223D] p-5 shadow-2xl"
          >
            <h2 id="annotation-modal-title" className="mb-3 text-sm font-bold text-white">
              {annotationModal.mode === 'create'
                ? 'Add Field Annotation'
                : 'Edit Annotation'}
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const text = annotationModal.text.trim();
                if (!text) {
                  setAnnotationModal(null);
                  return;
                }
                if (annotationModal.mode === 'create') {
                  const nextAnn: PlayAnnotation = {
                    id: crypto.randomUUID(),
                    text,
                    x: annotationModal.x,
                    y: annotationModal.y,
                    color: annotationModal.color,
                    fontSize: annotationModal.fontSize,
                  };
                  onChangeCanvas(
                    (prev) => ({
                      ...prev,
                      annotations: [...prev.annotations, nextAnn],
                    }),
                    true,
                  );
                  onSelectElement({ kind: 'annotation', id: nextAnn.id });
                  onSelectTool('select');
                } else if (annotationModal.id) {
                  onChangeCanvas(
                    (prev) => ({
                      ...prev,
                      annotations: prev.annotations.map((a) =>
                        a.id === annotationModal.id
                          ? {
                              ...a,
                              text,
                              color: annotationModal.color,
                              fontSize: annotationModal.fontSize,
                            }
                          : a,
                      ),
                    }),
                    true,
                  );
                }
                setAnnotationModal(null);
              }}
              className="space-y-3"
            >
              <div>
                <label
                  htmlFor="input-annotation-text"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Label Text (e.g., H.B.R., 12 yds, Man Tell)
                </label>
                <input
                  id="input-annotation-text"
                  type="text"
                  autoFocus
                  value={annotationModal.text}
                  onChange={(e) =>
                    setAnnotationModal((prev) =>
                      prev ? { ...prev, text: e.target.value } : null,
                    )
                  }
                  placeholder="H.B.R."
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-red-500"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {ROUTE_COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.color}
                      type="button"
                      onClick={() =>
                        setAnnotationModal((prev) =>
                          prev ? { ...prev, color: sw.color } : null,
                        )
                      }
                      style={{ backgroundColor: sw.color }}
                      className={`h-6 w-6 rounded-full border-2 ${
                        annotationModal.color === sw.color
                          ? 'border-white scale-110'
                          : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
                <select
                  value={annotationModal.fontSize}
                  onChange={(e) =>
                    setAnnotationModal((prev) =>
                      prev ? { ...prev, fontSize: Number(e.target.value) } : null,
                    )
                  }
                  className="rounded border border-[#253D63] bg-[#0B172A] px-2 py-1 text-xs text-white"
                >
                  <option value={13}>Small</option>
                  <option value={15}>Medium</option>
                  <option value={18}>Large</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAnnotationModal(null)}
                  className="rounded-lg border border-[#253D63] px-3 py-1.5 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  id="btn-save-annotation"
                  type="submit"
                  className="rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B]"
                >
                  Save Label
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
