import Konva from 'konva';
import type { PlayDocument } from '../types/playbook';
import {
  FIELD_NUMBERS_LEFT_X,
  FIELD_NUMBERS_RIGHT_X,
  LEFT_HASH_X,
  PX_PER_YARD,
  RIGHT_HASH_X,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  buildZigzagPoints,
  computeEndCapGeometry,
  getBallX,
  getFieldMarkingsSpec,
  getRouteSegmentStyles,
  groupRouteSegmentRuns,
  routePointsToCanvasFlat,
  yardToCanvas,
} from './fieldGeometry';

const FIELD_LINE_COLOR = '#CBD5E1';
const LOS_COLOR = '#0F223D';
const GOAL_LINE_COLOR = '#0F223D';
const MIDFIELD_COLOR = '#B91C1C';
const HASH_COLOR = '#94A3B8';

function populateFieldLayer(layer: Konva.Layer, play: PlayDocument): void {
  const { fieldView, ballPlacement } = play.canvas;
  const spec = getFieldMarkingsSpec(fieldView);
  const leftHashCx = LEFT_HASH_X * PX_PER_YARD;
  const rightHashCx = RIGHT_HASH_X * PX_PER_YARD;
  const leftNumberCx = FIELD_NUMBERS_LEFT_X * PX_PER_YARD;
  const rightNumberCx = FIELD_NUMBERS_RIGHT_X * PX_PER_YARD;

  // Solid Crisp White Canvas Background (matches editor preview everywhere)
  layer.add(
    new Konva.Rect({
      x: 0,
      y: 0,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
      fill: '#FFFFFF',
    }),
  );

  // End zone tint + watermark when in Red Zone or Goal Line view
  if (spec.endZoneRange) {
    const topY = yardToCanvas(0, spec.endZoneRange.yEnd).cy;
    const bottomY = yardToCanvas(0, spec.endZoneRange.yStart).cy;
    const ezHeight = Math.max(0, bottomY - topY);
    const ezLarge = spec.endZoneRange.yEnd - spec.endZoneRange.yStart >= 15;
    layer.add(
      new Konva.Rect({
        x: 0,
        y: topY,
        width: STAGE_WIDTH,
        height: ezHeight,
        fill: '#E2E8F0',
        opacity: 0.32,
      }),
    );
    layer.add(
      new Konva.Text({
        x: 0,
        y: topY,
        width: STAGE_WIDTH,
        height: ezHeight,
        align: 'center',
        verticalAlign: 'middle',
        text: 'END ZONE',
        fontSize: ezLarge ? 48 : 26,
        fontFamily: 'Barlow Condensed, Inter, sans-serif',
        fontStyle: 'bold',
        letterSpacing: 14,
        fill: '#94A3B8',
        opacity: 0.35,
      }),
    );
  }

  // 1-Yard Canadian Neutral Zone band (y=0 to y=1)
  const neutralTop = yardToCanvas(0, 1).cy;
  const neutralBottom = yardToCanvas(0, 0).cy;
  layer.add(
    new Konva.Rect({
      x: 0,
      y: neutralTop,
      width: STAGE_WIDTH,
      height: neutralBottom - neutralTop,
      fill: '#0F223D',
      opacity: 0.06,
    }),
  );

  // Neutral zone outer dotted line at +1 yd
  layer.add(
    new Konva.Line({
      points: [0, neutralTop, STAGE_WIDTH, neutralTop],
      stroke: '#94A3B8',
      strokeWidth: 1,
      dash: [4, 6],
    }),
  );

  // 1-yard sideline & hash ticks
  for (let y = -10; y <= 25; y += 1) {
    if (y % 5 === 0) continue;
    if (spec.endZoneRange && y > spec.endZoneRange.yStart && y < spec.endZoneRange.yEnd) {
      continue;
    }
    const cy = yardToCanvas(0, y).cy;
    // Left & right sideline ticks
    layer.add(
      new Konva.Line({
        points: [4, cy, 18, cy],
        stroke: HASH_COLOR,
        strokeWidth: 1.2,
      }),
    );
    layer.add(
      new Konva.Line({
        points: [STAGE_WIDTH - 18, cy, STAGE_WIDTH - 4, cy],
        stroke: HASH_COLOR,
        strokeWidth: 1.2,
      }),
    );
    // Canadian hash ticks (at 24 yd & 41 yd)
    layer.add(
      new Konva.Line({
        points: [leftHashCx - 8, cy, leftHashCx + 8, cy],
        stroke: HASH_COLOR,
        strokeWidth: 1.3,
      }),
    );
    layer.add(
      new Konva.Line({
        points: [rightHashCx - 8, cy, rightHashCx + 8, cy],
        stroke: HASH_COLOR,
        strokeWidth: 1.3,
      }),
    );
  }

  // Major 5-yard horizontal lines, on-field yardage numbers, & sideline badges
  for (const yl of spec.yardLines) {
    const cy = yardToCanvas(0, yl.y).cy;
    const stroke = yl.isLos
      ? LOS_COLOR
      : yl.isMidfield55
        ? MIDFIELD_COLOR
        : yl.isGoalLine
          ? GOAL_LINE_COLOR
          : yl.isDeadLine
            ? '#475569'
            : FIELD_LINE_COLOR;
    const strokeWidth = yl.isLos
      ? 2.6
      : yl.isGoalLine || yl.isMidfield55 || yl.isDeadLine
        ? 3
        : 1.3;

    layer.add(
      new Konva.Line({
        points: [0, cy, STAGE_WIDTH, cy],
        stroke,
        strokeWidth,
      }),
    );

    if (yl.fieldNumber) {
      const numColor = yl.isMidfield55 ? MIDFIELD_COLOR : '#94A3B8';
      const numOpacity = yl.isMidfield55 ? 0.5 : 0.55;
      layer.add(
        new Konva.Text({
          x: leftNumberCx,
          y: cy,
          width: 84,
          height: 44,
          offsetX: 42,
          offsetY: 22,
          rotation: 90,
          align: 'center',
          verticalAlign: 'middle',
          text: yl.fieldNumber,
          fontSize: 40,
          fontFamily: 'Barlow Condensed, Inter, sans-serif',
          fontStyle: 'bold',
          letterSpacing: 10,
          fill: numColor,
          opacity: numOpacity,
        }),
      );
      layer.add(
        new Konva.Text({
          x: rightNumberCx,
          y: cy,
          width: 84,
          height: 44,
          offsetX: 42,
          offsetY: 22,
          rotation: -90,
          align: 'center',
          verticalAlign: 'middle',
          text: yl.fieldNumber,
          fontSize: 40,
          fontFamily: 'Barlow Condensed, Inter, sans-serif',
          fontStyle: 'bold',
          letterSpacing: 10,
          fill: numColor,
          opacity: numOpacity,
        }),
      );
    }

    if (yl.label) {
      const labelColor = yl.isMidfield55 ? MIDFIELD_COLOR : '#64748B';
      const fontSize = yl.isMidfield55 || yl.isGoalLine ? 18 : 15;
      const fontStyle = yl.isMidfield55 || yl.isGoalLine ? 'bold' : '600';
      const badgeY = yl.isDeadLine ? cy + 6 : cy - 22;
      // Left and right sideline badges
      layer.add(
        new Konva.Text({
          x: 28,
          y: badgeY,
          text: yl.label,
          fontSize,
          fontFamily: 'Barlow Condensed, Inter, sans-serif',
          fontStyle,
          fill: labelColor,
        }),
      );
      layer.add(
        new Konva.Text({
          x: STAGE_WIDTH - 64,
          y: badgeY,
          width: 36,
          align: 'right',
          text: yl.label,
          fontSize,
          fontFamily: 'Barlow Condensed, Inter, sans-serif',
          fontStyle,
          fill: labelColor,
        }),
      );
    }
  }

  // Canadian Goal Post marker on Goal Line (sits on goal line in CFL/Canadian football)
  if (spec.goalPostOnY !== undefined) {
    const gp = yardToCanvas(32.5, spec.goalPostOnY);
    layer.add(
      new Konva.Line({
        points: [gp.cx - 18, gp.cy, gp.cx + 18, gp.cy],
        stroke: '#D97706',
        strokeWidth: 4,
        lineCap: 'round',
      }),
    );
    layer.add(
      new Konva.Circle({
        x: gp.cx,
        y: gp.cy,
        radius: 5,
        fill: '#F59E0B',
        stroke: '#92400E',
        strokeWidth: 1.5,
      }),
    );
  }

  // Sideline vertical borders (crisp framing on the white PNG)
  layer.add(
    new Konva.Line({
      points: [1, 0, 1, STAGE_HEIGHT],
      stroke: '#94A3B8',
      strokeWidth: 2,
    }),
  );
  layer.add(
    new Konva.Line({
      points: [STAGE_WIDTH - 1, 0, STAGE_WIDTH - 1, STAGE_HEIGHT],
      stroke: '#94A3B8',
      strokeWidth: 2,
    }),
  );

  // Football icon on LOS
  const ballPos = yardToCanvas(getBallX(ballPlacement), 0);
  layer.add(
    new Konva.Ellipse({
      x: ballPos.cx,
      y: ballPos.cy,
      radiusX: 7,
      radiusY: 4.5,
      fill: '#78350F',
      stroke: '#FFFFFF',
      strokeWidth: 1.2,
    }),
  );
}

