import { BookmarkPlus, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useHistory } from '../../hooks/useHistory';
import type {
  BallPlacement,
  CanvasTool,
  DefenseFront,
  DefenseShellPreset,
  FieldView,
  FormationTemplate,
  LineEnding,
  PlayCanvasState,
  PlayDocument,
  PlayMetadata,
  RouteSegmentStyle,
} from '../../types/playbook';
import {
  BUILT_IN_FORMATION_PRESETS,
  ROUTE_COLOR_SWATCHES,
  createDefensePreset,
  instantiateFormationPlayers,
} from '../../utils/defaults';
import {
  collectAttachedRouteIds,
  getBallX,
  mirrorPlayDocument,
  roundYard,
  shiftCanvasForBallPlacement,
} from '../../utils/fieldGeometry';
import { CanvasToolbar } from './CanvasToolbar';
import { MetadataDrawer } from './MetadataDrawer';
import { PlayCanvas, type SelectedElement } from './PlayCanvas';
import { ToolPalette } from './ToolPalette';

interface PlayEditorViewProps {
  play: PlayDocument;
  formations: FormationTemplate[];
  onSavePlay: (play: PlayDocument) => Promise<PlayDocument>;
  onSaveFormation: (formation: FormationTemplate) => Promise<void>;
  onDeleteFormation: (formationId: string) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
}

