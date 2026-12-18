import type {
  BallPlacement,
  FieldView,
  LineEnding,
  PlayCanvasState,
  PlayDocument,
  PlayPlayer,
  PlayRoute,
  RoutePoint,
  RouteSegmentStyle,
} from '../types/playbook';

export const FIELD_WIDTH_YARDS = 65;
export const CENTER_X = 32.5;
export const LEFT_HASH_X = 24;
export const RIGHT_HASH_X = 41;
export const FIELD_NUMBERS_LEFT_X = 10;
export const FIELD_NUMBERS_RIGHT_X = 55;

export const STAGE_WIDTH = 1300;
export const STAGE_HEIGHT = 720;
export const PX_PER_YARD = 20; // 65 * 20 = 1300px wide; 36 * 20 = 720px tall

export const LOS_CANVAS_Y = 510; // y = 0 in yards maps to 510px
export const Y_MAX_DOWNFIELD = 25.5;
export const Y_MIN_BACKFIELD = -10.5;

export function roundYard(value: number): number {
  return Math.round(value * 100) / 100;
}

export function yardToCanvas(x: number, y: number): { cx: number; cy: number } {
  return {
    cx: x * PX_PER_YARD,
    cy: LOS_CANVAS_Y - y * PX_PER_YARD,
  };
}

export function canvasToYard(cx: number, cy: number): { x: number; y: number } {
  return {
    x: roundYard(cx / PX_PER_YARD),
    y: roundYard((LOS_CANVAS_Y - cy) / PX_PER_YARD),
  };
}

export function getBallX(placement: BallPlacement): number {
  switch (placement) {
    case 'left':
      return LEFT_HASH_X;
    case 'right':
      return RIGHT_HASH_X;
    case 'middle':
    default:
      return CENTER_X;
  }
}

export function snapValue(value: number, step: 0.5 | 1, enabled: boolean): number {
  if (!enabled) return roundYard(value);
  return roundYard(Math.round(value / step) * step);
}

export function clampFieldYard(x: number, y: number): { x: number; y: number } {
  return {
    x: roundYard(Math.min(FIELD_WIDTH_YARDS - 0.8, Math.max(0.8, x))),
    y: roundYard(Math.min(Y_MAX_DOWNFIELD - 0.5, Math.max(Y_MIN_BACKFIELD + 0.5, y))),
  };
}

export function mirrorX(x: number): number {
  return roundYard(FIELD_WIDTH_YARDS - x);
}

function swapOlRole(roleKey: string): string {
  switch (roleKey) {
    case 'LT':
      return 'RT';
    case 'RT':
      return 'LT';
    case 'LG':
      return 'RG';
    case 'RG':
      return 'LG';
    default:
      return roleKey;
  }
}

function swapOlLabel(label: string, oldRole: string, newRole: string): string {
  if (label === oldRole) {
    return newRole;
  }
  return label;
}

function flipBallPlacement(placement: BallPlacement): BallPlacement {
  if (placement === 'left') return 'right';
  if (placement === 'right') return 'left';
  return 'middle';
}

function formatMirroredPlayName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.endsWith(' (Flip)')) {
    return `${trimmed.slice(0, -' (Flip)'.length)} (Base)`;
  }
  if (trimmed.endsWith(' (Base)')) {
    return `${trimmed.slice(0, -' (Base)'.length)} (Flip)`;
  }
  return `${trimmed} (Flip)`;
}

export function mirrorCanvasState(canvas: PlayCanvasState): PlayCanvasState {
  return {
    ...canvas,
    ballPlacement: flipBallPlacement(canvas.ballPlacement),
    offense: canvas.offense.map((player) => {
      const nextRole = swapOlRole(player.roleKey);
      return {
        ...player,
        roleKey: nextRole,
        label: swapOlLabel(player.label, player.roleKey, nextRole),
        x: mirrorX(player.x),
      };
    }),
    defense: canvas.defense.map((def) => ({
      ...def,
      x: mirrorX(def.x),
    })),
    routes: canvas.routes.map((route) => ({
      ...route,
      points: route.points.map((pt) => ({
        x: mirrorX(pt.x),
        y: pt.y,
      })),
    })),
    zones: canvas.zones.map((zone) => ({
      ...zone,
      x:
        zone.shape === 'rect'
          ? roundYard(FIELD_WIDTH_YARDS - (zone.x + zone.width))
          : mirrorX(zone.x),
    })),
    annotations: canvas.annotations.map((ann) => ({
      ...ann,
      x: mirrorX(ann.x),
    })),
  };
}