export function shouldIncludeDefenseInDiagram(play: PlayDocument): boolean {
  return Boolean(play.canvas.showDefense && play.canvas.defense.length > 0);
}

export function needsDefenseThumbnailRefresh(play: PlayDocument): boolean {
  return Boolean(
    play.canvas.showDefense &&
      play.canvas.defense.length > 0 &&
      !play.canvas.includeDefenseInExport,
  );
}

export function populateDiagramLayer(layer: Konva.Layer, play: PlayDocument): void {
  const { zones, routes, offense, defense, annotations } = play.canvas;

  // 1. Shaded Zones
  for (const zone of zones) {
    if (zone.shape === 'rect') {
      const topLeft = yardToCanvas(zone.x, zone.y + zone.height);
      layer.add(
        new Konva.Rect({
          x: topLeft.cx,
          y: topLeft.cy,
          width: zone.width * PX_PER_YARD,
          height: zone.height * PX_PER_YARD,
          fill: zone.fill,
          stroke: zone.stroke,
          strokeWidth: 1.8,
          dash: [6, 4],
          opacity: zone.opacity,
          cornerRadius: 6,
        }),
      );
    } else {
      const center = yardToCanvas(zone.x, zone.y);
      layer.add(
        new Konva.Ellipse({
          x: center.cx,
          y: center.cy,
          radiusX: (zone.width * PX_PER_YARD) / 2,
          radiusY: (zone.height * PX_PER_YARD) / 2,
          fill: zone.fill,
          stroke: zone.stroke,
          strokeWidth: 1.8,
          dash: [6, 4],
          opacity: zone.opacity,
        }),
      );
    }
  }

  // 2. Routes & Blocking Lines (supports continuous multi-style segments)
  for (const route of routes) {
    const baseFlat = routePointsToCanvasFlat(route.points);
    if (baseFlat.length < 4) continue;

    const runs = groupRouteSegmentRuns(route.points, getRouteSegmentStyles(route));
    for (const run of runs) {
      const runFlat = routePointsToCanvasFlat(run.points);
      if (runFlat.length < 4) continue;

      const drawPts = run.style === 'waggle' ? buildZigzagPoints(runFlat) : runFlat;
      layer.add(
        new Konva.Line({
          points: drawPts,
          stroke: route.color,
          strokeWidth: route.strokeWidth,
          tension: run.style === 'curved' ? 0.45 : 0,
          dash: run.style === 'dashed' ? [9, 6] : undefined,
          lineCap: 'round',
          lineJoin: 'round',
        }),
      );
    }

    const endCap = computeEndCapGeometry(baseFlat, route.ending, route.strokeWidth);
    if (endCap?.type === 'arrow' && endCap.arrowPoints) {
      layer.add(
        new Konva.Line({
          points: endCap.arrowPoints,
          closed: true,
          fill: route.color,
          stroke: route.color,
          strokeWidth: 1,
          lineJoin: 'round',
        }),
      );
    } else if (endCap?.type === 't-cap' && endCap.tCapPoints) {
      layer.add(
        new Konva.Line({
          points: endCap.tCapPoints,
          stroke: route.color,
          strokeWidth: route.strokeWidth + 0.5,
          lineCap: 'round',
        }),
      );
    } else if (endCap?.type === 'dot' && endCap.dotRadius) {
      layer.add(
        new Konva.Circle({
          x: endCap.tipX,
          y: endCap.tipY,
          radius: endCap.dotRadius,
          fill: route.color,
        }),
      );
    }
  }

  // 3. Offensive 12 Players
  for (const player of offense) {
    const { cx, cy } = yardToCanvas(player.x, player.y);
    const group = new Konva.Group({ x: cx, y: cy });

    if (player.shape === 'square') {
      const size = 26;
      group.add(
        new Konva.Rect({
          x: -size / 2,
          y: -size / 2,
          width: size,
          height: size,
          cornerRadius: 4,
          fill: player.fill,
          stroke: player.stroke,
          strokeWidth: 2.2,
        }),
      );
    } else {
      group.add(
        new Konva.Circle({
          x: 0,
          y: 0,
          radius: 14,
          fill: player.fill,
          stroke: player.stroke,
          strokeWidth: 2.2,
        }),
      );
    }

    const fontSize = player.label.length >= 4 ? 9 : player.label.length === 3 ? 10 : 11;
    group.add(
      new Konva.Text({
        x: -16,
        y: -fontSize / 2 - 1,
        width: 32,
        align: 'center',
        text: player.label,
        fontSize,
        fontFamily: 'Inter, sans-serif',
        fontStyle: 'bold',
        fill: player.textColor,
      }),
    );

    layer.add(group);
  }

  // 4. Defensive Overlay (rendered whenever Defense is toggled on)
  if (shouldIncludeDefenseInDiagram(play)) {
    for (const def of defense) {
      const { cx, cy } = yardToCanvas(def.x, def.y);
      const defShape = def.shape ?? 'circle';
      const defFill = def.fill ?? '#FEF2F2';
      const defStroke = def.stroke ?? '#B91C1C';
      const defTextColor = def.textColor ?? '#991B1B';
      const group = new Konva.Group({ x: cx, y: cy });
      if (defShape === 'square') {
        group.add(
          new Konva.Rect({
            x: -12.5,
            y: -12.5,
            width: 25,
            height: 25,
            cornerRadius: 4,
            fill: defFill,
            stroke: defStroke,
            strokeWidth: 2,
          }),
        );
      } else {
        group.add(
          new Konva.Circle({
            x: 0,
            y: 0,
            radius: 13,
            fill: defFill,
            stroke: defStroke,
            strokeWidth: 2,
          }),
        );
      }
      const fontSize = def.label.length >= 3 ? 9.5 : 11;
      group.add(
        new Konva.Text({
          x: -15,
          y: -fontSize / 2 - 1,
          width: 30,
          align: 'center',
          text: def.label,
          fontSize,
          fontFamily: 'Inter, sans-serif',
          fontStyle: 'bold',
          fill: defTextColor,
        }),
      );
      layer.add(group);
    }
  }

  // 5. Text Annotations
  for (const ann of annotations) {
    const { cx, cy } = yardToCanvas(ann.x, ann.y);
    layer.add(
      new Konva.Text({
        x: cx,
        y: cy,
        text: ann.text,
        fontSize: ann.fontSize,
        fontFamily: 'Inter, sans-serif',
        fontStyle: 'bold',
        fill: ann.color,
      }),
    );
  }
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Renders a PlayDocument onto an offscreen headless Konva.Stage (1300x720)
 * with a crisp white field background at 2x pixelRatio (2600x1440 PNG).
 */
export async function renderPlayToPngBlob(play: PlayDocument): Promise<Blob> {
  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '-99999px';
  container.style.width = `${STAGE_WIDTH}px`;
  container.style.height = `${STAGE_HEIGHT}px`;
  container.style.pointerEvents = 'none';
  document.body.appendChild(container);

  let stage: Konva.Stage | null = null;
  try {
    stage = new Konva.Stage({
      container,
      width: STAGE_WIDTH,
      height: STAGE_HEIGHT,
    });

    const fieldLayer = new Konva.Layer();
    const diagramLayer = new Konva.Layer();
    populateFieldLayer(fieldLayer, play);
    populateDiagramLayer(diagramLayer, play);

    stage.add(fieldLayer);
    stage.add(diagramLayer);
    stage.draw();

    const canvas = stage.toCanvas({ pixelRatio: 2 });
    const blob = await new Promise<Blob | null>((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((b) => resolve(b), 'image/png');
      } else {
        resolve(null);
      }
    });

    if (blob) {
      return blob;
    }

    const dataUrl = stage.toDataURL({ pixelRatio: 2, mimeType: 'image/png' });
    return dataUrlToBlob(dataUrl);
  } finally {
    if (stage) {
      stage.destroy();
    }
    container.remove();
  }
}
