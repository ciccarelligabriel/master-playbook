import { Circle, Ellipse, Group, Layer, Line, Rect, Text } from 'react-konva';
import type { BallPlacement, FieldView } from '../../types/playbook';
import {
  FIELD_NUMBERS_LEFT_X,
  FIELD_NUMBERS_RIGHT_X,
  LEFT_HASH_X,
  PX_PER_YARD,
  RIGHT_HASH_X,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  getBallX,
  getFieldMarkingsSpec,
  yardToCanvas,
} from '../../utils/fieldGeometry';

interface FieldLayerProps {
  fieldView: FieldView;
  ballPlacement: BallPlacement;
  gridSnap: boolean;
  snapStepYards: 0.5 | 1;
}

export function FieldLayer({
  fieldView,
  ballPlacement,
  gridSnap,
  snapStepYards,
}: FieldLayerProps) {
  const spec = getFieldMarkingsSpec(fieldView);
  const leftHashCx = LEFT_HASH_X * PX_PER_YARD;
  const rightHashCx = RIGHT_HASH_X * PX_PER_YARD;
  const leftNumberCx = FIELD_NUMBERS_LEFT_X * PX_PER_YARD;
  const rightNumberCx = FIELD_NUMBERS_RIGHT_X * PX_PER_YARD;
  const neutralTop = yardToCanvas(0, 1).cy;
  const neutralBottom = yardToCanvas(0, 0).cy;
  const ballPos = yardToCanvas(getBallX(ballPlacement), 0);

  // Build 1-yard ticks
  const yardTicks: number[] = [];
  for (let y = -10; y <= 25; y += 1) {
    if (y % 5 === 0) continue;
    if (spec.endZoneRange && y > spec.endZoneRange.yStart && y < spec.endZoneRange.yEnd) {
      continue;
    }
    yardTicks.push(y);
  }

  // Subtle alignment grid lines when snap is active (UI helper only; omitted from PNG)
  const snapVerticalLines: number[] = [];
  if (gridSnap) {
    const step = snapStepYards === 1 ? 1 : 1;
    for (let x = 5; x < 65; x += step) {
      if (x % 5 === 0) snapVerticalLines.push(x);
    }
  }

  const endZoneTop = spec.endZoneRange
    ? yardToCanvas(0, spec.endZoneRange.yEnd).cy
    : 0;
  const endZoneBottom = spec.endZoneRange
    ? yardToCanvas(0, spec.endZoneRange.yStart).cy
    : 0;
  const endZoneHeight = Math.max(0, endZoneBottom - endZoneTop);
  const endZoneLarge =
    spec.endZoneRange !== undefined &&
    spec.endZoneRange.yEnd - spec.endZoneRange.yStart >= 15;

  return (
    <Layer listening={false}>
      {/* Solid Crisp White Canvas Background */}
      <Rect x={0} y={0} width={STAGE_WIDTH} height={STAGE_HEIGHT} fill="#FFFFFF" />

      {/* End Zone tint when in Red Zone or Goal Line */}
      {spec.endZoneRange && (
        <>
          <Rect
            x={0}
            y={endZoneTop}
            width={STAGE_WIDTH}
            height={endZoneHeight}
            fill="#E2E8F0"
            opacity={0.32}
          />
          <Text
            x={0}
            y={endZoneTop}
            width={STAGE_WIDTH}
            height={endZoneHeight}
            align="center"
            verticalAlign="middle"
            text="END ZONE"
            fontSize={endZoneLarge ? 48 : 26}
            fontFamily="Barlow Condensed, Inter, sans-serif"
            fontStyle="bold"
            letterSpacing={14}
            fill="#94A3B8"
            opacity={0.35}
          />
        </>
      )}

      {/* Subtle 5-yard vertical guide lines when grid snap is enabled */}
      {snapVerticalLines.map((x) => (
        <Line
          key={`vg-${x}`}
          points={[x * PX_PER_YARD, 0, x * PX_PER_YARD, STAGE_HEIGHT]}
          stroke="#F1F5F9"
          strokeWidth={1}
        />
      ))}

      {/* 1-Yard Canadian Neutral Zone */}
      <Rect
        x={0}
        y={neutralTop}
        width={STAGE_WIDTH}
        height={neutralBottom - neutralTop}
        fill="#0F223D"
        opacity={0.06}
      />
      <Line
        points={[0, neutralTop, STAGE_WIDTH, neutralTop]}
        stroke="#94A3B8"
        strokeWidth={1}
        dash={[4, 6]}
      />

      {/* Field vs Boundary labels when ball is on a hash */}
      {ballPlacement !== 'middle' && (
        <>
          <Text
            x={ballPlacement === 'left' ? 32 : STAGE_WIDTH - 132}
            y={LOS_LABEL_Y}
            width={100}
            align={ballPlacement === 'left' ? 'left' : 'right'}
            text="BOUNDARY"
            fontSize={10}
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fill="#94A3B8"
            letterSpacing={1.4}
          />
          <Text
            x={ballPlacement === 'left' ? STAGE_WIDTH - 132 : 32}
            y={LOS_LABEL_Y}
            width={100}
            align={ballPlacement === 'left' ? 'right' : 'left'}
            text="FIELD"
            fontSize={10}
            fontFamily="Inter, sans-serif"
            fontStyle="bold"
            fill="#94A3B8"
            letterSpacing={1.4}
          />
        </>
      )}

      {/* 1-Yard Sideline & Canadian Hash Ticks (24yd / 41yd) */}
      {yardTicks.map((y) => {
        const cy = yardToCanvas(0, y).cy;
        return (
          <Group key={`tick-${y}`}>
            <Line points={[4, cy, 18, cy]} stroke="#94A3B8" strokeWidth={1.2} />
            <Line
              points={[STAGE_WIDTH - 18, cy, STAGE_WIDTH - 4, cy]}
              stroke="#94A3B8"
              strokeWidth={1.2}
            />
            <Line
              points={[leftHashCx - 8, cy, leftHashCx + 8, cy]}
              stroke="#94A3B8"
              strokeWidth={1.3}
            />
            <Line
              points={[rightHashCx - 8, cy, rightHashCx + 8, cy]}
              stroke="#94A3B8"
              strokeWidth={1.3}
            />
          </Group>
        );
      })}

      {/* 5-Yard Horizontal Field Lines, On-Field Numbers & Sideline Badges */}
      {spec.yardLines.map((yl) => {
        const cy = yardToCanvas(0, yl.y).cy;
        const stroke = yl.isLos
          ? '#0F223D'
          : yl.isMidfield55
            ? '#B91C1C'
            : yl.isGoalLine
              ? '#0F223D'
              : yl.isDeadLine
                ? '#475569'
                : '#CBD5E1';
        const strokeWidth = yl.isLos
          ? 2.6
          : yl.isGoalLine || yl.isMidfield55 || yl.isDeadLine
            ? 3
            : 1.3;

        return (
          <Group key={`yl-${yl.y}`}>
            <Line points={[0, cy, STAGE_WIDTH, cy]} stroke={stroke} strokeWidth={strokeWidth} />

            {/* Authentic Canadian On-Field Yardage Numbers (9-11 yds from sidelines) */}
            {yl.fieldNumber && (
              <>
                <Text
                  x={leftNumberCx}
                  y={cy}
                  width={84}
                  height={44}
                  offsetX={42}
                  offsetY={22}
                  rotation={90}
                  align="center"
                  verticalAlign="middle"
                  text={yl.fieldNumber}
                  fontSize={40}
                  fontFamily="Barlow Condensed, Inter, sans-serif"
                  fontStyle="bold"
                  letterSpacing={10}
                  fill={yl.isMidfield55 ? '#B91C1C' : '#94A3B8'}
                  opacity={yl.isMidfield55 ? 0.5 : 0.55}
                />
                <Text
                  x={rightNumberCx}
                  y={cy}
                  width={84}
                  height={44}
                  offsetX={42}
                  offsetY={22}
                  rotation={-90}
                  align="center"
                  verticalAlign="middle"
                  text={yl.fieldNumber}
                  fontSize={40}
                  fontFamily="Barlow Condensed, Inter, sans-serif"
                  fontStyle="bold"
                  letterSpacing={10}
                  fill={yl.isMidfield55 ? '#B91C1C' : '#94A3B8'}
                  opacity={yl.isMidfield55 ? 0.5 : 0.55}
                />
              </>
            )}

            {/* Sideline Badges (e.g., G, END) */}
            {yl.label && (
              <>
                <Text
                  x={28}
                  y={yl.isDeadLine ? cy + 6 : cy - 22}
                  text={yl.label}
                  fontSize={yl.isMidfield55 || yl.isGoalLine ? 18 : 15}
                  fontFamily="Barlow Condensed, Inter, sans-serif"
                  fontStyle={yl.isMidfield55 || yl.isGoalLine ? 'bold' : '600'}
                  fill={yl.isMidfield55 ? '#B91C1C' : '#64748B'}
                />
                <Text
                  x={STAGE_WIDTH - 64}
                  y={yl.isDeadLine ? cy + 6 : cy - 22}
                  width={36}
                  align="right"
                  text={yl.label}
                  fontSize={yl.isMidfield55 || yl.isGoalLine ? 18 : 15}
                  fontFamily="Barlow Condensed, Inter, sans-serif"
                  fontStyle={yl.isMidfield55 || yl.isGoalLine ? 'bold' : '600'}
                  fill={yl.isMidfield55 ? '#B91C1C' : '#64748B'}
                />
              </>
            )}
          </Group>
        );
      })}

      {/* Canadian Goal Post sits on the Goal Line */}
      {spec.goalPostOnY !== undefined && (
        <Group>
          <Line
            points={[
              yardToCanvas(32.5, spec.goalPostOnY).cx - 18,
              yardToCanvas(32.5, spec.goalPostOnY).cy,
              yardToCanvas(32.5, spec.goalPostOnY).cx + 18,
              yardToCanvas(32.5, spec.goalPostOnY).cy,
            ]}
            stroke="#D97706"
            strokeWidth={4}
            lineCap="round"
          />
          <Circle
            x={yardToCanvas(32.5, spec.goalPostOnY).cx}
            y={yardToCanvas(32.5, spec.goalPostOnY).cy}
            radius={5}
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth={1.5}
          />
        </Group>
      )}

      {/* Sidelines */}
      <Line points={[1, 0, 1, STAGE_HEIGHT]} stroke="#94A3B8" strokeWidth={2} />
      <Line
        points={[STAGE_WIDTH - 1, 0, STAGE_WIDTH - 1, STAGE_HEIGHT]}
        stroke="#94A3B8"
        strokeWidth={2}
      />

      {/* Football on LOS */}
      <Ellipse
        x={ballPos.cx}
        y={ballPos.cy}
        radiusX={7}
        radiusY={4.5}
        fill="#78350F"
        stroke="#FFFFFF"
        strokeWidth={1.2}
      />

      {/* Crisp Outer Border for Full-Viewport Stage */}
      <Rect
        x={0}
        y={0}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        stroke="#CBD5E1"
        strokeWidth={2}
        listening={false}
      />
    </Layer>
  );
}

const LOS_LABEL_Y = yardToCanvas(0, -9.2).cy;
