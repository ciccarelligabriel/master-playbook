import { ArrowLeft, BookmarkPlus, Save, ShieldAlert, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHistory } from '../../hooks/useHistory';
import {
  TEMPLATE_POSITIONS,
  type BallPlacement,
  type CanvasTool,
  type DefenseTemplate,
  type Direction,
  type FieldView,
  type FilterOptionsConfig,
  type FormationTemplate,
  type LineEnding,
  type Personnel,
  type PlayCanvasState,
  type PlayDocument,
  type PlayMetadata,
  type PlayTemplate,
  type RouteSegmentStyle,
  type RouteStructure,
  type RouteTemplate,
  type TemplatePosition,
} from '../../types/playbook';
import {
  ROUTE_COLOR_SWATCHES,
  extractDefenseTemplateFromCanvas,
  instantiateDefenseTemplate,
} from '../../utils/defaults';
import {
  getBallX,
  mirrorPlayDocument,
  shiftCanvasForBallPlacement,
} from '../../utils/fieldGeometry';
import {
  applyFormationTemplateToPlay,
  extractFormationTemplateFromPlay,
} from '../../utils/formations';
import { splitFormationComponents } from '../../utils/playbookBuilder';
import {
  BLOCKING_SCHEME_TYPES,
  OL_ROLE_KEYS,
  ROUTE_TEMPLATE_CATEGORIES,
  applyBlockingSchemeToCanvas,
  extractBlockingSchemeFromCanvas,
  extractRouteTemplateFromCanvas,
  inferPlayerTemplatePosition,
  isPrimaryExtraBlockingPlayer,
} from '../../utils/templates';
import { CanvasToolbar } from './CanvasToolbar';
import { MetadataDrawer } from './MetadataDrawer';
import { PlayCanvas, type SelectedElement } from './PlayCanvas';
import { ToolPalette } from './ToolPalette';

interface PlayEditorViewProps {
  play: PlayDocument;
  formations: FormationTemplate[];
  defenses: DefenseTemplate[];
  templates: PlayTemplate[];
  filterOptions: FilterOptionsConfig;
  isCoachView?: boolean;
  isEditingMasterPlay?: boolean;
  hasLocalWorkspaceFolder?: boolean;
  masterFormationIds?: Set<string>;
  masterDefenseIds?: Set<string>;
  masterTemplateIds?: Set<string>;
  onSavePlay: (play: PlayDocument) => Promise<PlayDocument>;
  onSaveLocalCopy?: (play: PlayDocument) => Promise<PlayDocument>;
  isFavorite?: boolean;
  onToggleFavorite?: (playId: string) => void | Promise<void>;
  onSaveFormation: (formation: FormationTemplate) => Promise<void>;
  onDeleteFormation: (formationId: string) => Promise<void>;
  onSaveDefense: (defense: DefenseTemplate) => Promise<void>;
  onDeleteDefense: (defenseId: string) => Promise<void>;
  onSaveTemplate: (template: PlayTemplate) => Promise<void>;
  onDeleteTemplate: (templateId: string) => Promise<void>;
  onSaveFilterOptions: (next: FilterOptionsConfig) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  formationBuilderMode?: boolean;
  editingFormation?: FormationTemplate | null;
  onExitFormationBuilder?: () => void;
}