export function mirrorPlayDocument(
  play: PlayDocument,
  options?: { asCopy?: boolean },
): PlayDocument {
  const now = new Date().toISOString();
  const nextDirection =
    play.metadata.direction === 'Base (Field)' ? 'Flip (Boundary)' : 'Base (Field)';

  const mirrored: PlayDocument = {
    ...structuredClone(play),
    updatedAt: now,
    metadata: {
      ...play.metadata,
      direction: nextDirection,
      name: options?.asCopy ? formatMirroredPlayName(play.metadata.name) : play.metadata.name,
    },
    canvas: mirrorCanvasState(play.canvas),
  };

  if (options?.asCopy) {
    mirrored.id = crypto.randomUUID();
    mirrored.createdAt = now;
  }

  return mirrored;
}

export function shiftCanvasForBallPlacement(
  canvas: PlayCanvasState,
  nextPlacement: BallPlacement,
): PlayCanvasState {
  if (canvas.ballPlacement === nextPlacement) return canvas;
  const dx = getBallX(nextPlacement) - getBallX(canvas.ballPlacement);
  const shiftX = (x: number) =>
    roundYard(Math.min(FIELD_WIDTH_YARDS - 1, Math.max(1, x + dx)));

  return {
    ...canvas,
    ballPlacement: nextPlacement,
    offense: canvas.offense.map((p) => ({ ...p, x: shiftX(p.x) })),
    defense: canvas.defense.map((d) => ({ ...d, x: shiftX(d.x) })),
    routes: canvas.routes.map((r) => ({
      ...r,
      points: r.points.map((pt) => ({ x: shiftX(pt.x), y: pt.y })),
    })),
    zones: canvas.zones.map((z) => ({
      ...z,
      x:
        z.shape === 'rect'
          ? roundYard(Math.min(FIELD_WIDTH_YARDS - z.width - 0.5, Math.max(0.5, z.x + dx)))
          : shiftX(z.x),
    })),
    annotations: canvas.annotations.map((a) => ({
      ...a,
      x: shiftX(a.x),
    })),
  };
}

export function routePointsToCanvasFlat(points: RoutePoint[]): number[] {
  const flat: number[] = [];
  for (const pt of points) {
    const { cx, cy } = yardToCanvas(pt.x, pt.y);
    flat.push(cx, cy);
  }
  return flat;
}

/**
 * Generates a crisp football waggle/motion zigzag polyline along a list of canvas points.
 */
export function buildZigzagPoints(
  canvasPts: number[],
  amplitudePx = 5.5,
  wavelengthPx = 14,
): number[] {
  if (canvasPts.length < 4) return canvasPts;
  const result: number[] = [canvasPts[0], canvasPts[1]];
  let sign = 1;

  for (let i = 0; i < canvasPts.length - 2; i += 2) {
    const x1 = canvasPts[i];
    const y1 = canvasPts[i + 1];
    const x2 = canvasPts[i + 2];
    const y2 = canvasPts[i + 3];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) continue;

    const ux = dx / len;
    const uy = dy / len;
    // Perpendicular unit vector
    const nx = -uy;
    const ny = ux;

    const leadIn = Math.min(8, len * 0.15);
    const leadOut = Math.min(10, len * 0.2);
    const usable = len - leadIn - leadOut;

    if (usable <= wavelengthPx * 0.6) {
      result.push(x2, y2);
      continue;
    }

    const steps = Math.max(2, Math.floor(usable / (wavelengthPx / 2)));
    const startX = x1 + ux * leadIn;
    const startY = y1 + uy * leadIn;
    result.push(startX, startY);

    for (let s = 1; s < steps; s++) {
      const dist = leadIn + (usable * s) / steps;
      const px = x1 + ux * dist + nx * amplitudePx * sign;
      const py = y1 + uy * dist + ny * amplitudePx * sign;
      result.push(px, py);
      sign *= -1;
    }

    const endLeadX = x1 + ux * (len - leadOut);
    const endLeadY = y1 + uy * (len - leadOut);
    result.push(endLeadX, endLeadY);
    result.push(x2, y2);
  }

  return result;
}

