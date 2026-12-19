import { describe, expect, it } from 'vitest';
import type { BlockingSchemeTemplate, RouteTemplate } from '../types/playbook';
import {
  createNewPlay,
  createStarterDefenseTemplates,
  extractDefenseTemplateFromCanvas,
  instantiateDefenseTemplate,
} from '../utils/defaults';
import { getBallX } from '../utils/fieldGeometry';
import {
  applyBlockingSchemeToCanvas,
  applyRouteTemplateToCanvas,
  createStarterTemplates,
  extractBlockingSchemeFromCanvas,
  extractRouteTemplateFromCanvas,
  getRouteTemplatePositions,
  inferPlayerTemplatePosition,
  instantiateRouteTemplateForPlayer,
} from '../utils/templates';

describe('templates & defense templates', () => {
  it('seeds valid starter blocking schemes, routes, and defense templates', () => {
    const starterTemplates = createStarterTemplates();
    const blocking = starterTemplates.filter(
      (t): t is BlockingSchemeTemplate => t.kind === 'blocking',
    );
    const routes = starterTemplates.filter(
      (t): t is RouteTemplate => t.kind === 'route',
    );
    expect(blocking.length).toBeGreaterThanOrEqual(5);
    expect(routes.length).toBeGreaterThanOrEqual(10);

    const starterDefenses = createStarterDefenseTemplates();
    expect(starterDefenses).toHaveLength(6);
    for (const def of starterDefenses) {
      expect(def.players).toHaveLength(12);
    }
  });

  it('auto-mirrors single-player route templates based on side of ball and honors flipHorizontal', () => {
    const play = createNewPlay();
    const ballX = getBallX(play.canvas.ballPlacement); // 32.5
    const slant = createStarterTemplates().find(
      (t): t is RouteTemplate => t.kind === 'route' && t.name === 'Slant',
    )!;
    const rightWr = play.canvas.offense.find((p) => p.roleKey === 'Z')!; // right of ball
    const leftWr = play.canvas.offense.find((p) => p.roleKey === 'W')!; // left of ball

    const rightRoute = instantiateRouteTemplateForPlayer(slant, rightWr, ballX);
    const leftRoute = instantiateRouteTemplateForPlayer(slant, leftWr, ballX);

    // Right WR breaks inside (left, smaller x)
    expect(rightRoute.points[2].x).toBeLessThan(rightWr.x);
    // Left WR breaks inside (right, larger x)
    expect(leftRoute.points[2].x).toBeGreaterThan(leftWr.x);

    const flippedRight = instantiateRouteTemplateForPlayer(slant, rightWr, ballX, {
      flipHorizontal: true,
    });
    expect(flippedRight.points[2].x).toBeGreaterThan(rightWr.x);
  });

  it('stamps blocking schemes uniformly, preserves WR routes, and flips LT/RT & LG/RG', () => {
    const play = createNewPlay();
    const wr = play.canvas.offense.find((p) => p.roleKey === 'Z')!;
    const wrRouteId = 'wr-keep-1';
    play.canvas.routes.push({
      id: wrRouteId,
      playerId: wr.id,
      lineType: 'straight',
      ending: 'arrow',
      color: '#DC2626',
      strokeWidth: 3,
      points: [
        { x: wr.x, y: wr.y },
        { x: wr.x, y: wr.y + 10 },
      ],
    });

    const halfSlide = createStarterTemplates().find(
      (t): t is BlockingSchemeTemplate =>
        t.kind === 'blocking' && t.name === 'Half-Slide Left (Pass Pro)',
    )!;

    const afterInsert = applyBlockingSchemeToCanvas(play.canvas, halfSlide);
    // WR route untouched
    expect(afterInsert.routes.some((r) => r.id === wrRouteId)).toBe(true);
    // All 5 OL + RB stamped
    expect(afterInsert.routes.length).toBe(1 + halfSlide.rules.length);

    // Flip left <-> right
    const afterFlip = applyBlockingSchemeToCanvas(afterInsert, halfSlide, {
      flipHorizontal: true,
    });
    expect(afterFlip.routes.some((r) => r.id === wrRouteId)).toBe(true);
    // Replaced previous OL/RB lines instead of duplicating
    expect(afterFlip.routes.length).toBe(1 + halfSlide.rules.length);

    const rt = afterFlip.offense.find((p) => p.roleKey === 'RT')!;
    const rtRoute = afterFlip.routes.find((r) => r.playerId === rt.id)!;
    // Mirrored LT slide (-1.5) becomes +1.5 on RT
    expect(rtRoute.points[1].x - rt.x).toBeCloseTo(1.5, 2);
  });

  it('round-trips extracted route, blocking scheme, and defense templates', () => {
    const play = createNewPlay();
    const ballX = getBallX(play.canvas.ballPlacement);
    const leftWr = play.canvas.offense.find((p) => p.roleKey === 'W')!;
    const route = {
      id: 'r-test',
      playerId: leftWr.id,
      lineType: 'straight' as const,
      ending: 'arrow' as const,
      color: '#2563EB',
      strokeWidth: 3,
      points: [
        { x: leftWr.x, y: leftWr.y },
        { x: leftWr.x, y: leftWr.y + 8 },
        { x: leftWr.x + 4, y: leftWr.y + 8 },
      ],
    };

    const routeTpl = extractRouteTemplateFromCanvas(route, leftWr, ballX, {
      name: 'In 8',
      category: 'WR / Slot',
      autoMirrorBySide: true,
    });
    // Left side inward (+4) stored canonically as right-side inward (-4)
    expect(routeTpl.route.points[2].dx).toBe(-4);

    const applied = applyRouteTemplateToCanvas(play.canvas, routeTpl, leftWr.id);
    expect(applied.createdRouteId).not.toBeNull();
    const created = applied.canvas.routes.find((r) => r.id === applied.createdRouteId)!;
    expect(created.points[2].x - leftWr.x).toBeCloseTo(4, 2);

    const ol = createStarterTemplates().find(
      (t): t is BlockingSchemeTemplate =>
        t.kind === 'blocking' && t.name === 'Inside Zone Right (Run)',
    )!;
    const withOl = applyBlockingSchemeToCanvas(play.canvas, ol);
    const extractedOl = extractBlockingSchemeFromCanvas(withOl, {
      name: 'Custom IZ',
      schemeType: 'Run Blocking',
    });
    expect(extractedOl.rules).toHaveLength(5);

    const defTpl = extractDefenseTemplateFromCanvas(
      play.canvas.defense.map((d, i) =>
        i === 0 ? { ...d, label: 'E', shape: 'square' as const, fill: '#2563EB' } : d,
      ),
      play.canvas.ballPlacement,
      { name: 'Custom Look', frontLabel: '4-3' },
    );
    const rehydrated = instantiateDefenseTemplate(defTpl, 'right');
    expect(rehydrated[0].label).toBe('E');
    expect(rehydrated[0].shape).toBe('square');
    expect(rehydrated[0].fill).toBe('#2563EB');
  });

  it('infers player template positions and supports legacy category fallback', () => {
    expect(inferPlayerTemplatePosition({ roleKey: 'LT', label: 'LT' })).toBe('OL');
    expect(inferPlayerTemplatePosition({ roleKey: 'QB', label: 'QB' })).toBe('QB');
    expect(inferPlayerTemplatePosition({ roleKey: 'RB', label: 'B' })).toBe('RB');
    expect(inferPlayerTemplatePosition({ roleKey: 'H', label: 'Wing' })).toBe('Wing');
    expect(inferPlayerTemplatePosition({ roleKey: 'F', label: 'Sing' })).toBe('Slot');
    expect(inferPlayerTemplatePosition({ roleKey: 'RB', label: 'FB' })).toBe('FB');
    expect(inferPlayerTemplatePosition({ roleKey: 'Z', label: 'Z' })).toBe('WR');

    const legacyRoute: RouteTemplate = {
      schemaVersion: 1,
      kind: 'route',
      id: 'legacy-1',
      name: 'Legacy Swing',
      category: 'RB / Backfield',
      autoMirrorBySide: true,
      route: { points: [{ dx: 0, dy: 0 }, { dx: 4, dy: 1 }], lineType: 'curved', ending: 'arrow' },
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    expect(getRouteTemplatePositions(legacyRoute)).toEqual(['RB', 'FB']);
  });

  it('persists explicit positions on route templates and keeps selected QB/RB/F/H lines in blocking schemes', () => {
    const play = createNewPlay();
    const ballX = getBallX(play.canvas.ballPlacement);
    const qb = play.canvas.offense.find((p) => p.roleKey === 'QB')!;
    const rb = play.canvas.offense.find((p) => p.roleKey === 'RB')!;
    const sing = play.canvas.offense.find((p) => p.roleKey === 'F')!;
    const wing = play.canvas.offense.find((p) => p.roleKey === 'H')!;
    const c = play.canvas.offense.find((p) => p.roleKey === 'C')!;
    const wr = play.canvas.offense.find((p) => p.roleKey === 'Z')!;

    const qbRoute = {
      id: 'qb-drop',
      playerId: qb.id,
      lineType: 'straight' as const,
      ending: 'dot' as const,
      color: '#0F172A',
      strokeWidth: 3,
      points: [{ x: qb.x, y: qb.y }, { x: qb.x, y: qb.y - 3 }],
    };
    const tpl = extractRouteTemplateFromCanvas(qbRoute, qb, ballX, {
      name: '3-Step Drop',
      category: 'RB / Backfield',
      positions: ['QB', 'RB'],
      autoMirrorBySide: false,
    });
    expect(tpl.positions).toEqual(['QB', 'RB']);

    play.canvas.routes = [
      qbRoute,
      { id: 'c-blk', playerId: c.id, lineType: 'block', ending: 't-cap', color: '#0F172A', strokeWidth: 3, points: [{ x: c.x, y: c.y }, { x: c.x, y: c.y + 2 }] },
      { id: 'rb-blk', playerId: rb.id, lineType: 'block', ending: 't-cap', color: '#0F172A', strokeWidth: 3, points: [{ x: rb.x, y: rb.y }, { x: rb.x + 2, y: rb.y + 2 }] },
      { id: 'f-blk', playerId: sing.id, lineType: 'block', ending: 't-cap', color: '#0F172A', strokeWidth: 3, points: [{ x: sing.x, y: sing.y }, { x: sing.x + 1, y: sing.y + 3 }] },
      { id: 'h-blk', playerId: wing.id, lineType: 'block', ending: 't-cap', color: '#0F172A', strokeWidth: 3, points: [{ x: wing.x, y: wing.y }, { x: wing.x - 1, y: wing.y + 3 }] },
      { id: 'z-rt', playerId: wr.id, lineType: 'straight', ending: 'arrow', color: '#DC2626', strokeWidth: 3, points: [{ x: wr.x, y: wr.y }, { x: wr.x, y: wr.y + 12 }] },
    ];

    const scheme = extractBlockingSchemeFromCanvas(play.canvas, {
      name: 'Full 6-Man Dropback',
      schemeType: 'Pass Protection',
      includedRoleKeys: ['QB', 'RB', 'F', 'H'],
    });
    const roleKeys = scheme.rules.map((r) => r.roleKey).sort();
    expect(roleKeys).toEqual(['C', 'F', 'H', 'QB', 'RB']);
    expect(scheme.rules.find((r) => r.roleKey === 'QB')?.label).toBe('QB');

    const fresh = createNewPlay();
    const stamped = applyBlockingSchemeToCanvas(fresh.canvas, scheme);
    expect(stamped.routes).toHaveLength(5);
  });
});
