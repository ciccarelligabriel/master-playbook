import {
  ChevronDown,
  ChevronUp,
  Filter,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  PLAY_CATEGORIES,
  type FilterOptionsConfig,
  type FilterState,
  type PlayCategory,
} from '../../types/playbook';
import {
  countActiveFilters,
  mergeUniqueOptions,
  toggleFilterValue,
} from '../../utils/filterPlays';

interface FilterBarProps {
  filters: FilterState;
  filterOptions: FilterOptionsConfig;
  usedTags: { formationTags: string[]; conceptTags: string[] };
  usedCategoryValues: {
    runSchemes: string[];
    runOptions: string[];
    motionTypes: string[];
    passTempos: string[];
    readFilters: string[];
    routeStructures: string[];
    protections: string[];
    personnel: string[];
    directions: string[];
  };
  totalCount: number;
  filteredCount: number;
  favoriteCount?: number;
  categoryCounts?: Partial<Record<PlayCategory, number>>;
  onChange: (next: FilterState) => void;
  onClearAll: () => void;
  onOpenFilterManager: () => void;
}

const CATEGORY_ACTIVE_STYLES: Record<PlayCategory, string> = {
  Pass: 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-sm',
  Run: 'border-amber-500 bg-amber-600 text-white shadow-sm',
  Formation: 'border-sky-500 bg-sky-600 text-white shadow-sm',
  Motion: 'border-violet-500 bg-violet-600 text-white shadow-sm',
  'Pass Protection': 'border-emerald-500 bg-emerald-600 text-white shadow-sm',
};

interface ChipGroupProps {
  groupKey: string;
  label: string;
  options: readonly string[];
  selected: string[];
  activeClassName?: string;
  emptyAction?: { label: string; onClick: () => void };
  onToggle: (value: string) => void;
}

