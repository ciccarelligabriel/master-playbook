import { describe, expect, it } from 'vitest';
import { createNewPlay } from '../utils/defaults';
import {
  CENTER_X,
  FIELD_NUMBERS_LEFT_X,
  FIELD_NUMBERS_RIGHT_X,
  FIELD_WIDTH_YARDS,
  LEFT_HASH_X,
  RIGHT_HASH_X,
  canvasToYard,
  clampFieldYard,
  getBallX,
  getFieldMarkingsSpec,
  mirrorPlayDocument,
  mirrorX,
  shiftCanvasForBallPlacement,
  snapValue,
  yardToCanvas,
} from '../utils/fieldGeometry';

describe('fieldGeometry', () => {
  it('converts yard coordinates to canvas pixels and back accurately', () => {
    const sample = { x: 24, y: 12.5 };
    const { cx, cy } = yardToCanvas(sample.x, sample.y);
    const back = canvasToYard(cx, cy);
    expect(back).toEqual(sample);
  });

  it('snaps coordinates to 0.5 or 1 yard increments when enabled', () => {
    expect(snapValue(12.37, 0.5, true)).toBe(12.5);
    expect(snapValue(12.37, 1, true)).toBe(12);
    expect(snapValue(12.37, 0.5, false)).toBe(12.37);
  });

  it('returns Canadian hash X coordinates cleanly', () => {
    expect(getBallX('left')).toBe(LEFT_HASH_X);
    expect(getBallX('middle')).toBe(CENTER_X);
    expect(getBallX('right')).toBe(RIGHT_HASH_X);
    expect(FIELD_WIDTH_YARDS).toBe(65);
  });

  it('mirrors all 12 offense, routes, defense, zones, annotations, ball hash, and direction cleanly', () => {
    const base = createNewPlay({ ballPlacement: 'left' });
    base.metadata.name = '64 Stick';
    base.canvas.showDefense = true;

    const slotPlayer = base.canvas.offense.find((p) => p.roleKey === 'Slot')!;
    const ltPlayer = base.canvas.offense.find((p) => p.roleKey === 'LT')!;
    const rtPlayer = base.canvas.offense.find((p) => p.roleKey === 'RT')!;

    base.canvas.routes = [
      {
        id: 'r1',
        playerId: slotPlayer.id,
        lineType: 'straight',
        ending: 'arrow',
        color: '#B91C1C',
        strokeWidth: 3,
        points: [
          { x: slotPlayer.x, y: slotPlayer.y },
          { x: slotPlayer.x, y: 6 },
          { x: slotPlayer.x + 5, y: 8 },
        ],
      },
    ];

    base.canvas.zones = [
      {
        id: 'z1',
        shape: 'rect',
        x: 10,
        y: 5,
        width: 8,
        height: 4,
        fill: '#0F223D',
        stroke: '#0F223D',
        opacity: 0.2,
      },
      {
        id: 'z2',
        shape: 'oval',
        x: 20,
        y: 12,
        width: 6,
        height: 6,
        fill: '#B91C1C',
        stroke: '#B91C1C',
        opacity: 0.2,
      },
    ];

    base.canvas.annotations = [
      {
        id: 'a1',
        text: 'H.B.R.',
        x: 15,
        y: 14,
        color: '#B91C1C',
        fontSize: 15,
      },
    ];

    const flipped = mirrorPlayDocument(base, { asCopy: true });

    expect(flipped.id).not.toBe(base.id);
    expect(flipped.metadata.name).toBe('64 Stick (Flip)');
    expect(flipped.metadata.direction).toBe('Flip (Boundary)');
    expect(flipped.canvas.ballPlacement).toBe('right');

    // LT and RT swap roleKey & label while mirroring X coordinates
    const mirroredOldLt = flipped.canvas.offense.find((p) => p.id === ltPlayer.id)!;
    const mirroredOldRt = flipped.canvas.offense.find((p) => p.id === rtPlayer.id)!;
    expect(mirroredOldLt.roleKey).toBe('RT');
    expect(mirroredOldLt.label).toBe('RT');
    expect(mirroredOldLt.x).toBe(mirrorX(ltPlayer.x));
    expect(mirroredOldRt.roleKey).toBe('LT');
    expect(mirroredOldRt.label).toBe('LT');

    // Route mirrors accurately
    expect(flipped.canvas.routes[0].points[2].x).toBe(mirrorX(slotPlayer.x + 5));

    // Rect zone x flips from left edge [10..18] -> [47..55]
    expect(flipped.canvas.zones[0].x).toBe(47);
    expect(flipped.canvas.zones[1].x).toBe(45);
    expect(flipped.canvas.annotations[0].x).toBe(50);

    // Double mirror restores exact coordinates & OL labels
    const doubleFlipped = mirrorPlayDocument(flipped, { asCopy: true });
    expect(doubleFlipped.metadata.name).toBe('64 Stick (Base)');
    expect(doubleFlipped.metadata.direction).toBe('Base (Field)');
    expect(doubleFlipped.canvas.ballPlacement).toBe('left');
    expect(doubleFlipped.canvas.routes[0].points).toEqual(base.canvas.routes[0].points);
    expect(doubleFlipped.canvas.zones[0].x).toBe(10);
  });

  it('shifts offense, defense, and routes when ball placement changes', () => {
    const play = createNewPlay({ ballPlacement: 'middle' });
    const cBefore = play.canvas.offense.find((p) => p.roleKey === 'C')!;
    expect(cBefore.x).toBe(CENTER_X);

    const shifted = shiftCanvasForBallPlacement(play.canvas, 'left');
    const cAfter = shifted.offense.find((p) => p.roleKey === 'C')!;
    expect(cAfter.x).toBe(LEFT_HASH_X);
  });

  it('clamps out-of-bounds yard coordinates inside the 65-yard field', () => {
    const clamped = clampFieldYard(-5, 50);
    expect(clamped.x).toBeGreaterThanOrEqual(0.8);
    expect(clamped.y).toBeLessThanOrEqual(25);
  });

  it('provides symmetric Canadian on-field numbers and authentic markings for all field views', () => {
    expect(FIELD_NUMBERS_LEFT_X).toBe(10);
    expect(FIELD_NUMBERS_RIGHT_X).toBe(55);
    expect(FIELD_NUMBERS_LEFT_X + FIELD_NUMBERS_RIGHT_X).toBe(FIELD_WIDTH_YARDS);
    expect(mirrorX(FIELD_NUMBERS_LEFT_X)).toBe(FIELD_NUMBERS_RIGHT_X);

    const nums = (view: Parameters<typeof getFieldMarkingsSpec>[0]) =>
      getFieldMarkingsSpec(view)
        .yardLines.map((yl) => yl.fieldNumber)
        .filter((n): n is string => Boolean(n));

    expect(nums('open')).toEqual(['30', '40', '50']);
    expect(nums('midfield55')).toEqual(['50', '55', '50', '40']);
    expect(nums('redzone')).toEqual(['20', '10']);
    expect(nums('goalline')).toEqual(['10']);
  });
});
