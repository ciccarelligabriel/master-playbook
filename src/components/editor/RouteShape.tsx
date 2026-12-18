import { Circle, Group, Line } from 'react-konva';
import type { PlayRoute } from '../../types/playbook';
import {
  buildZigzagPoints,
  canvasToYard,
  clampFieldYard,
  computeEndCapGeometry,
  routePointsToCanvasFlat,
  snapValue,
  yardToCanvas,
} from '../../utils/fieldGeometry';

interface RouteShapeProps {
  route: PlayRoute;
  isSelected: boolean;
  canInteract: boolean;
  gridSnap: boolean;
  snapStepYards: 0.5 | 1;
  onSelect: (routeId: string) => void;
  onUpdatePoint: (routeId: string, pointIndex: number, x: number, y: number) => void;
  onCommit: () => void;
}

export function RouteShape({
  route,
  isSelected,
  canInteract,
  gridSnap,
  snapStepYards,
  onSelect,
  onUpdatePoint,
  onCommit,
}: RouteShapeProps) {
  const baseFlat = routePointsToCanvasFlat(route.points);
  if (baseFlat.length < 4) return null;

  const isZigzag =
    route.lineType === 'waggle' && (route.waggleStyle ?? 'zigzag') === 'zigzag';
  const isDashed = route.lineType === 'waggle' && route.waggleStyle === 'dashed';
  const drawPts = isZigzag ? buildZigzagPoints(baseFlat) : baseFlat;
  const endCap = computeEndCapGeometry(baseFlat, route.ending, route.strokeWidth);

  return (
    <Group>
      {/* Selection highlight halo */}
      {isSelected && (
        <Line
          points={drawPts}
          stroke="#3B82F6"
          strokeWidth={route.strokeWidth + 6}
          opacity={0.28}
          tension={route.lineType === 'curved' ? 0.45 : 0}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      )}

      {/* Main route line (with generous hitStrokeWidth for easy clicking) */}
      <Line
        points={drawPts}
        stroke={route.color}
        strokeWidth={route.strokeWidth}
        tension={route.lineType === 'curved' ? 0.45 : 0}
        dash={isDashed ? [9, 6] : undefined}
        lineCap="round"
        lineJoin="round"
        hitStrokeWidth={14}
        listening={canInteract}
        onClick={(e) => {
          if (!canInteract) return;
          e.cancelBubble = true;
          onSelect(route.id);
        }}
      />

      {/* End Cap */}
      {endCap?.type === 'arrow' && endCap.arrowPoints && (
        <Line
          points={endCap.arrowPoints}
          closed
          fill={route.color}
          stroke={route.color}
          strokeWidth={1}
          lineJoin="round"
          listening={false}
        />
      )}
      {endCap?.type === 't-cap' && endCap.tCapPoints && (
        <Line
          points={endCap.tCapPoints}
          stroke={route.color}
          strokeWidth={route.strokeWidth + 0.5}
          lineCap="round"
          listening={false}
        />
      )}
      {endCap?.type === 'dot' && endCap.dotRadius && (
        <Circle
          x={endCap.tipX}
          y={endCap.tipY}
          radius={endCap.dotRadius}
          fill={route.color}
          listening={false}
        />
      )}

      {/* Draggable Waypoint Handles when selected */}
      {isSelected &&
        canInteract &&
        route.points.map((pt, index) => {
          const { cx, cy } = yardToCanvas(pt.x, pt.y);
          return (
            <Circle
              key={`${route.id}-pt-${index}`}
              x={cx}
              y={cy}
              radius={6}
              fill="#FFFFFF"
              stroke="#2563EB"
              strokeWidth={2.2}
              draggable
              onMouseDown={(e) => {
                e.cancelBubble = true;
              }}
              onDragMove={(e) => {
                const raw = canvasToYard(e.target.x(), e.target.y());
                const snapped = clampFieldYard(
                  snapValue(raw.x, snapStepYards, gridSnap),
                  snapValue(raw.y, snapStepYards, gridSnap),
                );
                const nextCanvas = yardToCanvas(snapped.x, snapped.y);
                e.target.position({ x: nextCanvas.cx, y: nextCanvas.cy });
                onUpdatePoint(route.id, index, snapped.x, snapped.y);
              }}
              onDragEnd={() => {
                onCommit();
              }}
            />
          );
        })}
    </Group>
  );
}
