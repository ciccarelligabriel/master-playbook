import { describe, expect, it } from 'vitest';
import type { PlayRoute } from '../types/playbook';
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
  findNearestRouteAnchor,
  getBallX,
  getFieldMarkingsSpec,
  getRouteSegmentStyles,
  groupRouteSegmentRuns,
  mirrorPlayDocument,
  mirrorX,
  shiftCanvasForBallPlacement,
  snapValue,
  translatePlayerAndAttachedRoutes,
  translateRouteWithDescendants,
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

  it('groups continuous multi-style route segments and falls back cleanly for legacy routes', () => {
    const legacy: PlayRoute = {
      id: 'leg',
      lineType: 'waggle',
      waggleStyle: 'dashed',
      ending: 'arrow',
      color: '#B91C1C',
      strokeWidth: 3,
      points: [
        { x: 10, y: -2 },
        { x: 16, y: -2 },
        { x: 16, y: 10 },
      ],
    };
    expect(getRouteSegmentStyles(legacy)).toEqual(['dashed', 'dashed']);

    const mixedPoints = [
      { x: 10, y: -2 },
      { x: 15, y: -2 },
      { x: 15, y: 0 },
      { x: 15, y: 8 },
      { x: 22, y: 12 },
    ];
    const runs = groupRouteSegmentRuns(mixedPoints, [
      'waggle',
      'waggle',
      'curved',
      'curved',
    ]);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toEqual({
      style: 'waggle',
      points: [
        { x: 10, y: -2 },
        { x: 15, y: -2 },
        { x: 15, y: 0 },
      ],
      startSegmentIndex: 0,
    });
    expect(runs[1]).toEqual({
      style: 'curved',
      points: [
        { x: 15, y: 0 },
        { x: 15, y: 8 },
        { x: 22, y: 12 },
      ],
      startSegmentIndex: 2,
    });
  });

  it('snaps new branches to route stems/waypoints and moves player, stem, and nested branches together', () => {
    const play = createNewPlay();
    const zPlayer = play.canvas.offense.find((p) => p.roleKey === 'Z')!;

    const stemRoute: PlayRoute = {
      id: 'z-stem',
      playerId: zPlayer.id,
      lineType: 'straight',
      segmentStyles: ['solid', 'solid'],
      ending: 'arrow',
      color: '#B91C1C',
      strokeWidth: 3,
      points: [
        { x: zPlayer.x, y: zPlayer.y },
        { x: zPlayer.x, y: 10 },
        { x: zPlayer.x, y: 20 },
      ],
    };

    // Click near midpoint (t=0.5) of segment 1 ([z.x, 10] -> [z.x, 20])
    const anchor = findNearestRouteAnchor({ x: zPlayer.x + 0.4, y: 15 }, [stemRoute]);
    expect(anchor).not.toBeNull();
    expect(anchor!.route.id).toBe('z-stem');
    expect(anchor!.segmentIndex).toBe(1);
    expect(anchor!.t).toBeCloseTo(0.5, 2);

    const branchRoute: PlayRoute = {
      id: 'z-post-branch',
      playerId: anchor!.route.playerId,
      parentRouteId: anchor!.route.id,
      parentAnchor: {
        routeId: anchor!.route.id,
        segmentIndex: anchor!.segmentIndex,
        t: anchor!.t,
      },
      lineType: 'straight',
      segmentStyles: ['solid'],
      ending: 'arrow',
      color: '#B91C1C',
      strokeWidth: 3,
      points: [anchor!.point, { x: zPlayer.x - 10, y: 22 }],
    };

    // Also test nested branch without explicit playerId (only parentRouteId)
    const nestedBranch: PlayRoute = {
      id: 'nested-opt',
      parentRouteId: branchRoute.id,
      parentAnchor: {
        routeId: branchRoute.id,
        segmentIndex: 0,
        t: 0.5,
      },
      lineType: 'curved',
      segmentStyles: ['curved'],
      ending: 'arrow',
      color: '#B91C1C',
      strokeWidth: 3,
      points: [
        { x: zPlayer.x - 5, y: 18.5 },
        { x: zPlayer.x - 5, y: 24 },
      ],
    };

    const moved = translatePlayerAndAttachedRoutes(
      play.canvas.offense,
      [stemRoute, branchRoute, nestedBranch],
      zPlayer.id,
      zPlayer.x - 4,
      zPlayer.y,
    );

    const movedZ = moved.offense.find((p) => p.id === zPlayer.id)!;
    expect(movedZ.x).toBe(zPlayer.x - 4);
    expect(moved.routes[0].points[0].x).toBe(zPlayer.x - 4);
    expect(moved.routes[1].points[0].x).toBe(anchor!.point.x - 4);
    expect(moved.routes[1].points[1].x).toBe(zPlayer.x - 14);
    expect(moved.routes[2].points[1].x).toBe(zPlayer.x - 9);

    // Reshaping parent route tip translates child branch anchored on segment 1
    const updatedParentPts = [
      moved.routes[0].points[0],
      moved.routes[0].points[1],
      { x: moved.routes[0].points[2].x + 2, y: 20 },
    ];
    const reshaped = translateRouteWithDescendants(
      moved.routes,
      'z-stem',
      updatedParentPts,
    );
    // Anchor at t=0.5 between old x and old x+2 moves child start by +1
    expect(reshaped[1].points[0].x).toBe(moved.routes[1].points[0].x + 1);
    expect(reshaped[2].points[0].x).toBe(moved.routes[2].points[0].x + 1);

    // Mirroring preserves segmentStyles and parentAnchor cleanly
    play.canvas.routes = [stemRoute, branchRoute];
    const mirrored = mirrorPlayDocument(play, { asCopy: true });
    expect(mirrored.canvas.routes[0].segmentStyles).toEqual(['solid', 'solid']);
    expect(mirrored.canvas.routes[1].parentAnchor).toEqual(branchRoute.parentAnchor);
    expect(mirrored.canvas.routes[1].points[0].x).toBe(
      mirrorX(branchRoute.points[0].x),
    );
  });
});
