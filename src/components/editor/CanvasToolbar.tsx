import {
  BookmarkPlus,
  ChevronDown,
  FlipHorizontal2,
  Grid,
  Redo2,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  BallPlacement,
  DefenseFront,
  DefenseShellPreset,
  FieldView,
  FormationTemplate,
  Personnel,
} from '../../types/playbook';

interface CanvasToolbarProps {
  fieldView: FieldView;
  ballPlacement: BallPlacement;
  gridSnap: boolean;
  snapStepYards: 0.5 | 1;
  showDefense: boolean;
  includeDefenseInExport: boolean;
  defenseFront: DefenseFront;
  defensePreset: DefenseShellPreset;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  isSaving: boolean;
  savedFormations: FormationTemplate[];
  onChangeFieldView: (view: FieldView) => void;
  onChangeBallPlacement: (placement: BallPlacement) => void;
  onToggleGridSnap: () => void;
  onChangeSnapStep: (step: 0.5 | 1) => void;
  onUndo: () => void;
  onRedo: () => void;
  onApplySavedFormation: (formation: FormationTemplate) => void;
  onDeleteSavedFormation: (formationId: string) => void;
  onOpenSaveFormation: () => void;
  onToggleDefense: () => void;
  onToggleIncludeDefenseExport: () => void;
  onChangeDefenseFront: (front: DefenseFront) => void;
  onChangeDefensePreset: (preset: DefenseShellPreset) => void;
  onMirrorPlay: () => void;
  onSavePlay: () => void;
}

export function CanvasToolbar({
  fieldView,
  ballPlacement,
  gridSnap,
  snapStepYards,
  showDefense,
  includeDefenseInExport,
  defenseFront,
  defensePreset,
  canUndo,
  canRedo,
  isDirty,
  isSaving,
  savedFormations,
  onChangeFieldView,
  onChangeBallPlacement,
  onToggleGridSnap,
  onChangeSnapStep,
  onUndo,
  onRedo,
  onApplySavedFormation,
  onDeleteSavedFormation,
  onOpenSaveFormation,
  onToggleDefense,
  onToggleIncludeDefenseExport,
  onChangeDefenseFront,
  onChangeDefensePreset,
  onMirrorPlay,
  onSavePlay,
}: CanvasToolbarProps) {
  const [formationMenuOpen, setFormationMenuOpen] = useState(false);
  const [formationSearch, setFormationSearch] = useState('');
  const [formationPersonnelFilter, setFormationPersonnelFilter] = useState<
    Personnel | 'All'
  >('All');

  const closeFormationMenu = () => {
    setFormationMenuOpen(false);
    setFormationSearch('');
    setFormationPersonnelFilter('All');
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

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253D63] bg-[#162C4E] px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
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
              if (formationMenuOpen) {
                closeFormationMenu();
              } else {
                setFormationMenuOpen(true);
              }
            }}
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-400"
          >
            <span>Load Formation</span>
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
            <span className="hidden xl:inline">Save Formation</span>
          </button>

          {formationMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={closeFormationMenu}
              />
              <div className="absolute top-full left-0 z-40 mt-1.5 flex w-80 flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D] shadow-2xl">
                {/* Pinned Header & Search Bar */}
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
                      autoFocus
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

                {/* Scrollable Formations List */}
                <div className="max-h-80 overflow-y-auto p-1.5">
                  {savedFormations.length === 0 ? (
                    <div className="px-3 py-6 text-center text-xs text-slate-400">
                      <p className="font-semibold text-slate-300">
                        No saved formations yet
                      </p>
                      <p className="mt-1 text-[11px]">
                        Arrange players and click{' '}
                        <span className="font-semibold text-amber-300">
                          Save Formation
                        </span>{' '}
                        to build your library.
                      </p>
                    </div>
                  ) : filteredFormations.length === 0 ? (
                    <div className="px-3 py-6 text-center text-xs text-slate-400">
                      <p>No formations match your filter.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setFormationSearch('');
                          setFormationPersonnelFilter('All');
                        }}
                        className="mt-2 rounded-md border border-[#253D63] bg-[#162C4E] px-2.5 py-1 text-[11px] font-semibold text-white hover:border-slate-400"
                      >
                        Clear filter
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-0.5">
                      {filteredFormations.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 hover:bg-[#162C4E]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onApplySavedFormation(f);
                              closeFormationMenu();
                            }}
                            className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                          >
                            <span className="truncate text-xs font-medium text-white">
                              {f.name}
                            </span>
                            {(f.personnel || f.routeStructure) && (
                              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                                {[f.personnel, f.routeStructure]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete formation ${f.name}`}
                            onClick={() => onDeleteSavedFormation(f.id)}
                            className="shrink-0 rounded p-1 text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Defense Overlay Toggle & Presets */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1">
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
              <select
                id="select-defense-front"
                aria-label="Defensive front"
                value={defenseFront}
                onChange={(e) => onChangeDefenseFront(e.target.value as DefenseFront)}
                className="bg-transparent text-[11px] font-semibold text-slate-200 outline-none"
              >
                <option value="4-3" className="bg-[#0F223D]">
                  4-3
                </option>
                <option value="3-4" className="bg-[#0F223D]">
                  3-4
                </option>
              </select>

              <select
                id="select-defense-shell"
                aria-label="Defensive shell preset"
                value={defensePreset}
                onChange={(e) =>
                  onChangeDefensePreset(e.target.value as DefenseShellPreset)
                }
                className="bg-transparent text-[11px] font-semibold text-slate-200 outline-none"
              >
                <option value="cover3" className="bg-[#0F223D]">
                  Cover 3 / 1-High
                </option>
                <option value="cover2" className="bg-[#0F223D]">
                  Cover 2 / 2-High
                </option>
                <option value="manfree" className="bg-[#0F223D]">
                  Man-Free
                </option>
              </select>

              <label
                className="flex cursor-pointer items-center gap-1 border-l border-[#253D63] pl-1.5 text-[11px] text-slate-300"
                title="Include defensive players when exporting PNG"
              >
                <input
                  id="chk-export-defense"
                  type="checkbox"
                  checked={includeDefenseInExport}
                  onChange={onToggleIncludeDefenseExport}
                  className="accent-[#B91C1C]"
                />
                <span>Export Def</span>
              </label>
            </>
          )}
        </div>
      </div>

      {/* Right CTA cluster: Mirror & Save */}
      <div className="flex items-center gap-2">
        <button
          id="btn-mirror-play"
          type="button"
          onClick={onMirrorPlay}
          title="1-Click Horizontal Mirror / Flip (Base ↔ Flip)"
          className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-[11px] font-semibold text-amber-300 transition hover:border-amber-400/70 hover:bg-[#0B172A]/80"
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" />
          <span>Mirror / Flip</span>
        </button>

        <button
          id="btn-save-play"
          type="button"
          disabled={isSaving}
          onClick={onSavePlay}
          className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#991B1B] disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{isSaving ? 'Saving...' : isDirty ? 'Save Play *' : 'Save Play'}</span>
        </button>
      </div>
    </div>
  );
}
