import Konva from 'konva';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNewPlay } from '../utils/defaults';
import {
  needsDefenseThumbnailRefresh,
  populateDiagramLayer,
  shouldIncludeDefenseInDiagram,
} from '../utils/exportCanvasPng';

describe('defense overlay in diagram PNG export', () => {
  beforeEach(() => {
    const baseCtx: Record<string, unknown> = {
      imageSmoothingEnabled: true,
      measureText: () => ({ width: 0 }),
      getImageData: () => ({ data: new Uint8ClampedArray([255, 255, 255, 255]) }),
    };
    const mockCtx = new Proxy(baseCtx, {
      get(target, prop: string) {
        if (prop in target) return target[prop];
        return () => undefined;
      },
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockCtx as unknown as CanvasRenderingContext2D,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults includeDefenseInExport to true for new plays', () => {
    const play = createNewPlay();
    expect(play.canvas.showDefense).toBe(false);
    expect(play.canvas.includeDefenseInExport).toBe(true);
  });

  it('includes defense in diagram whenever showDefense is true even for legacy plays with includeDefenseInExport false', () => {
    const play = createNewPlay();
    expect(play.canvas.defense.length).toBeGreaterThan(0);

    play.canvas.showDefense = false;
    play.canvas.includeDefenseInExport = true;
    expect(shouldIncludeDefenseInDiagram(play)).toBe(false);
    expect(needsDefenseThumbnailRefresh(play)).toBe(false);

    play.canvas.showDefense = true;
    play.canvas.includeDefenseInExport = false;
    expect(shouldIncludeDefenseInDiagram(play)).toBe(true);
    expect(needsDefenseThumbnailRefresh(play)).toBe(true);

    play.canvas.includeDefenseInExport = true;
    expect(shouldIncludeDefenseInDiagram(play)).toBe(true);
    expect(needsDefenseThumbnailRefresh(play)).toBe(false);

    play.canvas.defense = [];
    expect(shouldIncludeDefenseInDiagram(play)).toBe(false);
    expect(needsDefenseThumbnailRefresh(play)).toBe(false);
  });

  it('populates defensive player nodes on the Konva diagram layer when showDefense is on', () => {
    const withoutDef = createNewPlay();
    withoutDef.canvas.showDefense = false;
    withoutDef.canvas.includeDefenseInExport = true;
    const layerWithout = new Konva.Layer();
    populateDiagramLayer(layerWithout, withoutDef);
    const groupsWithout = layerWithout.find('Group').length;

    const legacyWithDef = createNewPlay();
    legacyWithDef.canvas.showDefense = true;
    legacyWithDef.canvas.includeDefenseInExport = false;
    const layerWith = new Konva.Layer();
    populateDiagramLayer(layerWith, legacyWithDef);
    const groupsWith = layerWith.find('Group').length;

    expect(groupsWithout).toBe(withoutDef.canvas.offense.length);
    expect(groupsWith).toBe(
      legacyWithDef.canvas.offense.length + legacyWithDef.canvas.defense.length,
    );
  });
});
