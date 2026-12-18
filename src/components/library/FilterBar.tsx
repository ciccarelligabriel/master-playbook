import { ChevronDown, ChevronUp, Filter, RotateCcw, Search, X } from 'lucide-react';
import { useState } from 'react';
import {
  DIRECTIONS,
  PERSONNEL_OPTIONS,
  PROTECTIONS,
  READ_FILTERS,
  ROUTE_STRUCTURES,
  TEMPO_BUCKETS,
  TIERS,
  type FilterState,
} from '../../types/playbook';
import { countActiveFilters, toggleFilterValue } from '../../utils/filterPlays';

interface FilterBarProps {
  filters: FilterState;
  totalCount: number;
  filteredCount: number;
  onChange: (next: FilterState) => void;
  onClearAll: () => void;
}

interface ChipGroupProps<T extends string> {
  label: string;
  options: readonly T[];
  selected: T[];
  onToggle: (value: T) => void;
}

function ChipGroup<T extends string>({
  label,
  options,
  selected,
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
          return (
            <button
              key={opt}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(opt)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? 'border-[#B91C1C] bg-[#B91C1C] text-white shadow-sm'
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
  onChange,
  onClearAll,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(true);
  const activeCount = countActiveFilters(filters);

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
              placeholder="Search play name, family/concept, formation, or coaching notes..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-2 pr-9 pl-9 text-sm text-white placeholder-slate-400 outline-none transition focus:border-red-500/70 focus:ring-2 focus:ring-red-500/20"
            />
            {filters.search && (
              <button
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
                  data-testid="active-filter-badge"
                  className="rounded-full bg-[#B91C1C] px-1.5 py-0.5 font-mono text-[10px] leading-none font-bold text-white"
                >
                  {activeCount}
                </span>
              )}
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              )}
            </button>

            {activeCount > 0 && (
              <button
                id="btn-clear-all-filters"
                type="button"
                onClick={onClearAll}
                className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/40 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-900/50 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {expanded && totalCount > 0 && (
          <div className="space-y-2 rounded-xl border border-[#253D63]/80 bg-[#0B172A]/60 p-3">
            <ChipGroup
              label="Tempo / Type"
              options={TEMPO_BUCKETS}
              selected={filters.tempoBucket}
              onToggle={(val) =>
                onChange({
                  ...filters,
                  tempoBucket: toggleFilterValue(filters.tempoBucket, val),
                })
              }
            />
            <ChipGroup
              label="Tier"
              options={TIERS}
              selected={filters.tier}
              onToggle={(val) =>
                onChange({ ...filters, tier: toggleFilterValue(filters.tier, val) })
              }
            />
            <ChipGroup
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
            <ChipGroup
              label="Protection"
              options={PROTECTIONS}
              selected={filters.protection}
              onToggle={(val) =>
                onChange({
                  ...filters,
                  protection: toggleFilterValue(filters.protection, val),
                })
              }
            />
            <ChipGroup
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
            <ChipGroup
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