export function PlayEditorView({
  play,
  formations,
  onSavePlay,
  onSaveFormation,
  onDeleteFormation,
  onDirtyChange,
}: PlayEditorViewProps) {
  const history = useHistory<PlayDocument>(play);
  const currentPlay = history.present;

  const [savedStamp, setSavedStamp] = useState<string>(() => JSON.stringify(play));
  const [isSaving, setIsSaving] = useState(false);

  const [activeTool, setActiveTool] = useState<CanvasTool>('select');
  const [activeSegmentStyle, setActiveSegmentStyle] =
    useState<RouteSegmentStyle>('solid');
  const [activeColor, setActiveColor] = useState<string>(
    ROUTE_COLOR_SWATCHES[0].color,
  );
  const [activeEnding, setActiveEnding] = useState<LineEnding>('arrow');
  const [activeZoneShape, setActiveZoneShape] = useState<'oval' | 'rect'>('oval');
  const [selectedElement, setSelectedElement] = useState<SelectedElement>(null);

  const [saveFormationOpen, setSaveFormationOpen] = useState(false);
  const [formationNameInput, setFormationNameInput] = useState('');

  const isDirty = JSON.stringify(currentPlay) !== savedStamp;

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const updateCanvas = useCallback(
    (
      updater: (prev: PlayCanvasState) => PlayCanvasState,
      recordHistory = true,
    ) => {
      history.set(
        (prevDoc) => ({
          ...prevDoc,
          canvas: updater(prevDoc.canvas),
        }),
        recordHistory,
      );
    },
    [history],
  );

  const commitCanvasTransition = useCallback(
    (beforeCanvas: PlayCanvasState, afterCanvas: PlayCanvasState) => {
      const beforeDoc: PlayDocument = { ...currentPlay, canvas: beforeCanvas };
      const afterDoc: PlayDocument = { ...currentPlay, canvas: afterCanvas };
      history.commit(beforeDoc, afterDoc);
    },
    [currentPlay, history],
  );

  const updateMetadata = useCallback(
    (nextMetadata: PlayMetadata) => {
      history.set(
        (prevDoc) => ({
          ...prevDoc,
          metadata: nextMetadata,
        }),
        false,
      );
    },
    [history],
  );

  const handleSavePlay = useCallback(async () => {
    setIsSaving(true);
    try {
      const saved = await onSavePlay(currentPlay);
      history.set(saved, false);
      setSavedStamp(JSON.stringify(saved));
    } finally {
      setIsSaving(false);
    }
  }, [currentPlay, history, onSavePlay]);

  const handleDeleteSelected = useCallback(() => {
    if (!selectedElement) return;
    updateCanvas((prev) => {
      if (selectedElement.kind === 'route') {
        const deletedId = selectedElement.id;
        return {
          ...prev,
          routes: prev.routes
            .filter((r) => r.id !== deletedId)
            .map((r) => {
              const parentId = r.parentAnchor?.routeId ?? r.parentRouteId;
              if (parentId !== deletedId) return r;
              const { parentRouteId: _p, parentAnchor: _a, ...rest } = r;
              return rest;
            }),
        };
      }
      if (selectedElement.kind === 'zone') {
        return {
          ...prev,
          zones: prev.zones.filter((z) => z.id !== selectedElement.id),
        };
      }
      return {
        ...prev,
        annotations: prev.annotations.filter((a) => a.id !== selectedElement.id),
      };
    }, true);
    setSelectedElement(null);
  }, [selectedElement, updateCanvas]);

  const handleSelectTool = useCallback((tool: CanvasTool) => {
    setActiveTool(tool);
    if (tool === 'straight') {
      setActiveSegmentStyle('solid');
      setActiveEnding((curr) => (curr === 't-cap' ? 'arrow' : curr));
    } else if (tool === 'curved') {
      setActiveSegmentStyle('curved');
      setActiveEnding((curr) => (curr === 't-cap' ? 'arrow' : curr));
    } else if (tool === 'waggle') {
      setActiveSegmentStyle((curr) => (curr === 'dashed' ? 'dashed' : 'waggle'));
      setActiveEnding((curr) => (curr === 't-cap' ? 'arrow' : curr));
    } else if (tool === 'block') {
      setActiveSegmentStyle('solid');
      setActiveEnding('t-cap');
    }
  }, []);

  const handleChangeSegmentStyle = useCallback(
    (style: RouteSegmentStyle) => {
      setActiveSegmentStyle(style);
      const isRouteMode =
        activeTool === 'straight' ||
        activeTool === 'curved' ||
        activeTool === 'waggle' ||
        activeTool === 'block';

      if (isRouteMode) {
        if (style === 'solid') setActiveTool('straight');
        else if (style === 'curved') setActiveTool('curved');
        else setActiveTool('waggle');
        return;
      }

      if (activeTool === 'select' && selectedElement?.kind === 'route') {
        updateCanvas(
          (prev) => ({
            ...prev,
            routes: prev.routes.map((r) => {
              if (r.id !== selectedElement.id) return r;
              const segCount = Math.max(0, r.points.length - 1);
              return {
                ...r,
                lineType:
                  style === 'curved'
                    ? 'curved'
                    : style === 'waggle' || style === 'dashed'
                      ? 'waggle'
                      : 'straight',
                waggleStyle:
                  style === 'dashed'
                    ? 'dashed'
                    : style === 'waggle'
                      ? 'zigzag'
                      : undefined,
                segmentStyles: Array.from({ length: segCount }, () => style),
              };
            }),
          }),
          true,
        );
      }
    },
    [activeTool, selectedElement, updateCanvas],
  );

  // Studio keyboard shortcuts (Ctrl+Z, Ctrl+Y, tool hotkeys, 1-4 segment styles, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSavePlay();
        return;
      }

      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          history.redo();
        } else {
          history.undo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        history.redo();
        return;
      }

      if (e.key === 'Delete' || (e.key === 'Backspace' && activeTool === 'select')) {
        if (selectedElement && activeTool === 'select') {
          e.preventDefault();
          handleDeleteSelected();
        }
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'v') handleSelectTool('select');
      else if (key === 'r') handleSelectTool('straight');
      else if (key === 'c') handleSelectTool('curved');
      else if (key === 'm') handleSelectTool('waggle');
      else if (key === 'b') handleSelectTool('block');
      else if (key === 't') handleSelectTool('text');
      else if (key === 'z') handleSelectTool('zone');
      else if (key === '1') handleChangeSegmentStyle('solid');
      else if (key === '2') handleChangeSegmentStyle('curved');
      else if (key === '3') handleChangeSegmentStyle('waggle');
      else if (key === '4') handleChangeSegmentStyle('dashed');
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTool,
    handleChangeSegmentStyle,
    handleDeleteSelected,
    handleSavePlay,
    handleSelectTool,
    history,
    selectedElement,
  ]);

  const applyFormationSlots = (
    formationName: string,
    slots: FormationTemplate['players'],
  ) => {
    history.set((prevDoc) => {
      const prevOffense = prevDoc.canvas.offense;
      const nextOffense = instantiateFormationPlayers(
        slots,
        prevDoc.canvas.ballPlacement,
        prevOffense,
      );

      // Translate attached routes + branches cleanly when snapping formations
      const deltaByRouteId = new Map<string, { dx: number; dy: number }>();
      for (const nextP of nextOffense) {
        const oldP = prevOffense.find((p) => p.id === nextP.id);
        if (!oldP) continue;
        const dx = roundYard(nextP.x - oldP.x);
        const dy = roundYard(nextP.y - oldP.y);
        if (dx === 0 && dy === 0) continue;
        const attached = collectAttachedRouteIds(prevDoc.canvas.routes, nextP.id);
        for (const rId of attached) {
          deltaByRouteId.set(rId, { dx, dy });
        }
      }

      const nextRoutes = prevDoc.canvas.routes.map((route) => {
        const delta = deltaByRouteId.get(route.id);
        if (!delta) return route;
        return {
          ...route,
          points: route.points.map((pt) => ({
            x: roundYard(pt.x + delta.dx),
            y: roundYard(pt.y + delta.dy),
          })),
        };
      });

      return {
        ...prevDoc,
        metadata: {
          ...prevDoc.metadata,
          formationName,
        },
        canvas: {
          ...prevDoc.canvas,
          offense: nextOffense,
          routes: nextRoutes,
        },
      };
    }, true);
  };

  const handleSaveCurrentFormation = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = formationNameInput.trim();
    if (!name) return;
    const ballX = getBallX(currentPlay.canvas.ballPlacement);
    const template: FormationTemplate = {
      schemaVersion: 1,
      id: crypto.randomUUID(),
      name,
      personnel: currentPlay.metadata.personnel,
      routeStructure: currentPlay.metadata.routeStructure,
      players: currentPlay.canvas.offense.map((p) => ({
        roleKey: p.roleKey,
        label: p.label,
        dxFromBall: roundYard(p.x - ballX),
        y: p.y,
        shape: p.shape,
        fill: p.fill,
        stroke: p.stroke,
        textColor: p.textColor,
      })),
      createdAt: new Date().toISOString(),
    };
    await onSaveFormation(template);
    updateMetadata({ ...currentPlay.metadata, formationName: name });
    setFormationNameInput('');
    setSaveFormationOpen(false);
  };

  const handleChangeColor = (color: string) => {
    setActiveColor(color);
    if (selectedElement?.kind === 'route') {
      updateCanvas(
        (prev) => ({
          ...prev,
          routes: prev.routes.map((r) =>
            r.id === selectedElement.id ? { ...r, color } : r,
          ),
        }),
        true,
      );
    } else if (selectedElement?.kind === 'zone') {
      updateCanvas(
        (prev) => ({
          ...prev,
          zones: prev.zones.map((z) =>
            z.id === selectedElement.id ? { ...z, fill: color, stroke: color } : z,
          ),
        }),
        true,
      );
    } else if (selectedElement?.kind === 'annotation') {
      updateCanvas(
        (prev) => ({
          ...prev,
          annotations: prev.annotations.map((a) =>
            a.id === selectedElement.id ? { ...a, color } : a,
          ),
        }),
        true,
      );
    }
  };

  const handleChangeEnding = (ending: LineEnding) => {
    setActiveEnding(ending);
    if (selectedElement?.kind === 'route') {
      updateCanvas(
        (prev) => ({
          ...prev,
          routes: prev.routes.map((r) =>
            r.id === selectedElement.id ? { ...r, ending } : r,
          ),
        }),
        true,
      );
    }
  };

  const c = currentPlay.canvas;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#0B172A]">
      <CanvasToolbar
        fieldView={c.fieldView}
        ballPlacement={c.ballPlacement}
        gridSnap={c.gridSnap}
        snapStepYards={c.snapStepYards}
        showDefense={c.showDefense}
        includeDefenseInExport={c.includeDefenseInExport}
        defenseFront={c.defenseFront}
        defensePreset={c.defensePreset}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        isDirty={isDirty}
        isSaving={isSaving}
        savedFormations={formations}
        onChangeFieldView={(fieldView: FieldView) =>
          updateCanvas((prev) => ({ ...prev, fieldView }), true)
        }
        onChangeBallPlacement={(ballPlacement: BallPlacement) =>
          updateCanvas((prev) => shiftCanvasForBallPlacement(prev, ballPlacement), true)
        }
        onToggleGridSnap={() =>
          updateCanvas((prev) => ({ ...prev, gridSnap: !prev.gridSnap }), false)
        }
        onChangeSnapStep={(snapStepYards: 0.5 | 1) =>
          updateCanvas((prev) => ({ ...prev, snapStepYards }), false)
        }
        onUndo={history.undo}
        onRedo={history.redo}
        onApplyPresetFormation={(presetId) => {
          const preset = BUILT_IN_FORMATION_PRESETS.find((p) => p.id === presetId);
          if (preset) applyFormationSlots(preset.name, preset.slots);
        }}
        onApplySavedFormation={(f) => applyFormationSlots(f.name, f.players)}
        onDeleteSavedFormation={(id) => void onDeleteFormation(id)}
        onOpenSaveFormation={() => {
          setFormationNameInput(currentPlay.metadata.formationName || '');
          setSaveFormationOpen(true);
        }}
        onToggleDefense={() =>
          updateCanvas(
            (prev) => ({ ...prev, showDefense: !prev.showDefense }),
            true,
          )
        }
        onToggleIncludeDefenseExport={() =>
          updateCanvas(
            (prev) => ({
              ...prev,
              includeDefenseInExport: !prev.includeDefenseInExport,
            }),
            false,
          )
        }
        onChangeDefenseFront={(defenseFront: DefenseFront) =>
          updateCanvas(
            (prev) => ({
              ...prev,
              defenseFront,
              defense: createDefensePreset(
                defenseFront,
                prev.defensePreset,
                prev.ballPlacement,
              ),
            }),
            true,
          )
        }
        onChangeDefensePreset={(defensePreset: DefenseShellPreset) =>
          updateCanvas(
            (prev) => ({
              ...prev,
              defensePreset,
              defense: createDefensePreset(
                prev.defenseFront,
                defensePreset,
                prev.ballPlacement,
              ),
            }),
            true,
          )
        }
        onMirrorPlay={() => {
          history.set((prev) => mirrorPlayDocument(prev, { asCopy: false }), true);
        }}
        onSavePlay={() => void handleSavePlay()}
      />

      <div className="flex flex-1 overflow-hidden">
        <ToolPalette
          activeTool={activeTool}
          activeSegmentStyle={activeSegmentStyle}
          activeColor={activeColor}
          activeEnding={activeEnding}
          activeZoneShape={activeZoneShape}
          hasSelection={selectedElement !== null}
          onSelectTool={handleSelectTool}
          onChangeSegmentStyle={handleChangeSegmentStyle}
          onChangeColor={handleChangeColor}
          onChangeEnding={handleChangeEnding}
          onChangeZoneShape={setActiveZoneShape}
          onDeleteSelected={handleDeleteSelected}
        />

        <PlayCanvas
          canvas={c}
          activeTool={activeTool}
          activeSegmentStyle={activeSegmentStyle}
          activeColor={activeColor}
          activeEnding={activeEnding}
          activeZoneShape={activeZoneShape}
          selectedElement={selectedElement}
          onSelectElement={setSelectedElement}
          onChangeCanvas={updateCanvas}
          onCommitCanvasTransition={commitCanvasTransition}
          onSelectTool={handleSelectTool}
          onChangeSegmentStyle={handleChangeSegmentStyle}
        />

        <MetadataDrawer metadata={currentPlay.metadata} onChange={updateMetadata} />
      </div>

      {/* Save Formation Template Modal */}
      {saveFormationOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-formation-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="h-5 w-5 text-amber-400" />
                <h2 id="save-formation-title" className="text-base font-bold text-white">
                  Save Alignment as Formation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSaveFormationOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-300">
              Saves all 12 offensive player offsets relative to the ball into{' '}
              <code className="font-mono text-slate-200">/formations/</code> so you can
              snap into this look on any hash.
            </p>
            <form onSubmit={handleSaveCurrentFormation} className="space-y-4">
              <div>
                <label
                  htmlFor="input-formation-name"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Formation Name
                </label>
                <input
                  id="input-formation-name"
                  type="text"
                  required
                  autoFocus
                  value={formationNameInput}
                  onChange={(e) => setFormationNameInput(e.target.value)}
                  placeholder="e.g., Trips Right Tight"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-red-500"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSaveFormationOpen(false)}
                  className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  id="btn-confirm-save-formation"
                  type="submit"
                  className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
                >
                  Save Formation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