export interface EndCapGeometry {
  type: LineEnding;
  tipX: number;
  tipY: number;
  angleRad: number;
  arrowPoints?: number[];
  tCapPoints?: number[];
  dotRadius?: number;
}

export function computeEndCapGeometry(
  canvasPts: number[],
  ending: LineEnding,
  strokeWidth = 3,
): EndCapGeometry | null {
  if (ending === 'none' || canvasPts.length < 4) return null;

  const tipX = canvasPts[canvasPts.length - 2];
  const tipY = canvasPts[canvasPts.length - 1];

  // Walk backwards to find a non-degenerate previous point
  let prevX = canvasPts[canvasPts.length - 4];
  let prevY = canvasPts[canvasPts.length - 3];
  for (let i = canvasPts.length - 4; i >= 0; i -= 2) {
    const px = canvasPts[i];
    const py = canvasPts[i + 1];
    if (Math.hypot(tipX - px, tipY - py) > 1.5) {
      prevX = px;
      prevY = py;
      break;
    }
  }

  const angleRad = Math.atan2(tipY - prevY, tipX - prevX);
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);

  if (ending === 'arrow') {
    const len = 10 + strokeWidth * 1.4;
    const width = 5.5 + strokeWidth * 0.7;
    const backX = tipX - cos * len;
    const backY = tipY - sin * len;
    const leftX = backX - sin * width;
    const leftY = backY + cos * width;
    const rightX = backX + sin * width;
    const rightY = backY - cos * width;
    return {
      type: 'arrow',
      tipX,
      tipY,
      angleRad,
      arrowPoints: [tipX, tipY, leftX, leftY, rightX, rightY],
    };
  }

  if (ending === 't-cap') {
    const halfSpan = 8 + strokeWidth * 1.2;
    const x1 = tipX - sin * halfSpan;
    const y1 = tipY + cos * halfSpan;
    const x2 = tipX + sin * halfSpan;
    const y2 = tipY - cos * halfSpan;
    return {
      type: 't-cap',
      tipX,
      tipY,
      angleRad,
      tCapPoints: [x1, y1, x2, y2],
    };
  }

  return {
    type: 'dot',
    tipX,
    tipY,
    angleRad,
    dotRadius: 4.5 + strokeWidth * 0.5,
  };
}

export interface YardLineSpec {
  y: number;
  label?: string;
  fieldNumber?: string;
  isLos?: boolean;
  isGoalLine?: boolean;
  isDeadLine?: boolean;
  isMidfield55?: boolean;
}

export interface FieldMarkingsSpec {
  yardLines: YardLineSpec[];
  endZoneRange?: { yStart: number; yEnd: number };
  goalPostOnY?: number;
}

export function getFieldMarkingsSpec(fieldView: FieldView): FieldMarkingsSpec {
  switch (fieldView) {
    case 'midfield55':
      return {
        yardLines: [
          { y: -10 },
          { y: -5 },
          { y: 0, fieldNumber: '50', isLos: true },
          { y: 5, fieldNumber: '55', isMidfield55: true },
          { y: 10, fieldNumber: '50' },
          { y: 15 },
          { y: 20, fieldNumber: '40' },
          { y: 25 },
        ],
      };
    case 'redzone':
      return {
        endZoneRange: { yStart: 20, yEnd: Y_MAX_DOWNFIELD },
        goalPostOnY: 20,
        yardLines: [
          { y: -10 },
          { y: -5 },
          { y: 0, fieldNumber: '20', isLos: true },
          { y: 5 },
          { y: 10, fieldNumber: '10' },
          { y: 15 },
          { y: 20, label: 'G', isGoalLine: true },
        ],
      };
    case 'goalline':
      return {
        endZoneRange: { yStart: 5, yEnd: 25 },
        goalPostOnY: 5,
        yardLines: [
          { y: -10 },
          { y: -5, fieldNumber: '10' },
          { y: 0, isLos: true },
          { y: 5, label: 'G', isGoalLine: true },
          { y: 25, label: 'END', isDeadLine: true },
        ],
      };
    case 'open':
    default:
      return {
        yardLines: [
          { y: -10 },
          { y: -5 },
          { y: 0, fieldNumber: '30', isLos: true },
          { y: 5 },
          { y: 10, fieldNumber: '40' },
          { y: 15 },
          { y: 20, fieldNumber: '50' },
          { y: 25 },
        ],
      };
  }
}

