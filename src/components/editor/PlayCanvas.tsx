import { Check, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  RouteParentAnchor,
  RoutePoint,
  RouteSegmentStyle,
  RouteTemplate,
} from '../../types/playbook';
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

interface DraftRoute {
  playerId?: string;
  parentRouteId?: string;
  parentAnchor?: RouteParentAnchor;
  points: RoutePoint[];
  segmentStyles: RouteSegmentStyle[];
}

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
  const stageRef = useRef<Konva.Stage | null>(null);
  const [stageScale, setStageScale] = useState(0.75);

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

  // Refs for clean drag-to-undo snapshots
  const dragBeforeRef = useRef<PlayCanvasState | null>(null);
  const playerDraggedRef = useRef(false);
  const latestCanvasRef = useRef<PlayCanvasState>(canvas);

  useEffect(() => {
    latestCanvasRef.current = canvas;
  }, [canvas]);

  const isRouteTool =
    activeTool === 'straight' ||
    activeTool === 'curved' ||
    activeTool === 'waggle' ||
    activeTool === 'block';

  // Keep draft route active across all route/line tools so users can switch styles mid-draw!
  const activeDraftRoute = isRouteTool ? draftRoute : null;
  const activeDraftZone =
    activeTool === 'zone' && draftZone?.tool === 'zone' ? draftZone : null;

  // ResizeObserver for crisp responsive fit
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const padding = 24;
      const availW = Math.max(320, el.clientWidth - padding);
      const availH = Math.max(240, el.clientHeight - padding);
      const scaleW = availW / STAGE_WIDTH;
      const scaleH = availH / STAGE_HEIGHT;
      setStageScale(Math.max(0.25, Math.min(scaleW, scaleH, 1.15)));
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const finishDraftRoute = useCallback(
    (pointsOverride?: RoutePoint[], stylesOverride?: RouteSegmentStyle[]) => {
      if (!activeDraftRoute) return;
      const pts = pointsOverride ?? activeDraftRoute.points;
      const segStyles = stylesOverride ?? activeDraftRoute.segmentStyles;
      if (pts.length >= 2) {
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
          playerId: activeDraftRoute.playerId,
          parentRouteId: activeDraftRoute.parentRouteId,
          parentAnchor: activeDraftRoute.parentAnchor,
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
      }
      setDraftRoute(null);
      setHoverPoint(null);
      setSnapPreview(null);
    },
    [
      activeColor,
      activeDraftRoute,
      activeEnding,
      activeSegmentStyle,
      activeTool,
      onChangeCanvas,
      onSelectElement,
    ],
  );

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

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button !== 0) return;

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

  const handleStageMouseMove = () => {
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
      return;
    }
    if (activeDraftZone) {
      const pt = getYardPointer();
      if (pt) {
        setDraftZone((prev) => (prev ? { ...prev, endX: pt.x, endY: pt.y } : null));
      }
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

  const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button !== 0) return;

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
    // Ignore the second click of a double-click so onDblClick cleanly terminates
    if (e.evt.detail >= 2) return;

    const pt = getYardPointer();
    const rawPt = getUnsnappedYardPointer() ?? pt;
    if (!pt || !rawPt) return;

    if (!activeDraftRoute) {
      const snappedPlayer = findNearestOffensePlayer(rawPt, 1.6);
      if (snappedPlayer) {
        const startPt = { x: snappedPlayer.x, y: snappedPlayer.y };
        setDraftRoute({
          playerId: snappedPlayer.id,
          points: [startPt],
          segmentStyles: [],
        });
        setHoverPoint(startPt);
        setSnapPreview(null);
        return;
      }

      const routeAnchor = findNearestRouteAnchor(rawPt, canvas.routes, 1.2);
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
        setHoverPoint(routeAnchor.point);
        setSnapPreview(null);
        return;
      }

      setDraftRoute({
        points: [pt],
        segmentStyles: [],
      });
      setHoverPoint(pt);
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
    if (!activeDraftRoute) return;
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

  const handlePlayerClickInRouteMode = (player: PlayPlayer) => {
    if (!isRouteTool) return;
    const playerPt = { x: player.x, y: player.y };
    if (!activeDraftRoute) {
      setDraftRoute({
        playerId: player.id,
        points: [playerPt],
        segmentStyles: [],
      });
      setHoverPoint(playerPt);
      setSnapPreview(null);
    } else {
      const last = activeDraftRoute.points[activeDraftRoute.points.length - 1];
      if (distanceYards(last, playerPt) >= 0.25) {
        setDraftRoute((prev) =>
          prev
            ? {
                ...prev,
                points: [...prev.points, playerPt],
                segmentStyles: [...prev.segmentStyles, activeSegmentStyle],
              }
            : null,
        );
      }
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

  return (
    <div
      ref={containerRef}
      className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#0B172A] p-3"
    >
      {/* Active route drawing helper pill with mid-route style switcher */}
      {activeDraftRoute && (
        <div className="absolute top-4 left-1/2 z-20 flex -translate-x-1/2 flex-wrap items-center gap-1.5 rounded-full border border-[#253D63] bg-[#0F223D]/95 px-3 py-1.5 text-xs text-slate-200 shadow-xl backdrop-blur">
          <span className="pr-1 font-mono text-[11px] text-slate-300">
            {activeDraftRoute.points.length}pt
            {activeDraftRoute.parentRouteId ? ' · Branch' : ''}
          </span>

          <div className="flex items-center gap-0.5 rounded-full bg-[#0B172A] p-0.5">
            {PILL_STYLES.map((st) => (
              <button
                key={st.id}
                id={`pill-style-${st.id}`}
                type="button"
                onClick={() => onChangeSegmentStyle(st.id)}
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold transition ${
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
              className="flex items-center gap-1 rounded-full border border-[#253D63] px-2 py-0.5 text-[11px] font-medium text-slate-200 hover:bg-white/10"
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
              className="flex items-center gap-1 rounded-full bg-[#B91C1C] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#991B1B]"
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
            className="rounded-full p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
            title="Cancel (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Crisp White Diagram Card */}
      <div
        className={`relative overflow-hidden rounded-xl border border-slate-300/90 bg-white shadow-2xl ${cursorClass}`}
        style={{
          width: Math.round(STAGE_WIDTH * stageScale),
          height: Math.round(STAGE_HEIGHT * stageScale),
        }}
      >
        <Stage
          ref={stageRef}
          width={Math.round(STAGE_WIDTH * stageScale)}
          height={Math.round(STAGE_HEIGHT * stageScale)}
          scaleX={stageScale}
          scaleY={stageScale}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseLeave={() => setSnapPreview(null)}
          onMouseUp={handleStageMouseUp}
          onClick={handleStageClick}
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
                      listening={activeTool === 'select'}
                      onClick={(e) => {
                        if (activeTool !== 'select') return;
                        e.cancelBubble = true;
                        onSelectElement({ kind: 'zone', id: zone.id });
                      }}
                      onDragStart={() => {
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
                      listening={activeTool === 'select'}
                      onClick={(e) => {
                        if (activeTool !== 'select') return;
                        e.cancelBubble = true;
                        onSelectElement({ kind: 'zone', id: zone.id });
                      }}
                      onDragStart={() => {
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
                      fill="#FFFFFF"
                      stroke="#2563EB"
                      strokeWidth={2}
                      draggable
                      onDragStart={() => {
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
              const fontSize =
                player.label.length >= 4 ? 9 : player.label.length === 3 ? 10 : 11;

              return (
                <Group
                  key={player.id}
                  x={cx}
                  y={cy}
                  draggable={activeTool === 'select'}
                  onClick={(e) => {
                    if (isRouteTool) {
                      if (e.evt.detail >= 2) return;
                      e.cancelBubble = true;
                      handlePlayerClickInRouteMode(player);
                      return;
                    }
                    if (activeTool === 'select') {
                      if (e.evt.detail >= 2) return;
                      if (playerDraggedRef.current) {
                        playerDraggedRef.current = false;
                        return;
                      }
                      e.cancelBubble = true;
                      const stageBox = stageRef.current
                        ?.container()
                        .getBoundingClientRect();
                      const containerBox = containerRef.current?.getBoundingClientRect();
                      const offsetLeft =
                        stageBox && containerBox ? stageBox.left - containerBox.left : 0;
                      const offsetTop =
                        stageBox && containerBox ? stageBox.top - containerBox.top : 0;
                      setQuickRoutePlayer({
                        playerId: player.id,
                        anchorX: offsetLeft + cx * stageScale,
                        anchorY: offsetTop + cy * stageScale,
                        containerWidth: containerBox?.width ?? 800,
                        containerHeight: containerBox?.height ?? 600,
                      });
                    }
                  }}
                  onDblClick={(e) => {
                    if (isRouteTool) return;
                    e.cancelBubble = true;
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
                  }}
                  onDragStart={() => {
                    playerDraggedRef.current = false;
                    setQuickRoutePlayer(null);
                    dragBeforeRef.current = latestCanvasRef.current;
                  }}
                  onDragMove={(e) => {
                    playerDraggedRef.current = true;
                    handleOffenseDragMove(player, e);
                  }}
                  onDragEnd={() => {
                    if (dragBeforeRef.current) {
                      onCommitCanvasTransition(
                        dragBeforeRef.current,
                        latestCanvasRef.current,
                      );
                      dragBeforeRef.current = null;
                    }
                  }}
                >
                  {player.shape === 'square' ? (
                    <Rect
                      x={-13}
                      y={-13}
                      width={26}
                      height={26}
                      cornerRadius={4}
                      fill={player.fill}
                      stroke={player.stroke}
                      strokeWidth={2.2}
                    />
                  ) : (
                    <Circle
                      x={0}
                      y={0}
                      radius={14}
                      fill={player.fill}
                      stroke={player.stroke}
                      strokeWidth={2.2}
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
                return (
                  <Group
                    key={def.id}
                    x={cx}
                    y={cy}
                    draggable={activeTool === 'select'}
                    onDblClick={(e) => {
                      if (isRouteTool) return;
                      e.cancelBubble = true;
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
                    }}
                    onDragStart={() => {
                      dragBeforeRef.current = latestCanvasRef.current;
                    }}
                    onDragMove={(e) => handleDefenseDragMove(def, e)}
                    onDragEnd={() => {
                      if (dragBeforeRef.current) {
                        onCommitCanvasTransition(
                          dragBeforeRef.current,
                          latestCanvasRef.current,
                        );
                        dragBeforeRef.current = null;
                      }
                    }}
                  >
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
              return (
                <Group
                  key={ann.id}
                  x={cx}
                  y={cy}
                  draggable={activeTool === 'select'}
                  listening={activeTool === 'select'}
                  onClick={(e) => {
                    if (activeTool !== 'select') return;
                    e.cancelBubble = true;
                    onSelectElement({ kind: 'annotation', id: ann.id });
                  }}
                  onDblClick={(e) => {
                    if (activeTool !== 'select') return;
                    e.cancelBubble = true;
                    setAnnotationModal({
                      mode: 'edit',
                      id: ann.id,
                      x: ann.x,
                      y: ann.y,
                      text: ann.text,
                      color: ann.color,
                      fontSize: ann.fontSize,
                    });
                  }}
                  onDragStart={() => {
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
