import {
  BookmarkPlus,
  ChevronDown,
  FlipHorizontal2,
  Grid,
  LayoutTemplate,
  PanelRightOpen,
  Plus,
  Redo2,
  Save,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  BallPlacement,
  BlockingSchemeTemplate,
  DefenseTemplate,
  FieldView,
  FormationTemplate,
  Personnel,
  PlayTemplate,
  RouteTemplate,
} from '../../types/playbook';
import { getRouteTemplatePositions } from '../../utils/templates';

interface CanvasToolbarProps {
  fieldView: FieldView;
  ballPlacement: BallPlacement;
  gridSnap: boolean;
  snapStepYards: 0.5 | 1;
  showDefense: boolean;
  activeFormationId?: string;
  activeDefenseTemplateId?: string;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  isSaving: boolean;
  isCoachView?: boolean;
  isEditingMasterPlay?: boolean;
  hasLocalWorkspaceFolder?: boolean;
  masterFormationIds?: Set<string>;
  masterDefenseIds?: Set<string>;
  masterTemplateIds?: Set<string>;
  savedFormations: FormationTemplate[];
  savedDefenses: DefenseTemplate[];
  templates: PlayTemplate[];
  onChangeFieldView: (view: FieldView) => void;
  onChangeBallPlacement: (placement: BallPlacement) => void;
  onToggleGridSnap: () => void;
  onChangeSnapStep: (step: 0.5 | 1) => void;
  onUndo: () => void;
  onRedo: () => void;
  onApplySavedFormation: (formation: FormationTemplate) => void;
  onDeleteSavedFormation: (formationId: string) => void;
  onOpenSaveFormation: () => void;
  onApplyBlockingScheme: (scheme: BlockingSchemeTemplate, flipHorizontal: boolean) => void;
  onDeleteTemplate: (templateId: string) => void;
  onOpenSaveBlockingScheme: () => void;
  onToggleDefense: () => void;
  onApplyDefenseTemplate: (template: DefenseTemplate) => void;
  onDeleteDefenseTemplate: (defenseId: string) => void;
  onAddDefender: () => void;
  onOpenSaveDefense: () => void;
  onMirrorPlay: () => void;
  onSavePlay: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onOpenMobileMetadata?: () => void;
  mobileMetadataOpen?: boolean;
}