export function distanceYards(a: RoutePoint, b: RoutePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function getRouteSegmentStyles(route: PlayRoute): RouteSegmentStyle[] {
  const needed = Math.max(0, route.points.length - 1);
  if (route.segmentStyles && route.segmentStyles.length === needed) {
    return route.segmentStyles;
  }
  const fallback: RouteSegmentStyle =
    route.lineType === 'curved'
      ? 'curved'
      : route.lineType === 'waggle'
        ? route.waggleStyle === 'dashed'
          ? 'dashed'
          : 'waggle'
        : 'solid';
  return Array.from({ length: needed }, () => fallback);
}

export interface RouteSegmentRun {
  style: RouteSegmentStyle;
  points: RoutePoint[];
  startSegmentIndex: number;
}

export function groupRouteSegmentRuns(
  points: RoutePoint[],
  segmentStyles: RouteSegmentStyle[],
): RouteSegmentRun[] {
  if (points.length < 2) return [];
  const runs: RouteSegmentRun[] = [];
  let currentStyle: RouteSegmentStyle = segmentStyles[0] ?? 'solid';
  let currentPoints: RoutePoint[] = [points[0], points[1]];
  let startSeg = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const nextStyle: RouteSegmentStyle = segmentStyles[i] ?? 'solid';
    if (nextStyle === currentStyle) {
      currentPoints.push(points[i + 1]);
    } else {
      runs.push({
        style: currentStyle,
        points: currentPoints,
        startSegmentIndex: startSeg,
      });
      currentStyle = nextStyle;
      currentPoints = [points[i], points[i + 1]];
      startSeg = i;
    }
  }

  runs.push({
    style: currentStyle,
    points: currentPoints,
    startSegmentIndex: startSeg,
  });
  return runs;
}

export function closestPointOnSegment(
  pt: RoutePoint,
  a: RoutePoint,
  b: RoutePoint,
): { point: RoutePoint; t: number; dist: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) {
    return {
      point: { x: roundYard(a.x), y: roundYard(a.y) },
      t: 0,
      dist: Math.hypot(pt.x - a.x, pt.y - a.y),
    };
  }

  const rawT = ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / lenSq;
  const t = Math.max(0, Math.min(1, rawT));
  const proj = {
    x: roundYard(a.x + t * dx),
    y: roundYard(a.y + t * dy),
  };
  return {
    point: proj,
    t: Math.round(t * 10000) / 10000,
    dist: Math.hypot(pt.x - proj.x, pt.y - proj.y),
  };
}

export interface RouteAnchorMatch {
  route: PlayRoute;
  point: RoutePoint;
  segmentIndex: number;
  t: number;
  dist: number;
}

