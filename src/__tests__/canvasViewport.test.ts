import { describe, expect, it } from 'vitest';
import {
  MAX_CANVAS_ZOOM,
  MIN_CANVAS_ZOOM,
  clampViewportPan,
  computeFitTransform,
  computePinchTransform,
  computeZoomAroundPoint,
  resolvePlayerTapTransition,
  type DraftRouteState,
} from '../utils/canvasViewport';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../utils/fieldGeometry';

describe('canvasViewport', () => {
  describe('computeFitTransform', () => {
    it('fits and centers on desktop while capping scale at 1.15', () => {
      const res = computeFitTransform(1920, 1080, STAGE_WIDTH, STAGE_HEIGHT, 20);
      expect(res.fitScale).toBe(1.15);
      expect(res.x).toBeCloseTo((1920 - STAGE_WIDTH * 1.15) / 2, 5);
      expect(res.y).toBeCloseTo((1080 - STAGE_HEIGHT * 1.15) / 2, 5);
    });

    it('fits and centers on tablet dimensions', () => {
      const res = computeFitTransform(1024, 600, STAGE_WIDTH, STAGE_HEIGHT, 20);
      const expected = Math.min((1024 - 40) / STAGE_WIDTH, (600 - 40) / STAGE_HEIGHT);
      expect(res.fitScale).toBeCloseTo(expected, 5);
      expect(res.x).toBeCloseTo((1024 - STAGE_WIDTH * res.fitScale) / 2, 5);
      expect(res.y).toBeCloseTo((600 - STAGE_HEIGHT * res.fitScale) / 2, 5);
    });

    it('fits on narrow portrait phone dimensions without hitting artificial floor', () => {
      const res = computeFitTransform(360, 620, STAGE_WIDTH, STAGE_HEIGHT, 8);
      expect(res.fitScale).toBeCloseTo((360 - 16) / STAGE_WIDTH, 5);
      expect(res.x).toBeCloseTo(8, 5);
      expect(res.y).toBeGreaterThan(0);
    });

    it('guards against zero viewport sizes cleanly', () => {
      const res = computeFitTransform(0, 0, STAGE_WIDTH, STAGE_HEIGHT, 8);
      expect(res.fitScale).toBe(0.18);
      expect(Number.isFinite(res.x)).toBe(true);
      expect(Number.isFinite(res.y)).toBe(true);
    });
  });

  describe('clampViewportPan', () => {
    it('centers stage when smaller than viewport', () => {
      const res = clampViewportPan(999, -999, 0.5, 1000, 700, STAGE_WIDTH, STAGE_HEIGHT);
      expect(res.x).toBeCloseTo((1000 - STAGE_WIDTH * 0.5) / 2, 5);
      expect(res.y).toBeCloseTo((700 - STAGE_HEIGHT * 0.5) / 2, 5);
    });

    it('clamps all four edges when stage is larger than viewport', () => {
      const scale = 1; // 1300 x 720 in 500 x 400 viewport
      const topLeft = clampViewportPan(500, 500, scale, 500, 400, STAGE_WIDTH, STAGE_HEIGHT, 16);
      expect(topLeft).toEqual({ x: 16, y: 16 });

      const bottomRight = clampViewportPan(-2000, -2000, scale, 500, 400, STAGE_WIDTH, STAGE_HEIGHT, 16);
      expect(bottomRight).toEqual({ x: 500 - 1300 - 16, y: 400 - 720 - 16 });
    });
  });

  describe('computePinchTransform', () => {
    it('keeps the focal world point anchored under the pinch midpoint while zooming', () => {
      const fit = computeFitTransform(400, 600, STAGE_WIDTH, STAGE_HEIGHT, 8);
      const prevCenter = { x: 220, y: 310 };
      const worldX = (prevCenter.x - fit.x) / fit.fitScale;
      const worldY = (prevCenter.y - fit.y) / fit.fitScale;

      const res = computePinchTransform({
        prevScale: fit.fitScale,
        prevX: fit.x,
        prevY: fit.y,
        prevCenter,
        nextCenter: prevCenter,
        prevDist: 100,
        nextDist: 250,
        fitScale: fit.fitScale,
        viewportW: 400,
        viewportH: 600,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });

      expect(res.zoom).toBeCloseTo(2.5, 5);
      const nextScale = fit.fitScale * res.zoom;
      const screenX = res.x + worldX * nextScale;
      const screenY = res.y + worldY * nextScale;
      expect(screenX).toBeCloseTo(prevCenter.x, 2);
      // Stage height at 2.5x on a 384px wide phone fits inside 600px tall viewport so Y centers
      expect(Number.isFinite(screenY)).toBe(true);
    });

    it('clamps zoom to MIN_CANVAS_ZOOM and MAX_CANVAS_ZOOM', () => {
      const fit = computeFitTransform(400, 600, STAGE_WIDTH, STAGE_HEIGHT, 8);
      const zoomedOut = computePinchTransform({
        prevScale: fit.fitScale * 1.2,
        prevX: fit.x,
        prevY: fit.y,
        prevCenter: { x: 200, y: 300 },
        nextCenter: { x: 200, y: 300 },
        prevDist: 200,
        nextDist: 10,
        fitScale: fit.fitScale,
        viewportW: 400,
        viewportH: 600,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      expect(zoomedOut.zoom).toBe(MIN_CANVAS_ZOOM);

      const zoomedIn = computePinchTransform({
        prevScale: fit.fitScale * 2,
        prevX: fit.x,
        prevY: fit.y,
        prevCenter: { x: 200, y: 300 },
        nextCenter: { x: 200, y: 300 },
        prevDist: 50,
        nextDist: 500,
        fitScale: fit.fitScale,
        viewportW: 400,
        viewportH: 600,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      expect(zoomedIn.zoom).toBe(MAX_CANVAS_ZOOM);
    });

    it('supports simultaneous two-finger panning', () => {
      const fit = computeFitTransform(400, 300, STAGE_WIDTH, STAGE_HEIGHT, 8);
      const startScale = fit.fitScale * 2.5;
      const res = computePinchTransform({
        prevScale: startScale,
        prevX: -200,
        prevY: -100,
        prevCenter: { x: 200, y: 150 },
        nextCenter: { x: 240, y: 170 },
        prevDist: 120,
        nextDist: 120,
        fitScale: fit.fitScale,
        viewportW: 400,
        viewportH: 300,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      expect(res.zoom).toBeCloseTo(2.5, 5);
      expect(res.x).toBeCloseTo(-160, 5);
      expect(res.y).toBeCloseTo(-80, 5);
    });
  });

  describe('computeZoomAroundPoint', () => {
    it('zooms in, out, and resets cleanly to centered fit at zoom 1', () => {
      const fit = computeFitTransform(800, 500, STAGE_WIDTH, STAGE_HEIGHT, 20);
      const zoomedIn = computeZoomAroundPoint({
        currentZoom: 1,
        targetZoom: 2,
        focalPoint: { x: 400, y: 250 },
        prevX: fit.x,
        prevY: fit.y,
        fitScale: fit.fitScale,
        viewportW: 800,
        viewportH: 500,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      expect(zoomedIn.zoom).toBe(2);

      const reset = computeZoomAroundPoint({
        currentZoom: zoomedIn.zoom,
        targetZoom: 1,
        focalPoint: { x: 400, y: 250 },
        prevX: zoomedIn.x,
        prevY: zoomedIn.y,
        fitScale: fit.fitScale,
        viewportW: 800,
        viewportH: 500,
        stageW: STAGE_WIDTH,
        stageH: STAGE_HEIGHT,
      });
      expect(reset.zoom).toBe(1);
      expect(reset.x).toBeCloseTo(fit.x, 5);
      expect(reset.y).toBeCloseTo(fit.y, 5);
    });
  });

  describe('resolvePlayerTapTransition', () => {
    const pA = { id: 'player-a', x: 10, y: -1 };
    const pB = { id: 'player-b', x: 20, y: -1 };

    it('starts a new draft when no draft is active', () => {
      const res = resolvePlayerTapTransition(null, pA);
      expect(res).toEqual({
        action: 'start',
        nextDraft: {
          playerId: 'player-a',
          points: [{ x: 10, y: -1 }],
          segmentStyles: [],
        },
      });
    });

    it('cancels selection when tapping the same player with only 1 point', () => {
      const draft: DraftRouteState = {
        playerId: 'player-a',
        points: [{ x: 10, y: -1 }],
        segmentStyles: [],
      };
      expect(resolvePlayerTapTransition(draft, pA)).toEqual({
        action: 'cancel',
        nextDraft: null,
      });
    });

    it('no-ops when tapping the same player after drawing waypoints', () => {
      const draft: DraftRouteState = {
        playerId: 'player-a',
        points: [
          { x: 10, y: -1 },
          { x: 10, y: 8 },
        ],
        segmentStyles: ['solid'],
      };
      const res = resolvePlayerTapTransition(draft, pA);
      expect(res.action).toBe('noop');
      expect(res.nextDraft).toBe(draft);
    });

    it('switches player without committing when current draft has only 1 point', () => {
      const draft: DraftRouteState = {
        playerId: 'player-a',
        points: [{ x: 10, y: -1 }],
        segmentStyles: [],
      };
      expect(resolvePlayerTapTransition(draft, pB)).toEqual({
        action: 'switch',
        nextDraft: {
          playerId: 'player-b',
          points: [{ x: 20, y: -1 }],
          segmentStyles: [],
        },
      });
    });

    it('auto-finishes current route and starts new player draft when tapping a different player with >=2 points', () => {
      const draft: DraftRouteState = {
        playerId: 'player-a',
        points: [
          { x: 10, y: -1 },
          { x: 10, y: 10 },
          { x: 15, y: 12 },
        ],
        segmentStyles: ['solid', 'curved'],
      };
      const res = resolvePlayerTapTransition(draft, pB);
      expect(res).toEqual({
        action: 'finish-and-start',
        commitDraft: draft,
        nextDraft: {
          playerId: 'player-b',
          points: [{ x: 20, y: -1 }],
          segmentStyles: [],
        },
      });
    });
  });
});