export function CanvasToolbar({
  fieldView,
  ballPlacement,
  gridSnap,
  snapStepYards,
  showDefense,
  activeFormationId,
  activeDefenseTemplateId,
  canUndo,
  canRedo,
  isDirty,
  isSaving,
  isCoachView,
  isEditingMasterPlay,
  hasLocalWorkspaceFolder,
  masterFormationIds,
  masterDefenseIds,
  masterTemplateIds,
  savedFormations,
  savedDefenses,
  templates,
  onChangeFieldView,
  onChangeBallPlacement,
  onToggleGridSnap,
  onChangeSnapStep,
  onUndo,
  onRedo,
  onApplySavedFormation,
  onDeleteSavedFormation,
  onOpenSaveFormation,
  onApplyBlockingScheme,
  onDeleteTemplate,
  onOpenSaveBlockingScheme,
  onToggleDefense,
  onApplyDefenseTemplate,
  onDeleteDefenseTemplate,
  onAddDefender,
  onOpenSaveDefense,
  onMirrorPlay,
  onSavePlay,
  isFavorite = false,
  onToggleFavorite,
  onOpenMobileMetadata,
  mobileMetadataOpen,
}: CanvasToolbarProps) {
  const isCoarsePointer =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const [formationMenuOpen, setFormationMenuOpen] = useState(false);
  const [formationSearch, setFormationSearch] = useState('');
  const [formationPersonnelFilter, setFormationPersonnelFilter] = useState<
    Personnel | 'All'
  >('All');

  const [templatesMenuOpen, setTemplatesMenuOpen] = useState(false);
  const [templatesTab, setTemplatesTab] = useState<'blocking' | 'routes'>('blocking');
  const [templateSearch, setTemplateSearch] = useState('');

  const [defenseMenuOpen, setDefenseMenuOpen] = useState(false);
  const [defenseSearch, setDefenseSearch] = useState('');

  const closeFormationMenu = () => {
    setFormationMenuOpen(false);
    setFormationSearch('');
    setFormationPersonnelFilter('All');
  };

  const closeTemplatesMenu = () => {
    setTemplatesMenuOpen(false);
    setTemplateSearch('');
  };

  const closeDefenseMenu = () => {
    setDefenseMenuOpen(false);
    setDefenseSearch('');
  };

  const sortedFormations = useMemo(
    () =>
      [...savedFormations].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, {
          numeric: true,
          sensitivity: 'base',
        }),
      ),
    [savedFormations],
  );

  const availablePersonnel = useMemo(() => {
    const set = new Set<Personnel>();
    for (const f of sortedFormations) {
      if (f.personnel) set.add(f.personnel);
    }
    return Array.from(set).sort();
  }, [sortedFormations]);

  const filteredFormations = useMemo(() => {
    const q = formationSearch.trim().toLowerCase();
    return sortedFormations.filter((f) => {
      if (
        formationPersonnelFilter !== 'All' &&
        f.personnel !== formationPersonnelFilter
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [f.name, f.personnel ?? '', f.routeStructure ?? '']
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [sortedFormations, formationSearch, formationPersonnelFilter]);

  const blockingSchemes = useMemo(
    () =>
      templates
        .filter((t): t is BlockingSchemeTemplate => t.kind === 'blocking')
        .filter((t) => {
          const q = templateSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            t.name.toLowerCase().includes(q) ||
            t.schemeType.toLowerCase().includes(q)
          );
        }),
    [templates, templateSearch],
  );

  const routeTemplates = useMemo(
    () =>
      templates
        .filter((t): t is RouteTemplate => t.kind === 'route')
        .filter((t) => {
          const q = templateSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            t.name.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q)
          );
        }),
    [templates, templateSearch],
  );

  const filteredDefenses = useMemo(() => {
    const q = defenseSearch.trim().toLowerCase();
    return [...savedDefenses]
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      )
      .filter((d) => {
        if (!q) return true;
        return [d.name, d.frontLabel ?? '', d.shellLabel ?? '']
          .join(' ')
          .toLowerCase()
          .includes(q);
      });
  }, [savedDefenses, defenseSearch]);

  const activeDefenseName = savedDefenses.find(
    (d) => d.id === activeDefenseTemplateId,
  )?.name;

  return (
    <div className="flex shrink-0 flex-nowrap items-center justify-between gap-1.5 border-b border-[#253D63] bg-[#162C4E] px-2 py-1.5 text-xs lg:flex-wrap lg:gap-2 lg:px-3 lg:py-2">
      <div className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1.5 overflow-x-auto lg:flex-wrap lg:overflow-visible">
        {/* Field View */}
        <label className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] font-medium text-slate-300">
          <span className="text-slate-400">Field</span>
          <select
            id="select-field-view"
            value={fieldView}
            onChange={(e) => onChangeFieldView(e.target.value as FieldView)}
            className="bg-transparent font-semibold text-white outline-none"
          >
            <option value="open" className="bg-[#0F223D]">
              Open Field
            </option>
            <option value="midfield55" className="bg-[#0F223D]">
              55-Yard Line
            </option>
            <option value="redzone" className="bg-[#0F223D]">
              Red Zone
            </option>
            <option value="goalline" className="bg-[#0F223D]">
              Goal Line
            </option>
          </select>
        </label>

        {/* Ball Placement */}
        <div
          role="group"
          aria-label="Ball placement"
          className="flex items-center rounded-lg border border-[#253D63] bg-[#0B172A] p-0.5"
        >
          {(
            [
              { id: 'left', label: 'L Hash' },
              { id: 'middle', label: 'Mid' },
              { id: 'right', label: 'R Hash' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              id={`ball-${item.id}`}
              type="button"
              onClick={() => onChangeBallPlacement(item.id)}
              className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                ballPlacement === item.id
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Grid Snap */}
        <div className="flex items-center rounded-lg border border-[#253D63] bg-[#0B172A] p-0.5">
          <button
            id="btn-toggle-snap"
            type="button"
            onClick={onToggleGridSnap}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              gridSnap ? 'bg-[#1E3A64] text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Grid className="h-3 w-3" />
            <span>Snap</span>
          </button>
          {gridSnap && (
            <button
              type="button"
              onClick={() => onChangeSnapStep(snapStepYards === 0.5 ? 1 : 0.5)}
              title="Toggle snap increment (0.5 yd vs 1 yd)"
              className="px-1.5 font-mono text-[10px] font-bold text-slate-300 hover:text-white"
            >
              {snapStepYards}y
            </button>
          )}
        </div>

        {/* Undo / Redo */}
        <div className="flex items-center rounded-lg border border-[#253D63] bg-[#0B172A] p-0.5">
          <button
            id="btn-undo"
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="rounded p-1.5 text-slate-200 hover:bg-white/10 disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            id="btn-redo"
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            className="rounded p-1.5 text-slate-200 hover:bg-white/10 disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Formations Dropdown + Save Formation */}
        <div className="relative flex items-center gap-1">
          <button
            id="btn-formations-menu"
            type="button"
            onClick={() => {
              closeTemplatesMenu();
              closeDefenseMenu();
              if (formationMenuOpen) {
                closeFormationMenu();
              } else {
                setFormationMenuOpen(true);
              }
            }}
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-400"
          >
            <span>Formations</span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>
          <button
            id="btn-save-formation"
            type="button"
            onClick={onOpenSaveFormation}
            title="Save Current Alignment as Reusable Formation (/formations/)"
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-400 hover:text-white"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden 2xl:inline">Save Form</span>
          </button>

          {formationMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={closeFormationMenu} />
              <div className="fixed inset-x-3 top-24 z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D] shadow-2xl lg:absolute lg:inset-x-auto lg:top-full lg:left-0 lg:z-40 lg:mt-1.5 lg:w-80 lg:max-h-none">
                <div className="space-y-2 border-b border-[#253D63] bg-[#0B172A]/60 p-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <p className="text-[10px] font-bold tracking-wider text-amber-400 uppercase">
                      Saved Formations
                    </p>
                    <span className="font-mono text-[10px] font-semibold text-slate-400">
                      {filteredFormations.length} / {savedFormations.length}
                    </span>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      id="input-formation-search"
                      type="text"
                      autoFocus={!isCoarsePointer}
                      value={formationSearch}
                      onChange={(e) => setFormationSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          closeFormationMenu();
                        } else if (e.key === 'Enter' && filteredFormations[0]) {
                          e.preventDefault();
                          onApplySavedFormation(filteredFormations[0]);
                          closeFormationMenu();
                        }
                      }}
                      placeholder="Search formation, personnel, structure..."
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-1.5 pr-7 pl-8 text-xs text-white placeholder-slate-400 outline-none focus:border-amber-400"
                    />
                    {formationSearch && (
                      <button
                        type="button"
                        aria-label="Clear formation search"
                        onClick={() => setFormationSearch('')}
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  {availablePersonnel.length >= 2 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => setFormationPersonnelFilter('All')}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                          formationPersonnelFilter === 'All'
                            ? 'border-amber-500 bg-amber-600 text-white'
                            : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:text-white'
                        }`}
                      >
                        All
                      </button>
                      {availablePersonnel.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() =>
                            setFormationPersonnelFilter(
                              formationPersonnelFilter === p ? 'All' : p,
                            )
                          }
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                            formationPersonnelFilter === p
                              ? 'border-amber-500 bg-amber-600 text-white'
                              : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:text-white'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto p-1.5">
                  {savedFormations.length === 0 ? (
                    <div className="px-3 py-6 text-center text-xs text-slate-400">
                      <p className="font-semibold text-slate-300">
                        No saved formations yet
                      </p>
                      <p className="mt-1 text-[11px]">
                        Arrange players and click Save Form to build your library.
                      </p>
                    </div>
                  ) : filteredFormations.length === 0 ? (
                    <div className="px-3 py-6 text-center text-xs text-slate-400">
                      <p>No formations match your filter.</p>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {filteredFormations.map((f) => {
                        const isActive = Boolean(activeFormationId && f.id === activeFormationId);
                        return (
                        <div
                          key={f.id}
                          className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 ${
                            isActive
                              ? 'bg-sky-950/70 ring-1 ring-sky-500/40'
                              : 'hover:bg-[#162C4E]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onApplySavedFormation(f);
                              closeFormationMenu();
                            }}
                            className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-medium text-white">
                                {f.name}
                              </div>
                              {(f.formationTags?.length ?? 0) > 0 && (
                                <div className="truncate text-[9px] text-sky-300">
                                  {f.formationTags!.join(' · ')}
                                </div>
                              )}
                            </div>
                            {(f.personnel || f.routeStructure || f.strength) && (
                              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                                {[f.personnel, f.routeStructure, f.strength]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </button>
                          {!masterFormationIds?.has(f.id) && (
                            <button
                              type="button"
                              aria-label={`Delete formation ${f.name}`}
                              onClick={() => onDeleteSavedFormation(f.id)}
                              className="shrink-0 rounded p-1 text-slate-400 hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* OL / Schemes Templates Dropdown + Save OL */}
        <div className="relative flex items-center gap-1">
          <button
            id="btn-templates-menu"
            type="button"
            onClick={() => {
              closeFormationMenu();
              closeDefenseMenu();
              if (templatesMenuOpen) {
                closeTemplatesMenu();
              } else {
                setTemplatesMenuOpen(true);
              }
            }}
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:border-sky-400/70 hover:text-white"
          >
            <LayoutTemplate className="h-3.5 w-3.5 text-sky-400" />
            <span>OL / Schemes</span>
            <ChevronDown className="h-3 w-3 text-slate-400" />
          </button>
          <button
            id="btn-save-ol-scheme"
            type="button"
            onClick={onOpenSaveBlockingScheme}
            title="Save Current OL Blocking Lines as a Reusable Template (/templates/)"
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-sky-400/70 hover:text-white"
          >
            <BookmarkPlus className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden 2xl:inline">Save OL</span>
          </button>

          {templatesMenuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={closeTemplatesMenu} />
              <div className="fixed inset-x-3 top-24 z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D] shadow-2xl lg:absolute lg:inset-x-auto lg:top-full lg:left-0 lg:z-40 lg:mt-1.5 lg:w-84 lg:max-h-none">
                <div className="space-y-2 border-b border-[#253D63] bg-[#0B172A]/60 p-2.5">
                  <div className="flex items-center gap-1 rounded-lg bg-[#0F223D] p-0.5">
                    <button
                      type="button"
                      onClick={() => setTemplatesTab('blocking')}
                      className={`flex-1 rounded-md py-1 text-[11px] font-semibold transition ${
                        templatesTab === 'blocking'
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      OL Schemes
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplatesTab('routes')}
                      className={`flex-1 rounded-md py-1 text-[11px] font-semibold transition ${
                        templatesTab === 'routes'
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Saved Routes
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      id="input-template-search"
                      type="text"
                      autoFocus={!isCoarsePointer}
                      value={templateSearch}
                      onChange={(e) => setTemplateSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          closeTemplatesMenu();
                        }
                      }}
                      placeholder={
                        templatesTab === 'blocking'
                          ? 'Search blocking schemes...'
                          : 'Search saved routes...'
                      }
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-1.5 pr-7 pl-8 text-xs text-white placeholder-slate-400 outline-none focus:border-sky-400"
                    />
                  </div>
                </div>

                <div className="max-h-80 overflow-y-auto p-1.5">
                  {templatesTab === 'blocking' ? (
                    blockingSchemes.length === 0 ? (
                      <p className="px-3 py-6 text-center text-xs text-slate-400">
                        No blocking schemes found. Draw OL lines and click Save OL.
                      </p>
                    ) : (
                      <div className="space-y-0.5">
                        {blockingSchemes.map((scheme) => (
                          <div
                            key={scheme.id}
                            className="flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 hover:bg-[#162C4E]"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onApplyBlockingScheme(scheme, false);
                                closeTemplatesMenu();
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="truncate text-xs font-medium text-white">
                                {scheme.name}
                              </div>
                              <div className="truncate text-[10px] text-slate-400">
                                {scheme.schemeType} · {scheme.rules.length} players
                              </div>
                            </button>
                            <button
                              type="button"
                              title="Flip & Insert (mirror Left ↔ Right)"
                              aria-label={`Flip and insert ${scheme.name}`}
                              onClick={() => {
                                onApplyBlockingScheme(scheme, true);
                                closeTemplatesMenu();
                              }}
                              className="shrink-0 rounded p-1 text-amber-300 hover:bg-amber-950/60 hover:text-amber-200"
                            >
                              <FlipHorizontal2 className="h-3.5 w-3.5" />
                            </button>
                            {!masterTemplateIds?.has(scheme.id) && (
                              <button
                                type="button"
                                aria-label={`Delete blocking scheme ${scheme.name}`}
                                onClick={() => onDeleteTemplate(scheme.id)}
                                className="shrink-0 rounded p-1 text-slate-400 hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )
                  ) : routeTemplates.length === 0 ? (
                    <p className="px-3 py-6 text-center text-xs text-slate-400">
                      No saved routes found. Click a player on the canvas to quick-fill or
                      select a route to save it.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      <p className="px-2 pt-1 text-[10px] text-slate-400">
                        Click any offensive player on the canvas to stamp a route.
                      </p>
                      {routeTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          className="flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 hover:bg-[#162C4E]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-medium text-white">
                              {tpl.name}
                            </div>
                            <div className="truncate text-[10px] text-slate-400">
                              {tpl.category} · {getRouteTemplatePositions(tpl).join('/')}
                              {tpl.autoMirrorBySide ? ' · Auto-mirror' : ''}
                            </div>
                          </div>
                          {!masterTemplateIds?.has(tpl.id) && (
                            <button
                              type="button"
                              aria-label={`Delete route template ${tpl.name}`}
                              onClick={() => onDeleteTemplate(tpl.id)}
                              className="shrink-0 rounded p-1 text-slate-400 hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Editable Defense Templates Overlay */}
        <div className="relative flex shrink-0 flex-nowrap items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1 lg:flex-wrap">
          <button
            id="btn-toggle-defense"
            type="button"
            onClick={onToggleDefense}
            className={`flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition ${
              showDefense
                ? 'bg-[#B91C1C] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ShieldAlert className="h-3 w-3" />
            <span>Defense</span>
          </button>

          {showDefense && (
            <>
              <button
                id="btn-defense-menu"
                type="button"
                onClick={() => {
                  closeFormationMenu();
                  closeTemplatesMenu();
                  if (defenseMenuOpen) {
                    closeDefenseMenu();
                  } else {
                    setDefenseMenuOpen(true);
                  }
                }}
                className="flex max-w-[155px] items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-200 hover:bg-[#162C4E] hover:text-white"
              >
                <span className="truncate">
                  {activeDefenseName ?? 'Load Defense'}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
              </button>

              <button
                id="btn-add-defender"
                type="button"
                onClick={onAddDefender}
                title="Add a defender to the canvas"
                className="flex items-center gap-0.5 rounded border border-[#253D63] bg-[#162C4E] px-1.5 py-0.5 text-[10px] font-semibold text-slate-200 hover:border-slate-400 hover:text-white"
              >
                <Plus className="h-3 w-3" />
                <span>Def</span>
              </button>

              <button
                id="btn-save-defense"
                type="button"
                onClick={onOpenSaveDefense}
                title="Save or overwrite this defense template (/defenses/)"
                className="flex items-center gap-1 rounded border border-[#253D63] bg-[#162C4E] px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:border-emerald-400 hover:text-emerald-200"
              >
                <BookmarkPlus className="h-3 w-3" />
                <span className="hidden xl:inline">Save</span>
              </button>

              {defenseMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={closeDefenseMenu} />
                  <div className="fixed inset-x-3 top-24 z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D] shadow-2xl lg:absolute lg:inset-x-auto lg:top-full lg:left-0 lg:z-40 lg:mt-1.5 lg:w-72 lg:max-h-none">
                    <div className="space-y-2 border-b border-[#253D63] bg-[#0B172A]/60 p-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[10px] font-bold tracking-wider text-red-400 uppercase">
                          Saved Defenses
                        </p>
                        <span className="font-mono text-[10px] text-slate-400">
                          {filteredDefenses.length} / {savedDefenses.length}
                        </span>
                      </div>
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                        <input
                          id="input-defense-search"
                          type="text"
                          autoFocus={!isCoarsePointer}
                          value={defenseSearch}
                          onChange={(e) => setDefenseSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.preventDefault();
                              closeDefenseMenu();
                            }
                          }}
                          placeholder="Search defenses..."
                          className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-1.5 pr-7 pl-8 text-xs text-white placeholder-slate-400 outline-none focus:border-red-400"
                        />
                      </div>
                    </div>

                    <div className="max-h-72 overflow-y-auto p-1.5">
                      {filteredDefenses.length === 0 ? (
                        <p className="px-3 py-5 text-center text-xs text-slate-400">
                          No saved defenses yet. Arrange defenders and click Save.
                        </p>
                      ) : (
                        <div className="space-y-0.5">
                          {filteredDefenses.map((def) => {
                            const isCurrent = def.id === activeDefenseTemplateId;
                            return (
                              <div
                                key={def.id}
                                className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 ${
                                  isCurrent ? 'bg-[#1E3A64]' : 'hover:bg-[#162C4E]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    onApplyDefenseTemplate(def);
                                    closeDefenseMenu();
                                  }}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <div className="truncate text-xs font-medium text-white">
                                    {def.name}
                                  </div>
                                  <div className="truncate text-[10px] text-slate-400">
                                    {[
                                      def.frontLabel,
                                      def.shellLabel,
                                      `${def.players.length} players`,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                </button>
                                {!masterDefenseIds?.has(def.id) && (
                                  <button
                                    type="button"
                                    aria-label={`Delete defense ${def.name}`}
                                    onClick={() => onDeleteDefenseTemplate(def.id)}
                                    className="shrink-0 rounded p-1 text-slate-400 hover:text-red-400"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right CTA cluster: Mirror, Details (mobile), & Save */}
      <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
        <button
          id="btn-mirror-play"
          type="button"
          onClick={onMirrorPlay}
          aria-label="Mirror / Flip play"
          title="1-Click Horizontal Mirror / Flip (Base ↔ Flip)"
          className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 text-[11px] font-semibold text-amber-300 transition hover:border-amber-400/70 hover:bg-[#0B172A]/80 sm:px-2.5"
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Mirror / Flip</span>
        </button>

        {onOpenMobileMetadata && (
          <button
            id="btn-open-mobile-metadata"
            type="button"
            onClick={onOpenMobileMetadata}
            aria-label="Open play details and assignments"
            aria-expanded={Boolean(mobileMetadataOpen)}
            title="Play Details & Assignments"
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition lg:hidden ${
              mobileMetadataOpen
                ? 'border-white bg-[#0F223D] text-white'
                : 'border-[#253D63] bg-[#0B172A] text-slate-200 hover:border-slate-400'
            }`}
          >
            <PanelRightOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Details</span>
          </button>
        )}

        {onToggleFavorite && (
          <button
            id="btn-editor-favorite"
            type="button"
            aria-label={isFavorite ? 'Remove play from favorites' : 'Add play to favorites'}
            aria-pressed={isFavorite}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            onClick={onToggleFavorite}
            className={`flex items-center justify-center rounded-lg border px-2 py-1.5 transition ${
              isFavorite
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-amber-400/60 hover:text-amber-300'
            }`}
          >
            <Star
              className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
            />
          </button>
        )}

        <button
          id="btn-save-play"
          type="button"
          disabled={isSaving}
          onClick={onSavePlay}
          className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-2.5 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#991B1B] disabled:opacity-60 sm:px-3.5"
        >
          <Save className="h-3.5 w-3.5" />
          <span className="sm:hidden">
            {isSaving ? 'Saving...' : isDirty ? 'Save *' : 'Save'}
          </span>
          <span className="hidden sm:inline">
            {isSaving
              ? 'Saving...'
              : isCoachView
                ? isEditingMasterPlay
                  ? hasLocalWorkspaceFolder
                    ? 'Save Copy to My Local Folder'
                    : 'Save Local Copy'
                  : isDirty
                    ? 'Save Local Copy *'
                    : 'Save Local Copy'
                : isDirty
                  ? 'Save Play *'
                  : 'Save Play'}
          </span>
        </button>
      </div>
    </div>
  );
}
