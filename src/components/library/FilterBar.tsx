import { ChevronDown, ChevronUp, Filter, RotateCcw, Search, X } from 'lucide-react';
import { useState } from 'react';
import {
  ACTIVE_RUN_OPTION_FILTERS,
  DIRECTIONS,
  FORMATION_FAMILIES,
  MOTION_TYPES,
  PASS_TEMPO_BUCKETS,
  PERSONNEL_OPTIONS,
  PLAY_CATEGORIES,
  PROTECTIONS,
  READ_FILTERS,
  ROUTE_STRUCTURES,
  RUN_SCHEMES,
  TIERS,
  type FilterState,
  type PlayCategory,
} from '../../types/playbook';
import { countActiveFilters, toggleFilterValue } from '../../utils/filterPlays';

interface FilterBarProps {
  filters: FilterState;
  totalCount: number;
  filteredCount: number;
  categoryCounts?: Partial<Record<PlayCategory, number>>;
  onChange: (next: FilterState) => void;
  onClearAll: () => void;
}

const CATEGORY_ACTIVE_STYLES: Record<PlayCategory, string> = {
  Pass: 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-sm',
  Run: 'border-amber-500 bg-amber-600 text-white shadow-sm',
  Formation: 'border-sky-500 bg-sky-600 text-white shadow-sm',
  Motion: 'border-violet-500 bg-violet-600 text-white shadow-sm',
  'Pass Protection': 'border-emerald-500 bg-emerald-600 text-white shadow-sm',
};

interface ChipGroupProps<T extends string> {
  groupKey: string;
  label: string;
  options: readonly T[];
  selected: T[];
  activeClassName?: string;
  onToggle: (value: T) => void;
}

function ChipGroup<T extends string>({
  groupKey,
  label,
  options,
  selected,
  activeClassName = 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-sm',
  onToggle,
}: ChipGroupProps<T>) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-28 shrink-0 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
        {label}
      </span>
      <div className="flex flex-wrap gap-1.5">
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
      </div>
    </div>
  );
}

export function FilterBar({
  filters,
  totalCount,
  filteredCount,
  categoryCounts,
  onChange,
  onClearAll,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(true);
  const activeCount = countActiveFilters(filters);

  const cats = filters.playCategory;
  const showPass = cats.length === 0 || cats.includes('Pass');
  const showRun = cats.length === 0 || cats.includes('Run');
  const showFormation = cats.length === 0 || cats.includes('Formation');
  const showMotion = cats.length === 0 || cats.includes('Motion');
  const showStructure =
    cats.length === 0 || cats.includes('Pass') || cats.includes('Formation');
  const showProtection =
    cats.length === 0 || cats.includes('Pass') || cats.includes('Pass Protection');

  const handleToggleCategory = (cat: PlayCategory) => {
    const nextCategories = toggleFilterValue(filters.playCategory, cat);
    const nextShowPass = nextCategories.length === 0 || nextCategories.includes('Pass');
    const nextShowRun = nextCategories.length === 0 || nextCategories.includes('Run');
    const nextShowFormation =
      nextCategories.length === 0 || nextCategories.includes('Formation');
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
      formationFamily: nextShowFormation ? filters.formationFamily : [],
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
          <div className="relative min-w-[260px] flex-1 max-w-xl">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="input-library-search"
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder="Search name, formation, motion, protection, run scheme, or coaching notes..."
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
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-medium text-slate-300">
              Showing{' '}
              <strong className="font-mono text-white">{filteredCount}</strong> of{' '}
              <strong className="font-mono text-white">{totalCount}</strong> plays
            </span>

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

            {showRun && (
              <>
                <ChipGroup
                  groupKey="run-scheme"
                  label="Run Scheme"
                  options={RUN_SCHEMES}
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
                  options={ACTIVE_RUN_OPTION_FILTERS}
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

            {showFormation && (
              <ChipGroup
                groupKey="formation-family"
                label="Formation Type"
                options={FORMATION_FAMILIES}
                selected={filters.formationFamily}
                activeClassName="border-sky-500 bg-sky-600 text-white shadow-sm"
                onToggle={(val) =>
                  onChange({
                    ...filters,
                    formationFamily: toggleFilterValue(filters.formationFamily, val),
                  })
                }
              />
            )}

            {showMotion && (
              <ChipGroup
                groupKey="motion-type"
                label="Motion Type"
                options={MOTION_TYPES}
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
                  options={PASS_TEMPO_BUCKETS}
                  selected={
                    filters.tempoBucket.filter(
                      (b) => b !== 'Run',
                    ) as (typeof PASS_TEMPO_BUCKETS)[number][]
                  }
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
                  options={READ_FILTERS}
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
                options={ROUTE_STRUCTURES}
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
                options={PROTECTIONS}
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
              groupKey="tier"
              label="Tier"
              options={TIERS}
              selected={filters.tier}
              onToggle={(val) =>
                onChange({ ...filters, tier: toggleFilterValue(filters.tier, val) })
              }
            />
            <ChipGroup
              groupKey="personnel"
              label="Personnel"
              options={PERSONNEL_OPTIONS}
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
              options={DIRECTIONS}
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