export function findNearestRouteAnchor(
  pt: RoutePoint,
  routes: PlayRoute[],
  maxRadiusYards = 1.2,
): RouteAnchorMatch | null {
  let best: RouteAnchorMatch | null = null;
  let bestScore = maxRadiusYards;

  for (const route of routes) {
    if (route.points.length < 2) continue;

    // Prefer exact waypoint anchors slightly when cursor is close to a break/tip
    for (let i = 0; i < route.points.length; i++) {
      const wp = route.points[i];
      const dist = Math.hypot(pt.x - wp.x, pt.y - wp.y);
      if (dist <= Math.min(0.55, maxRadiusYards)) {
        const score = dist * 0.75;
        if (score < bestScore) {
          bestScore = score;
          const isLast = i === route.points.length - 1;
          best = {
            route,
            point: { x: wp.x, y: wp.y },
            segmentIndex: isLast ? route.points.length - 2 : i,
            t: isLast ? 1 : 0,
            dist,
          };
        }
      }
    }

    for (let i = 0; i < route.points.length - 1; i++) {
      const closest = closestPointOnSegment(pt, route.points[i], route.points[i + 1]);
      if (closest.dist <= maxRadiusYards && closest.dist < bestScore) {
        bestScore = closest.dist;
        best = {
          route,
          point: closest.point,
          segmentIndex: i,
          t: closest.t,
          dist: closest.dist,
        };
      }
    }
  }

  return best;
}

export function collectAttachedRouteIds(
  routes: PlayRoute[],
  playerId: string,
): Set<string> {
  const attached = new Set<string>();
  for (const r of routes) {
    if (r.playerId === playerId) {
      attached.add(r.id);
    }
  }

  let changed = true;
  while (changed) {
    changed = false;
    for (const r of routes) {
      if (attached.has(r.id)) continue;
      const parentId = r.parentAnchor?.routeId ?? r.parentRouteId;
      if (parentId && attached.has(parentId)) {
        attached.add(r.id);
        changed = true;
      }
    }
  }

  return attached;
}

export function translatePlayerAndAttachedRoutes(
  offense: PlayPlayer[],
  routes: PlayRoute[],
  playerId: string,
  nextX: number,
  nextY: number,
): { offense: PlayPlayer[]; routes: PlayRoute[] } {
  const target = offense.find((p) => p.id === playerId);
  if (!target) return { offense, routes };

  const dx = roundYard(nextX - target.x);
  const dy = roundYard(nextY - target.y);
  if (dx === 0 && dy === 0) return { offense, routes };

  const attachedIds = collectAttachedRouteIds(routes, playerId);

  return {
    offense: offense.map((p) =>
      p.id === playerId ? { ...p, x: nextX, y: nextY } : p,
    ),
    routes: routes.map((r) =>
      attachedIds.has(r.id)
        ? {
            ...r,
            points: r.points.map((pt) => ({
              x: roundYard(pt.x + dx),
              y: roundYard(pt.y + dy),
            })),
          }
        : r,
    ),
  };
}

export function translateRouteWithDescendants(
  routes: PlayRoute[],
  rootRouteId: string,
  updatedRootPoints: RoutePoint[],
): PlayRoute[] {
  let nextRoutes = routes.map((r) =>
    r.id === rootRouteId ? { ...r, points: updatedRootPoints } : r,
  );

  const queue: string[] = [rootRouteId];
  const visited = new Set<string>([rootRouteId]);

  while (queue.length > 0) {
    const parentId = queue.shift()!;
    const parent = nextRoutes.find((r) => r.id === parentId);
    if (!parent || parent.points.length < 2) continue;

    nextRoutes = nextRoutes.map((child) => {
      const childParentId = child.parentAnchor?.routeId ?? child.parentRouteId;
      if (childParentId !== parentId || visited.has(child.id) || child.points.length === 0) {
        return child;
      }

      if (child.parentAnchor) {
        const segIdx = Math.max(
          0,
          Math.min(child.parentAnchor.segmentIndex, parent.points.length - 2),
        );
        const a = parent.points[segIdx];
        const b = parent.points[segIdx + 1];
        const t = child.parentAnchor.t;
        const anchorX = roundYard(a.x + (b.x - a.x) * t);
        const anchorY = roundYard(a.y + (b.y - a.y) * t);
        const dx = roundYard(anchorX - child.points[0].x);
        const dy = roundYard(anchorY - child.points[0].y);

        visited.add(child.id);
        queue.push(child.id);
        if (dx === 0 && dy === 0) return child;

        return {
          ...child,
          points: child.points.map((pt) => ({
            x: roundYard(pt.x + dx),
            y: roundYard(pt.y + dy),
          })),
        };
      }

      return child;
    });
  }

  return nextRoutes;
}