function ChipGroup({
  groupKey,
  label,
  options,
  selected,
  activeClassName = 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-sm',
  emptyAction,
  onToggle,
}: ChipGroupProps) {
  if (options.length === 0 && !emptyAction) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-28 shrink-0 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {options.map((opt) => {
          const active = selected.includes(opt);
          const slug = opt.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
          return (
            <button
              key={opt}
              id={`filter-${groupKey}-${slug}`}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(opt)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? activeClassName
                  : 'border-[#253D63] bg-[#0B172A]/80 text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              {opt}
            </button>
          );
        })}
        {options.length === 0 && emptyAction && (
          <button
            type="button"
            onClick={emptyAction.onClick}
            className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#253D63] bg-[#0B172A]/50 px-2.5 py-1 text-[11px] font-medium text-slate-400 transition hover:border-slate-400 hover:text-white"
          >
            <Plus className="h-3 w-3" />
            <span>{emptyAction.label}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function FilterBar({
  filters,
  filterOptions,
  usedTags,
  usedCategoryValues,
  totalCount,
  filteredCount,
  favoriteCount = 0,
  categoryCounts,
  onChange,
  onClearAll,
  onOpenFilterManager,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(true);
  const activeCount = countActiveFilters(filters);

  const cats = filters.playCategory;
  const showPass = cats.length === 0 || cats.includes('Pass');
  const showRun = cats.length === 0 || cats.includes('Run');
  const showMotion = cats.length === 0 || cats.includes('Motion');
  const showStructure =
    cats.length === 0 || cats.includes('Pass') || cats.includes('Formation');
  const showProtection =
    cats.length === 0 || cats.includes('Pass') || cats.includes('Pass Protection');

  const runSchemes = mergeUniqueOptions(
    filterOptions.runSchemes,
    usedCategoryValues.runSchemes,
  );
  const runOptions = mergeUniqueOptions(
    filterOptions.runOptions,
    usedCategoryValues.runOptions,
  );
  const formationTags = mergeUniqueOptions(
    filterOptions.formationTags,
    usedTags.formationTags,
  );
  const conceptTags = mergeUniqueOptions(
    filterOptions.conceptTags,
    usedTags.conceptTags,
  );
  const motionTypes = mergeUniqueOptions(
    filterOptions.motionTypes,
    usedCategoryValues.motionTypes,
  );
  const passTempos = mergeUniqueOptions(
    filterOptions.passTempos,
    usedCategoryValues.passTempos,
  );
  const readFilters = mergeUniqueOptions(
    filterOptions.readFilters,
    usedCategoryValues.readFilters,
  );
  const routeStructures = mergeUniqueOptions(
    filterOptions.routeStructures,
    usedCategoryValues.routeStructures,
  );
  const protections = mergeUniqueOptions(
    filterOptions.protections,
    usedCategoryValues.protections,
  );
  const personnel = mergeUniqueOptions(
    filterOptions.personnel,
    usedCategoryValues.personnel,
  );
  const directions = mergeUniqueOptions(
    filterOptions.directions,
    usedCategoryValues.directions,
  );

  const handleToggleCategory = (cat: PlayCategory) => {
    const nextCategories = toggleFilterValue(filters.playCategory, cat);
    const nextShowPass = nextCategories.length === 0 || nextCategories.includes('Pass');
    const nextShowRun = nextCategories.length === 0 || nextCategories.includes('Run');
    const nextShowMotion =
      nextCategories.length === 0 || nextCategories.includes('Motion');
    const nextShowStructure =
      nextCategories.length === 0 ||
      nextCategories.includes('Pass') ||
      nextCategories.includes('Formation');
    const nextShowProtection =
      nextCategories.length === 0 ||
      nextCategories.includes('Pass') ||
      nextCategories.includes('Pass Protection');

    onChange({
      ...filters,
      playCategory: nextCategories,
      runScheme: nextShowRun ? filters.runScheme : [],
      runOption: nextShowRun ? filters.runOption : [],
      motionType: nextShowMotion ? filters.motionType : [],
      tempoBucket: nextShowPass
        ? filters.tempoBucket
        : nextShowRun
          ? filters.tempoBucket.filter((b) => b === 'Run')
          : [],
      readFilter: nextShowPass ? filters.readFilter : [],
      routeStructure: nextShowStructure ? filters.routeStructure : [],
      protection: nextShowProtection ? filters.protection : [],
    });
  };

  return (
    <section
      aria-label="Playbook Search and Filters"
      className="border-b border-[#253D63] bg-[#0F223D]/95 px-4 py-3.5 shadow-sm"
    >
      <div className="mx-auto max-w-[1600px] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative min-w-[260px] max-w-xl flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="input-library-search"
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder="Search name, formation, tags, motion, protection, run scheme, or notes..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-2 pr-9 pl-9 text-sm text-white placeholder-slate-400 outline-none transition focus:border-red-500/70 focus:ring-2 focus:ring-red-500/20"
            />
            {filters.search && (
              <button
                id="btn-clear-search-text"
                type="button"
                aria-label="Clear search text"
                onClick={() => onChange({ ...filters, search: '' })}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Controls & Active Count */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-300">
              Showing{' '}
              <strong className="font-mono text-white">{filteredCount}</strong> of{' '}
              <strong className="font-mono text-white">{totalCount}</strong> plays
            </span>

            <button
              id="btn-filter-favorites"
              type="button"
              aria-pressed={filters.favoritesOnly}
              onClick={() =>
                onChange({ ...filters, favoritesOnly: !filters.favoritesOnly })
              }
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                filters.favoritesOnly
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-sm'
                  : 'border-[#253D63] bg-[#0B172A] text-slate-200 hover:border-amber-400/60 hover:text-amber-200'
              }`}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  filters.favoritesOnly ? 'fill-amber-400 text-amber-400' : 'text-amber-400/80'
                }`}
              />
              <span>Favorites</span>
              {favoriteCount > 0 && (
                <span
                  data-testid="favorite-filter-count"
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    filters.favoritesOnly
                      ? 'bg-amber-400 text-[#0B172A]'
                      : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  {favoriteCount}
                </span>
              )}
            </button>

            <button
              id="btn-manage-filters"
              type="button"
              onClick={onOpenFilterManager}
              className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
              <span>Manage Filters</span>
            </button>

            <button
              id="btn-toggle-filters"
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              <Filter className="h-3.5 w-3.5 text-red-400" />
              <span>Filters</span>
              {activeCount > 0 && (
                <span
                  data-testid="active-filter-count"
                  className="rounded-full bg-[#B91C1C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white"
                >
                  {activeCount}
                </span>
              )}
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {activeCount > 0 && (
              <button
                id="btn-clear-all-filters"
                type="button"
                onClick={onClearAll}
                className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-900/50 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {expanded && totalCount > 0 && (
          <div className="space-y-2 rounded-xl border border-[#253D63]/80 bg-[#0B172A]/60 p-3">
            {/* Color-coded Play Type row with optional counts */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-28 shrink-0 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Play Type
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PLAY_CATEGORIES.map((cat) => {
                  const active = filters.playCategory.includes(cat);
                  const slug = cat.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
                  const count = categoryCounts?.[cat];
                  return (
                    <button
                      key={cat}
                      id={`filter-category-${slug}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleToggleCategory(cat)}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? CATEGORY_ACTIVE_STYLES[cat]
                          : 'border-[#253D63] bg-[#0B172A]/80 text-slate-300 hover:border-slate-500 hover:text-white'
                      }`}
                    >
                      <span>{cat}</span>
                      {typeof count === 'number' && (
                        <span
                          className={`rounded px-1 py-0 font-mono text-[10px] ${
                            active
                              ? 'bg-black/25 text-white'
                              : 'bg-[#162C4E] text-slate-300'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <ChipGroup
              groupKey="formation-tags"
              label="Form. Tags"
              options={formationTags}
              selected={filters.formationTags}
              activeClassName="border-sky-500 bg-sky-600 text-white shadow-sm"
              emptyAction={{
                label: 'Add formation tags (Bunch, Stack, Empty...)',
                onClick: onOpenFilterManager,
              }}
              onToggle={(val) =>
                onChange({
                  ...filters,
                  formationTags: toggleFilterValue(filters.formationTags, val),
                })
              }
            />

            <ChipGroup
              groupKey="concept-tags"
              label="Concept Tags"
              options={conceptTags}
              selected={filters.conceptTags}
              activeClassName="border-indigo-500 bg-indigo-600 text-white shadow-sm"
              emptyAction={{
                label: 'Add concept tags (Stick, Mesh, Duo...)',
                onClick: onOpenFilterManager,
              }}
              onToggle={(val) =>
                onChange({
                  ...filters,
                  conceptTags: toggleFilterValue(filters.conceptTags, val),
                })
              }
            />

            {showRun && (
              <>
                <ChipGroup
                  groupKey="run-scheme"
                  label="Run Scheme"
                  options={runSchemes}
                  selected={filters.runScheme}
                  activeClassName="border-amber-500 bg-amber-600 text-white shadow-sm"
                  onToggle={(val) =>
                    onChange({
                      ...filters,
                      runScheme: toggleFilterValue(filters.runScheme, val),
                    })
                  }
                />
                <ChipGroup
                  groupKey="run-option"
                  label="Run Option"
                  options={runOptions}
                  selected={filters.runOption}
                  activeClassName="border-teal-500 bg-teal-600 text-white shadow-sm"
                  onToggle={(val) =>
                    onChange({
                      ...filters,
                      runOption: toggleFilterValue(filters.runOption, val),
                    })
                  }
                />
              </>
            )}

            {showMotion && (
              <ChipGroup
                groupKey="motion-type"
                label="Motion Type"
                options={motionTypes}
                selected={filters.motionType}
                activeClassName="border-violet-500 bg-violet-600 text-white shadow-sm"
                onToggle={(val) =>
                  onChange({
                    ...filters,
                    motionType: toggleFilterValue(filters.motionType, val),
                  })
                }
              />
            )}

            {showPass && (
              <>
                <ChipGroup
                  groupKey="tempo"
                  label="Pass Tempo"
                  options={passTempos}
                  selected={filters.tempoBucket.filter((b) => b !== 'Run')}
                  onToggle={(val) =>
                    onChange({
                      ...filters,
                      tempoBucket: toggleFilterValue(filters.tempoBucket, val),
                    })
                  }
                />
                <ChipGroup
                  groupKey="read-filter"
                  label="Read Filter"
                  options={readFilters}
                  selected={filters.readFilter}
                  onToggle={(val) =>
                    onChange({
                      ...filters,
                      readFilter: toggleFilterValue(filters.readFilter, val),
                    })
                  }
                />
              </>
            )}

            {showStructure && (
              <ChipGroup
                groupKey="structure"
                label="Structure"
                options={routeStructures}
                selected={filters.routeStructure}
                onToggle={(val) =>
                  onChange({
                    ...filters,
                    routeStructure: toggleFilterValue(filters.routeStructure, val),
                  })
                }
              />
            )}

            {showProtection && (
              <ChipGroup
                groupKey="protection"
                label="Protection"
                options={protections}
                selected={filters.protection}
                activeClassName={
                  cats.includes('Pass Protection')
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                    : 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-sm'
                }
                onToggle={(val) =>
                  onChange({
                    ...filters,
                    protection: toggleFilterValue(filters.protection, val),
                  })
                }
              />
            )}

            <ChipGroup
              groupKey="personnel"
              label="Personnel"
              options={personnel}
              selected={filters.personnel}
              onToggle={(val) =>
                onChange({
                  ...filters,
                  personnel: toggleFilterValue(filters.personnel, val),
                })
              }
            />
            <ChipGroup
              groupKey="direction"
              label="Direction"
              options={directions}
              selected={filters.direction}
              onToggle={(val) =>
                onChange({
                  ...filters,
                  direction: toggleFilterValue(filters.direction, val),
                })
              }
            />
          </div>
        )}
      </div>
    </section>
  );
}