export function PlayEditorView({
  play,
  formations,
  defenses,
  templates,
  filterOptions,
  isCoachView,
  isEditingMasterPlay,
  hasLocalWorkspaceFolder,
  masterFormationIds,
  masterDefenseIds,
  masterTemplateIds,
  onSavePlay,
  onSaveLocalCopy,
  isFavorite,
  onToggleFavorite,
  onSaveFormation,
  onDeleteFormation,
  onSaveDefense,
  onDeleteDefense,
  onSaveTemplate,
  onDeleteTemplate,
  onSaveFilterOptions,
  onDirtyChange,
  formationBuilderMode = false,
  editingFormation = null,
  onExitFormationBuilder,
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
  const [mobileMetaOpen, setMobileMetaOpen] = useState(false);

  const [saveFormationOpen, setSaveFormationOpen] = useState(false);
  const [formationNameInput, setFormationNameInput] = useState('');
  const [formationTagsInput, setFormationTagsInput] = useState('');
  const [formationPersonnelInput, setFormationPersonnelInput] = useState<Personnel>('10P');
  const [formationStructureInput, setFormationStructureInput] =
    useState<RouteStructure>('3x2');
  const [formationStrengthInput, setFormationStrengthInput] = useState('');
  const [formationDirectionInput, setFormationDirectionInput] =
    useState<Direction>('Base (Field)');
  const [formationOverwriteMode, setFormationOverwriteMode] = useState(false);

  const [saveDefenseOpen, setSaveDefenseOpen] = useState(false);
  const [defenseNameInput, setDefenseNameInput] = useState('');
  const [defenseFrontInput, setDefenseFrontInput] = useState('');
  const [defenseShellInput, setDefenseShellInput] = useState('');
  const [defenseOverwriteMode, setDefenseOverwriteMode] = useState(false);

  const [saveBlockingOpen, setSaveBlockingOpen] = useState(false);
  const [blockingNameInput, setBlockingNameInput] = useState('');
  const [blockingTypeInput, setBlockingTypeInput] = useState<string>(
    BLOCKING_SCHEME_TYPES[0],
  );
  const [blockingSelectedRoles, setBlockingSelectedRoles] = useState<string[]>([]);

  const [saveRouteTarget, setSaveRouteTarget] = useState<{
    routeId: string;
    playerId?: string;
  } | null>(null);
  const [routeTplNameInput, setRouteTplNameInput] = useState('');
  const [routeTplCategoryInput, setRouteTplCategoryInput] = useState<string>(
    ROUTE_TEMPLATE_CATEGORIES[0],
  );
  const [routeTplPositions, setRouteTplPositions] = useState<TemplatePosition[]>(['WR']);
  const [routeTplAutoMirror, setRouteTplAutoMirror] = useState(true);

  const routeTemplates = useMemo(
    () => templates.filter((t): t is RouteTemplate => t.kind === 'route'),
    [templates],
  );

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
      const saved =
        isCoachView && isEditingMasterPlay && onSaveLocalCopy
          ? await onSaveLocalCopy(currentPlay)
          : await onSavePlay(currentPlay);
      history.set(saved, false);
      setSavedStamp(JSON.stringify(saved));
    } finally {
      setIsSaving(false);
    }
  }, [currentPlay, history, isCoachView, isEditingMasterPlay, onSaveLocalCopy, onSavePlay]);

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

  // Studio keyboard shortcuts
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

  const applySavedFormation = useCallback(
    (formation: FormationTemplate) => {
      history.set((prevDoc) => applyFormationTemplateToPlay(prevDoc, formation), true);
    },
    [history],
  );

  const openSaveFormationModal = () => {
    const linked = formations.find((f) => f.id === currentPlay.metadata.formationId);
    const canOverwrite =
      Boolean(linked) && !(isCoachView && linked && masterFormationIds?.has(linked.id));
    setFormationNameInput(
      currentPlay.metadata.formationName || linked?.name || '',
    );
    const initialTags =
      (currentPlay.metadata.formationTags?.length ?? 0) > 0
        ? currentPlay.metadata.formationTags!
        : (linked?.formationTags ?? []);
    setFormationTagsInput(initialTags.join(', '));
    setFormationPersonnelInput(
      currentPlay.metadata.personnel || linked?.personnel || '10P',
    );
    setFormationStructureInput(
      currentPlay.metadata.routeStructure || linked?.routeStructure || '3x2',
    );
    setFormationStrengthInput(
      currentPlay.metadata.formationDetails?.strengthCall || linked?.strength || '',
    );
    setFormationDirectionInput(
      currentPlay.metadata.direction || linked?.direction || 'Base (Field)',
    );
    setFormationOverwriteMode(canOverwrite);
    setSaveFormationOpen(true);
  };

  const handleSaveCurrentFormation = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = formationNameInput.trim();
    if (!name) return;
    const linked = formations.find((f) => f.id === currentPlay.metadata.formationId);
    const allowOverwrite =
      formationOverwriteMode &&
      Boolean(linked) &&
      !(isCoachView && linked && masterFormationIds?.has(linked.id));
    const parsedTags = formationTagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const finalTags =
      parsedTags.length > 0 ? parsedTags : splitFormationComponents(name);
    const template = extractFormationTemplateFromPlay(currentPlay, {
      id: allowOverwrite && linked ? linked.id : undefined,
      name,
      formationTags: finalTags,
      personnel: formationPersonnelInput,
      routeStructure: formationStructureInput,
      strength: formationStrengthInput,
      direction: formationDirectionInput,
      createdAt: allowOverwrite && linked ? linked.createdAt : undefined,
    });
    await onSaveFormation(template);
    updateMetadata({
      ...currentPlay.metadata,
      formationId: template.id,
      formationName: template.name,
      formationTags: template.formationTags ?? finalTags,
      personnel: template.personnel ?? currentPlay.metadata.personnel,
      routeStructure: template.routeStructure ?? currentPlay.metadata.routeStructure,
      direction: template.direction ?? currentPlay.metadata.direction,
      formationDetails: {
        ...(currentPlay.metadata.formationDetails ?? {
          strengthCall: '',
          alignmentRules: '',
          hashAdjustments: '',
          stressPoints: '',
        }),
        strengthCall: template.strength ?? '',
      },
    });
    setFormationNameInput('');
    setSaveFormationOpen(false);
  };

  const handleSaveFormationBuilder = async () => {
    const name = currentPlay.metadata.name.trim() || editingFormation?.name || 'Untitled Formation';
    const isMasterEdit = Boolean(
      isCoachView && editingFormation && masterFormationIds?.has(editingFormation.id),
    );
    const template = extractFormationTemplateFromPlay(currentPlay, {
      id: editingFormation && !isMasterEdit ? editingFormation.id : undefined,
      name,
      formationTags: currentPlay.metadata.formationTags,
      personnel: currentPlay.metadata.personnel,
      routeStructure: currentPlay.metadata.routeStructure,
      strength: currentPlay.metadata.formationDetails?.strengthCall,
      direction: currentPlay.metadata.direction,
      alignmentRules: currentPlay.metadata.formationDetails?.alignmentRules,
      hashAdjustments: currentPlay.metadata.formationDetails?.hashAdjustments,
      stressPoints: currentPlay.metadata.formationDetails?.stressPoints,
      createdAt: editingFormation && !isMasterEdit ? editingFormation.createdAt : undefined,
    });
    await onSaveFormation(template);
    setSavedStamp(JSON.stringify(currentPlay));
    onExitFormationBuilder?.();
  };

  const handleOpenSaveDefense = () => {
    const active = defenses.find(
      (d) => d.id === currentPlay.canvas.activeDefenseTemplateId,
    );
    const canOverwrite =
      Boolean(active) && !(isCoachView && active && masterDefenseIds?.has(active.id));
    setDefenseNameInput(canOverwrite ? (active?.name ?? '') : '');
    setDefenseFrontInput(active?.frontLabel ?? '');
    setDefenseShellInput(active?.shellLabel ?? '');
    setDefenseOverwriteMode(canOverwrite);
    setSaveDefenseOpen(true);
  };

  const handleConfirmSaveDefense = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = defenseNameInput.trim();
    if (!name) return;
    const active = defenses.find(
      (d) => d.id === currentPlay.canvas.activeDefenseTemplateId,
    );
    const allowOverwrite =
      defenseOverwriteMode &&
      Boolean(active) &&
      !(isCoachView && active && masterDefenseIds?.has(active.id));
    const template = extractDefenseTemplateFromCanvas(
      currentPlay.canvas.defense,
      currentPlay.canvas.ballPlacement,
      {
        id: allowOverwrite && active ? active.id : undefined,
        name,
        frontLabel: defenseFrontInput,
        shellLabel: defenseShellInput,
        createdAt: allowOverwrite && active ? active.createdAt : undefined,
      },
    );
    await onSaveDefense(template);
    updateCanvas((prev) => ({ ...prev, activeDefenseTemplateId: template.id }), false);
    setSaveDefenseOpen(false);
  };

  const handleConfirmSaveBlockingScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = blockingNameInput.trim();
    if (!name) return;
    const tpl = extractBlockingSchemeFromCanvas(currentPlay.canvas, {
      name,
      schemeType: blockingTypeInput,
      includedRoleKeys: blockingSelectedRoles,
    });
    await onSaveTemplate(tpl);
    setBlockingNameInput('');
    setSaveBlockingOpen(false);
  };

  const openSaveRouteTemplateModal = (routeId: string, playerId?: string) => {
    setSaveRouteTarget({ routeId, playerId });
    setRouteTplNameInput('');
    setRouteTplCategoryInput(ROUTE_TEMPLATE_CATEGORIES[0]);
    const route = currentPlay.canvas.routes.find((r) => r.id === routeId);
    const targetPlayer = currentPlay.canvas.offense.find(
      (p) => p.id === (playerId ?? route?.playerId),
    );
    setRouteTplPositions(
      targetPlayer ? [inferPlayerTemplatePosition(targetPlayer)] : ['WR'],
    );
    setRouteTplAutoMirror(true);
  };

  const handleConfirmSaveRouteTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveRouteTarget) return;
    const name = routeTplNameInput.trim();
    if (!name) return;

    const route = currentPlay.canvas.routes.find((r) => r.id === saveRouteTarget.routeId);
    if (!route) {
      setSaveRouteTarget(null);
      return;
    }

    const player =
      currentPlay.canvas.offense.find(
        (p) => p.id === (saveRouteTarget.playerId ?? route.playerId),
      ) ?? {
        id: 'temp',
        roleKey: 'WR',
        label: 'WR',
        x: route.points[0]?.x ?? getBallX(currentPlay.canvas.ballPlacement),
        y: route.points[0]?.y ?? -1,
        shape: 'circle' as const,
        fill: '#FFFFFF',
        stroke: '#0F223D',
        textColor: '#0F223D',
      };

    const tpl = extractRouteTemplateFromCanvas(
      route,
      player,
      getBallX(currentPlay.canvas.ballPlacement),
      {
        name,
        category: routeTplCategoryInput,
        positions: routeTplPositions,
        autoMirrorBySide: routeTplAutoMirror,
      },
    );
    await onSaveTemplate(tpl);
    setSaveRouteTarget(null);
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
  const activeDefenseTemplate = defenses.find(
    (d) => d.id === c.activeDefenseTemplateId,
  );
  const linkedFormationTemplate = formations.find(
    (f) => f.id === currentPlay.metadata.formationId,
  );
  const canSaveSelectedRoute = selectedElement?.kind === 'route';

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#0B172A]">
      {formationBuilderMode && (
        <div
          data-testid="banner-formation-builder"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sky-500/40 bg-sky-950/60 px-3 py-2 text-xs text-sky-100"
        >
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-sky-400" />
            <span>
              <strong className="text-white">Formation Builder Mode</strong> —{' '}
              {editingFormation
                ? `Editing "${editingFormation.name}"`
                : 'Creating new reusable formation template'}
              . Position the 12 players and set tags, personnel &amp; strength on the right.
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {onExitFormationBuilder && (
              <button
                type="button"
                onClick={onExitFormationBuilder}
                className="inline-flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:text-white"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Back to Formations</span>
              </button>
            )}
            <button
              id="btn-save-formation-builder"
              type="button"
              onClick={() => void handleSaveFormationBuilder()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#991B1B]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Formation</span>
            </button>
          </div>
        </div>
      )}

      <CanvasToolbar
        fieldView={c.fieldView}
        ballPlacement={c.ballPlacement}
        gridSnap={c.gridSnap}
        snapStepYards={c.snapStepYards}
        showDefense={c.showDefense}
        activeFormationId={currentPlay.metadata.formationId}
        activeDefenseTemplateId={c.activeDefenseTemplateId}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        isDirty={isDirty}
        isSaving={isSaving}
        isCoachView={isCoachView}
        isEditingMasterPlay={isEditingMasterPlay}
        hasLocalWorkspaceFolder={hasLocalWorkspaceFolder}
        masterFormationIds={masterFormationIds}
        masterDefenseIds={masterDefenseIds}
        masterTemplateIds={masterTemplateIds}
        savedFormations={formations}
        savedDefenses={defenses}
        templates={templates}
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
        onApplySavedFormation={applySavedFormation}
        onDeleteSavedFormation={(id) => void onDeleteFormation(id)}
        onOpenSaveFormation={openSaveFormationModal}
        onApplyBlockingScheme={(scheme, flipHorizontal) => {
          updateCanvas(
            (prev) =>
              applyBlockingSchemeToCanvas(prev, scheme, {
                flipHorizontal,
                replaceExisting: true,
              }),
            true,
          );
        }}
        onDeleteTemplate={(id) => void onDeleteTemplate(id)}
        onOpenSaveBlockingScheme={() => {
          setBlockingNameInput(currentPlay.metadata.protectionCall || '');
          setBlockingTypeInput(
            currentPlay.metadata.playCategory === 'Run'
              ? 'Run Blocking'
              : 'Pass Protection',
          );
          const preselected = currentPlay.canvas.offense
            .filter(
              (p) =>
                !(OL_ROLE_KEYS as readonly string[]).includes(p.roleKey) &&
                isPrimaryExtraBlockingPlayer(p) &&
                currentPlay.canvas.routes.some((r) => r.playerId === p.id),
            )
            .map((p) => p.roleKey);
          setBlockingSelectedRoles(preselected);
          setSaveBlockingOpen(true);
        }}
        onToggleDefense={() =>
          updateCanvas(
            (prev) => {
              const nextShow = !prev.showDefense;
              return {
                ...prev,
                showDefense: nextShow,
                includeDefenseInExport: nextShow,
              };
            },
            true,
          )
        }
        onApplyDefenseTemplate={(defTpl) =>
          updateCanvas(
            (prev) => ({
              ...prev,
              showDefense: true,
              includeDefenseInExport: true,
              activeDefenseTemplateId: defTpl.id,
              defense: instantiateDefenseTemplate(defTpl, prev.ballPlacement),
            }),
            true,
          )
        }
        onDeleteDefenseTemplate={(id) => void onDeleteDefense(id)}
        onAddDefender={() =>
          updateCanvas(
            (prev) => ({
              ...prev,
              defense: [
                ...prev.defense,
                {
                  id: `def-${crypto.randomUUID().slice(0, 8)}`,
                  label: 'LB',
                  x: getBallX(prev.ballPlacement),
                  y: 3.5,
                  group: 'lb',
                  shape: 'circle',
                  fill: '#FEF2F2',
                  stroke: '#B91C1C',
                  textColor: '#991B1B',
                },
              ],
            }),
            true,
          )
        }
        onOpenSaveDefense={handleOpenSaveDefense}
        onMirrorPlay={() => {
          history.set((prev) => mirrorPlayDocument(prev, { asCopy: false }), true);
        }}
        onSavePlay={() => void handleSavePlay()}
        isFavorite={isFavorite}
        onToggleFavorite={
          !formationBuilderMode && onToggleFavorite
            ? () => void onToggleFavorite(currentPlay.id)
            : undefined
        }
        onOpenMobileMetadata={() => setMobileMetaOpen(true)}
        mobileMetadataOpen={mobileMetaOpen}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <ToolPalette
          activeTool={activeTool}
          activeSegmentStyle={activeSegmentStyle}
          activeColor={activeColor}
          activeEnding={activeEnding}
          activeZoneShape={activeZoneShape}
          hasSelection={selectedElement !== null}
          canSaveSelectedRoute={canSaveSelectedRoute}
          onSelectTool={handleSelectTool}
          onChangeSegmentStyle={handleChangeSegmentStyle}
          onChangeColor={handleChangeColor}
          onChangeEnding={handleChangeEnding}
          onChangeZoneShape={setActiveZoneShape}
          onSaveSelectedRouteAsTemplate={
            selectedElement?.kind === 'route'
              ? () => openSaveRouteTemplateModal(selectedElement.id)
              : undefined
          }
          onDeleteSelected={handleDeleteSelected}
        />

        <div className="order-1 flex min-h-0 flex-1 overflow-hidden lg:order-2">
          <PlayCanvas
            canvas={c}
            activeTool={activeTool}
            activeSegmentStyle={activeSegmentStyle}
            activeColor={activeColor}
            activeEnding={activeEnding}
            activeZoneShape={activeZoneShape}
            selectedElement={selectedElement}
            routeTemplates={routeTemplates}
            onSelectElement={setSelectedElement}
            onChangeCanvas={updateCanvas}
            onCommitCanvasTransition={commitCanvasTransition}
            onSelectTool={handleSelectTool}
            onChangeSegmentStyle={handleChangeSegmentStyle}
            onDeleteRouteTemplate={(id) => void onDeleteTemplate(id)}
            onRequestSaveRouteTemplate={openSaveRouteTemplateModal}
          />
        </div>

        <MetadataDrawer
          metadata={currentPlay.metadata}
          offense={c.offense}
          filterOptions={filterOptions}
          savedFormations={formations}
          onApplySavedFormation={applySavedFormation}
          onOpenSaveFormation={openSaveFormationModal}
          formationBuilderMode={formationBuilderMode}
          onSaveFilterOptions={onSaveFilterOptions}
          onChange={updateMetadata}
          mobileOpen={mobileMetaOpen}
          onCloseMobile={() => setMobileMetaOpen(false)}
        />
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
              Saves all 12 offensive player offsets relative to the ball plus base tags,
              personnel, route structure, strength, and direction into{' '}
              <code className="font-mono text-slate-200">/formations/</code>.
            </p>
            <form onSubmit={handleSaveCurrentFormation} className="space-y-3">
              {linkedFormationTemplate &&
                !(isCoachView && masterFormationIds?.has(linkedFormationTemplate.id)) && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B172A] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFormationOverwriteMode(true);
                        setFormationNameInput(linkedFormationTemplate.name);
                      }}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        formationOverwriteMode
                          ? 'bg-[#B91C1C] text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Overwrite Current
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormationOverwriteMode(false)}
                      className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                        !formationOverwriteMode
                          ? 'bg-[#B91C1C] text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Save as New
                    </button>
                  </div>
                )}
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
                  placeholder="e.g., King-Bunch Right"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label
                  htmlFor="input-formation-tags"
                  className="mb-1 block text-xs font-semibold text-sky-300"
                >
                  Base Formation Tags (comma-separated)
                </label>
                <input
                  id="input-formation-tags"
                  type="text"
                  value={formationTagsInput}
                  onChange={(e) => setFormationTagsInput(e.target.value)}
                  placeholder="Auto from name, e.g. King, Bunch"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-sky-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="select-formation-personnel"
                    className="mb-1 block text-xs font-semibold text-slate-300"
                  >
                    Personnel
                  </label>
                  <select
                    id="select-formation-personnel"
                    value={formationPersonnelInput}
                    onChange={(e) => setFormationPersonnelInput(e.target.value)}
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 text-xs text-white outline-none"
                  >
                    {filterOptions.personnel.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="select-formation-structure"
                    className="mb-1 block text-xs font-semibold text-slate-300"
                  >
                    Route Structure
                  </label>
                  <select
                    id="select-formation-structure"
                    value={formationStructureInput}
                    onChange={(e) => setFormationStructureInput(e.target.value)}
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 text-xs text-white outline-none"
                  >
                    {filterOptions.routeStructures.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="input-formation-strength"
                    className="mb-1 block text-xs font-semibold text-amber-300"
                  >
                    Strength
                  </label>
                  <input
                    id="input-formation-strength"
                    type="text"
                    value={formationStrengthInput}
                    onChange={(e) => setFormationStrengthInput(e.target.value)}
                    placeholder="e.g., Right / Field"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor="select-formation-direction"
                    className="mb-1 block text-xs font-semibold text-slate-300"
                  >
                    Direction
                  </label>
                  <select
                    id="select-formation-direction"
                    value={formationDirectionInput}
                    onChange={(e) => setFormationDirectionInput(e.target.value)}
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 text-xs text-white outline-none"
                  >
                    {filterOptions.directions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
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
                  {formationOverwriteMode && linkedFormationTemplate
                    ? 'Overwrite Formation'
                    : 'Save Formation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save Defense Template Modal */}
      {saveDefenseOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-defense-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-red-400" />
                <h2 id="save-defense-title" className="text-base font-bold text-white">
                  Save Defense Template
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSaveDefenseOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-300">
              Saves all {c.defense.length} defensive players relative to the ball into{' '}
              <code className="font-mono text-slate-200">/defenses/</code>.
            </p>
            <form onSubmit={handleConfirmSaveDefense} className="space-y-3">
              {activeDefenseTemplate &&
                !(isCoachView && masterDefenseIds?.has(activeDefenseTemplate.id)) && (
                <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B172A] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDefenseOverwriteMode(true);
                      setDefenseNameInput(activeDefenseTemplate.name);
                    }}
                    className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                      defenseOverwriteMode
                        ? 'bg-[#B91C1C] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Overwrite Current
                  </button>
                  <button
                    type="button"
                    onClick={() => setDefenseOverwriteMode(false)}
                    className={`rounded-md py-1.5 text-[11px] font-semibold transition ${
                      !defenseOverwriteMode
                        ? 'bg-[#B91C1C] text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Save as New
                  </button>
                </div>
              )}
              <div>
                <label
                  htmlFor="input-defense-name"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Defense Name
                </label>
                <input
                  id="input-defense-name"
                  type="text"
                  required
                  autoFocus
                  value={defenseNameInput}
                  onChange={(e) => setDefenseNameInput(e.target.value)}
                  placeholder="e.g., 4-2-5 Cover 4 Quarters"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-red-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="input-defense-front"
                    className="mb-1 block text-[11px] font-semibold text-slate-300"
                  >
                    Front Tag (optional)
                  </label>
                  <input
                    id="input-defense-front"
                    type="text"
                    value={defenseFrontInput}
                    onChange={(e) => setDefenseFrontInput(e.target.value)}
                    placeholder="e.g., 4-3 / Odd"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-defense-shell"
                    className="mb-1 block text-[11px] font-semibold text-slate-300"
                  >
                    Shell Tag (optional)
                  </label>
                  <input
                    id="input-defense-shell"
                    type="text"
                    value={defenseShellInput}
                    onChange={(e) => setDefenseShellInput(e.target.value)}
                    placeholder="e.g., Cover 3"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-red-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveDefenseOpen(false)}
                  className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  id="btn-confirm-save-defense"
                  type="submit"
                  className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
                >
                  {defenseOverwriteMode && activeDefenseTemplate
                    ? 'Overwrite Defense'
                    : 'Save Defense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save OL / Blocking Scheme Template Modal */}
      {saveBlockingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-blocking-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="h-5 w-5 text-sky-400" />
                <h2 id="save-blocking-title" className="text-base font-bold text-white">
                  Save Blocking Scheme
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSaveBlockingOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-300">
              Saves current OL blocking lines (relative to each player) into{' '}
              <code className="font-mono text-slate-200">/templates/</code> for 1-click
              reuse.
            </p>
            <form onSubmit={handleConfirmSaveBlockingScheme} className="space-y-3">
              <div>
                <label
                  htmlFor="input-blocking-name"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Scheme Name
                </label>
                <input
                  id="input-blocking-name"
                  type="text"
                  required
                  autoFocus
                  value={blockingNameInput}
                  onChange={(e) => setBlockingNameInput(e.target.value)}
                  placeholder="e.g., Half-Slide Left / Duo Right"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label
                  htmlFor="select-blocking-type"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Scheme Type
                </label>
                <select
                  id="select-blocking-type"
                  value={blockingTypeInput}
                  onChange={(e) => setBlockingTypeInput(e.target.value)}
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                >
                  {BLOCKING_SCHEME_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-300">
                    Additional Players to Keep (plus 5 OL)
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {blockingSelectedRoles.length} selected
                  </span>
                </div>
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-[#253D63] bg-[#0B172A] p-2">
                  {[...currentPlay.canvas.offense]
                    .filter((p) => !(OL_ROLE_KEYS as readonly string[]).includes(p.roleKey))
                    .sort((a, b) => {
                      const aPrim = isPrimaryExtraBlockingPlayer(a) ? 0 : 1;
                      const bPrim = isPrimaryExtraBlockingPlayer(b) ? 0 : 1;
                      if (aPrim !== bPrim) return aPrim - bPrim;
                      return a.label.localeCompare(b.label);
                    })
                    .map((player) => {
                      const lineCount = currentPlay.canvas.routes.filter(
                        (r) => r.playerId === player.id,
                      ).length;
                      const checked = blockingSelectedRoles.includes(player.roleKey);
                      const isPrimary = isPrimaryExtraBlockingPlayer(player);
                      return (
                        <label
                          key={player.id}
                          className={`flex cursor-pointer items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-xs transition ${
                            checked
                              ? 'border-sky-500/60 bg-sky-950/50 text-white'
                              : 'border-[#253D63]/70 bg-[#0F223D]/70 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setBlockingSelectedRoles((prev) =>
                                  checked
                                    ? prev.filter((rk) => rk !== player.roleKey)
                                    : [...prev, player.roleKey],
                                );
                              }}
                              className="accent-sky-500"
                            />
                            <span className="font-bold">{player.label}</span>
                            {player.label !== player.roleKey && (
                              <span className="font-mono text-[10px] text-slate-400">
                                ({player.roleKey})
                              </span>
                            )}
                            {isPrimary && (
                              <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300 uppercase">
                                Key
                              </span>
                            )}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              lineCount > 0
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {lineCount > 0
                              ? `${lineCount} line${lineCount === 1 ? '' : 's'}`
                              : 'No line'}
                          </span>
                        </label>
                      );
                    })}
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Keep QB dropback, RB, Sing (S/F), Wing (W/H), or any receiver line on top
                  of the 5 OL.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveBlockingOpen(false)}
                  className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  id="btn-confirm-save-blocking"
                  type="submit"
                  className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Save Scheme
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Save Route Template Modal */}
      {saveRouteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-route-tpl-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookmarkPlus className="h-5 w-5 text-sky-400" />
                <h2 id="save-route-tpl-title" className="text-base font-bold text-white">
                  Save Route Template
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSaveRouteTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-300">
              Saves this route relative to the player into{' '}
              <code className="font-mono text-slate-200">/templates/</code> so you can
              stamp it on any player with 1 click.
            </p>
            <form onSubmit={handleConfirmSaveRouteTemplate} className="space-y-3">
              <div>
                <label
                  htmlFor="input-route-tpl-name"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Route Name
                </label>
                <input
                  id="input-route-tpl-name"
                  type="text"
                  required
                  autoFocus
                  value={routeTplNameInput}
                  onChange={(e) => setRouteTplNameInput(e.target.value)}
                  placeholder="e.g., Comeback (15 yd), Choice"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
              </div>
              <div>
                <label
                  htmlFor="select-route-tpl-category"
                  className="mb-1 block text-xs font-semibold text-slate-300"
                >
                  Category
                </label>
                <select
                  id="select-route-tpl-category"
                  value={routeTplCategoryInput}
                  onChange={(e) => setRouteTplCategoryInput(e.target.value)}
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                >
                  {ROUTE_TEMPLATE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Assigned Position(s)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TEMPLATE_POSITIONS.map((pos) => {
                    const selected = routeTplPositions.includes(pos);
                    return (
                      <button
                        key={pos}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setRouteTplPositions((prev) => {
                            if (selected) {
                              return prev.length > 1
                                ? prev.filter((p) => p !== pos)
                                : prev;
                            }
                            return [...prev, pos];
                          });
                        }}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
                          selected
                            ? 'border-sky-400 bg-sky-600 text-white'
                            : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {pos}
                      </button>
                    );
                  })}
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={routeTplAutoMirror}
                  onChange={(e) => setRouteTplAutoMirror(e.target.checked)}
                  className="accent-sky-500"
                />
                <span>Auto-mirror inside/outside based on side of ball</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSaveRouteTarget(null)}
                  className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  id="btn-confirm-save-route-tpl"
                  type="submit"
                  className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500"
                >
                  Save Route
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
