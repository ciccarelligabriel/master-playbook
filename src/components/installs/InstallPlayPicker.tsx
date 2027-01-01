import { Check, RotateCcw, Search, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PLAY_CATEGORIES,
  type PlayCategory,
  type PlayDocument,
} from '../../types/playbook';
import { getPlayCategory } from '../../utils/defaults';
import {
  getCanonicalFormationComboLabel,
  playMatchesFormation,
} from '../../utils/playbookBuilder';

export interface InstallPlayPickerFilters {
  category: PlayCategory | 'All';
  formation: string;
  tag: string;
  personnel: string;
  favoritesOnly?: boolean;
}

function filterInstallPickerPlays(
  plays: PlayDocument[],
  query: string,
  filters: InstallPlayPickerFilters,
  favoritePlayIds?: ReadonlySet<string>,
): PlayDocument[] {
  const q = query.trim().toLowerCase();
  return plays.filter((play) => {
    if (filters.favoritesOnly && (!favoritePlayIds || !favoritePlayIds.has(play.id))) {
      return false;
    }
    const m = play.metadata;
    const category = getPlayCategory(m);

    if (filters.category !== 'All' && category !== filters.category) {
      return false;
    }
    if (
      filters.formation &&
      !playMatchesFormation(play, filters.formation)
    ) {
      return false;
    }
    if (filters.personnel && m.personnel !== filters.personnel) {
      return false;
    }
    if (filters.tag) {
      const targetTag = filters.tag.toLowerCase();
      const allTags = [...(m.formationTags ?? []), ...(m.conceptTags ?? [])].map((t) =>
        t.toLowerCase(),
      );
      if (!allTags.includes(targetTag)) {
        return false;
      }
    }

    if (!q) return true;
    const haystack = [
      m.name,
      m.family,
      m.formationName,
      m.personnel,
      m.routeStructure,
      m.protection,
      m.protectionCall,
      m.runScheme ?? '',
      m.runOption ?? '',
      m.motionType ?? '',
      m.tempoBucket,
      category,
      ...(m.formationTags ?? []),
      ...(m.conceptTags ?? []),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}

function collectPickerOptions(plays: PlayDocument[], extraFormation?: string) {
  const formationsMap = new Map<string, string>();
  const addFormation = (raw?: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!formationsMap.has(key)) formationsMap.set(key, trimmed);
  };
  const tags = new Set<string>();
  const personnel = new Set<string>();
  addFormation(extraFormation);
  for (const p of plays) {
    const combo = getCanonicalFormationComboLabel(p);
    if (combo !== 'Unassigned') addFormation(combo);
    if (p.metadata.formationName?.trim()) addFormation(p.metadata.formationName);
    if (p.metadata.personnel?.trim()) personnel.add(p.metadata.personnel.trim());
    for (const t of p.metadata.formationTags ?? []) {
      if (t.trim()) tags.add(t.trim());
    }
    for (const t of p.metadata.conceptTags ?? []) {
      if (t.trim()) tags.add(t.trim());
    }
  }
  return {
    formations: Array.from(formationsMap.values()).sort((a, b) => a.localeCompare(b)),
    tags: Array.from(tags).sort((a, b) => a.localeCompare(b)),
    personnel: Array.from(personnel).sort((a, b) => a.localeCompare(b)),
  };
}

function getPlayMetaSubtitle(play: PlayDocument): string {
  const m = play.metadata;
  const cat = getPlayCategory(m);
  const parts: string[] = [cat];
  if (m.formationName) parts.push(m.formationName);
  if (m.personnel) parts.push(m.personnel);
  if (cat === 'Run' && m.runScheme) parts.push(m.runScheme);
  else if (cat === 'Motion' && m.motionType) parts.push(m.motionType);
  else if (cat === 'Pass' && m.tempoBucket) parts.push(m.tempoBucket);
  return parts.join(' · ');
}

interface FilterControlsProps {
  totalCount: number;
  matchCount: number;
  query: string;
  onQueryChange: (q: string) => void;
  filters: InstallPlayPickerFilters;
  onChangeFilters: (next: InstallPlayPickerFilters) => void;
  options: { formations: string[]; tags: string[]; personnel: string[] };
  hasFavoritesSupport?: boolean;
  compact?: boolean;
}

function PickerFilterControls({
  totalCount,
  matchCount,
  query,
  onQueryChange,
  filters,
  onChangeFilters,
  options,
  hasFavoritesSupport,
  compact,
}: FilterControlsProps) {
  const hasActiveFilter =
    Boolean(query.trim()) ||
    filters.category !== 'All' ||
    Boolean(filters.formation) ||
    Boolean(filters.tag) ||
    Boolean(filters.personnel) ||
    Boolean(filters.favoritesOnly);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search name, formation, tag, scheme, protection..."
          className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-1.5 pr-7 pl-8 text-xs text-white placeholder-slate-400 outline-none focus:border-[#B91C1C]"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1">
        {hasFavoritesSupport && (
          <button
            type="button"
            aria-pressed={Boolean(filters.favoritesOnly)}
            onClick={() =>
              onChangeFilters({ ...filters, favoritesOnly: !filters.favoritesOnly })
            }
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
              filters.favoritesOnly
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-[#253D63] bg-[#0B172A] text-amber-300/90 hover:border-amber-400/60 hover:text-amber-200'
            }`}
          >
            <Star
              className={`h-2.5 w-2.5 ${filters.favoritesOnly ? 'fill-amber-400 text-amber-400' : ''}`}
            />
            <span>Favorites</span>
          </button>
        )}
        {(['All', ...PLAY_CATEGORIES] as Array<PlayCategory | 'All'>).map((cat) => {
          const active = filters.category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onChangeFilters({ ...filters, category: cat })}
              className={`rounded border px-2 py-0.5 text-[10px] font-semibold transition ${
                active
                  ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                  : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500 hover:text-white'
              }`}
            >
              {cat === 'Pass Protection' ? 'Prot.' : cat}
            </button>
          );
        })}
      </div>

      {/* Secondary Filters */}
      <div className={`grid gap-1.5 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'}`}>
        <select
          aria-label="Filter by formation"
          value={filters.formation}
          onChange={(e) => onChangeFilters({ ...filters, formation: e.target.value })}
          className="w-full rounded-md border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-[#B91C1C]"
        >
          <option value="">All Formations</option>
          {options.formations.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by tag"
          value={filters.tag}
          onChange={(e) => onChangeFilters({ ...filters, tag: e.target.value })}
          className="w-full rounded-md border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-[#B91C1C]"
        >
          <option value="">All Tags</option>
          {options.tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by personnel"
          value={filters.personnel}
          onChange={(e) => onChangeFilters({ ...filters, personnel: e.target.value })}
          className={`w-full rounded-md border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-[#B91C1C] ${
            compact ? 'col-span-2' : ''
          }`}
        >
          <option value="">All Personnel</option>
          {options.personnel.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-400">
        <span>
          Showing <strong className="text-slate-200">{matchCount}</strong> of {totalCount}
        </span>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={() => {
              onQueryChange('');
              onChangeFilters({
                category: 'All',
                formation: '',
                tag: '',
                personnel: '',
                favoritesOnly: false,
              });
            }}
            className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:text-sky-200"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Reset filters</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface SinglePlayPickerProps {
  mode: 'single';
  plays: PlayDocument[];
  thumbnails?: Record<string, string>;
  favoritePlayIds?: ReadonlySet<string>;
  selectedPlayId: string;
  onSelectPlay: (playId: string) => void;
  label?: string;
  placeholder?: string;
  initialCategory?: PlayCategory | 'All';
}

interface MultiPlayPickerProps {
  mode: 'multi';
  plays: PlayDocument[];
  thumbnails?: Record<string, string>;
  favoritePlayIds?: ReadonlySet<string>;
  selectedPlayIds: string[];
  onChangeSelectedPlayIds: (nextIds: string[]) => void;
  maxSelection?: number;
  scheduledElsewhereMap?: Record<string, string[]>;
  initialCategory?: PlayCategory | 'All';
  initialFormation?: string;
  initialQuery?: string;
  variant?: 'inline' | 'modal';
  modalTitle?: string;
  onClose?: () => void;
  onConfirm?: (selectedIds: string[]) => void;
}

export type InstallPlayPickerProps = SinglePlayPickerProps | MultiPlayPickerProps;

export function InstallPlayPicker(props: InstallPlayPickerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState(
    props.mode === 'multi' ? (props.initialQuery ?? '') : '',
  );
  const [filters, setFilters] = useState<InstallPlayPickerFilters>({
    category: props.initialCategory ?? 'All',
    formation: props.mode === 'multi' ? (props.initialFormation ?? '') : '',
    tag: '',
    personnel: '',
  });
  const [draftMultiIds, setDraftMultiIds] = useState<string[]>(
    props.mode === 'multi' ? props.selectedPlayIds : [],
  );

  const initialFormation = props.mode === 'multi' ? props.initialFormation : undefined;
  const options = useMemo(
    () => collectPickerOptions(props.plays, initialFormation),
    [props.plays, initialFormation],
  );

  const filteredPlays = useMemo(
    () => filterInstallPickerPlays(props.plays, query, filters, props.favoritePlayIds),
    [props.plays, query, filters, props.favoritePlayIds],
  );

  if (props.mode === 'single') {
    const selectedPlay = props.plays.find((p) => p.id === props.selectedPlayId);
    const selectedThumb = selectedPlay ? props.thumbnails?.[selectedPlay.id] : undefined;

    return (
      <div>
        {props.label && (
          <span className="mb-1.5 block text-xs font-semibold text-slate-300">
            {props.label}
          </span>
        )}
        <div className="rounded-xl border border-[#253D63] bg-[#0B172A] p-2">
          {selectedPlay ? (
            <div className="flex items-center gap-2.5">
              <div className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-300/60 bg-white">
                {selectedThumb ? (
                  <img
                    src={selectedThumb}
                    alt={selectedPlay.metadata.name}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-[9px] font-bold text-slate-400">No PNG</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">
                  {selectedPlay.metadata.name}
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {getPlayMetaSubtitle(selectedPlay)}
                </div>
              </div>
            </div>
          ) : (
            <p className="px-1 py-1.5 text-[11px] text-slate-400">
              {props.placeholder ?? 'No diagram selected yet.'}
            </p>
          )}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 transition hover:border-slate-400 hover:bg-[#1E3A64]"
          >
            <Search className="h-3 w-3" />
            <span>{selectedPlay ? 'Search / Change Play' : 'Search & Select Play'}</span>
          </button>
        </div>

        {modalOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-6"
            onClick={() => setModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={props.label ?? 'Select Master Play'}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#253D63] px-4 py-3">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    {props.label ?? 'Select Play / Diagram'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Search across {props.plays.length} library items
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close play picker"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="border-b border-[#253D63] bg-[#0B172A]/50 p-3.5">
                <PickerFilterControls
                  totalCount={props.plays.length}
                  matchCount={filteredPlays.length}
                  query={query}
                  onQueryChange={setQuery}
                  filters={filters}
                  onChangeFilters={setFilters}
                  options={options}
                  hasFavoritesSupport={Boolean(props.favoritePlayIds)}
                />
              </div>

              <div className="flex-1 overflow-y-auto p-3.5">
                {filteredPlays.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#253D63] p-8 text-center text-xs text-slate-400">
                    No plays match your search or filters.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {filteredPlays.map((play) => {
                      const isSelected = play.id === props.selectedPlayId;
                      const thumb = props.thumbnails?.[play.id];
                      return (
                        <button
                          key={play.id}
                          type="button"
                          onClick={() => {
                            props.onSelectPlay(play.id);
                            setModalOpen(false);
                          }}
                          className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                            isSelected
                              ? 'border-[#B91C1C] bg-[#162C4E] ring-1 ring-[#B91C1C]'
                              : 'border-[#253D63] bg-[#0B172A]/90 hover:border-slate-400 hover:bg-[#162C4E]/80'
                          }`}
                        >
                          <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-300/60 bg-white">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={play.metadata.name}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <span className="text-[10px] font-semibold text-slate-400">
                                No PNG
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate text-xs font-bold text-white">
                                {play.metadata.name}
                              </span>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-slate-400">
                              {getPlayMetaSubtitle(play)}
                            </div>
                            {((play.metadata.formationTags?.length ?? 0) > 0 ||
                              (play.metadata.conceptTags?.length ?? 0) > 0) && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {[
                                  ...(play.metadata.formationTags ?? []),
                                  ...(play.metadata.conceptTags ?? []),
                                ]
                                  .slice(0, 3)
                                  .map((tag) => (
                                    <span
                                      key={tag}
                                      className="rounded bg-[#162C4E] px-1.5 py-0.5 text-[9px] font-semibold text-slate-300"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Multi-select mode
  const isModal = props.variant === 'modal';
  const currentSelected = isModal ? draftMultiIds : props.selectedPlayIds;
  const togglePlay = (playId: string) => {
    const exists = currentSelected.includes(playId);
    let next: string[];
    if (exists) {
      next = currentSelected.filter((id) => id !== playId);
    } else if (props.maxSelection && currentSelected.length >= props.maxSelection) {
      return;
    } else {
      next = [...currentSelected, playId];
    }
    if (isModal) {
      setDraftMultiIds(next);
    } else {
      props.onChangeSelectedPlayIds(next);
    }
  };

  const listBody = (
    <div className={isModal ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : 'space-y-1.5'}>
      {filteredPlays.length === 0 ? (
        <div
          className={`rounded-lg border border-dashed border-[#253D63] bg-[#0B172A] p-4 text-center text-xs text-slate-400 ${
            isModal ? 'sm:col-span-2' : ''
          }`}
        >
          No matching plays found.
        </div>
      ) : (
        filteredPlays.map((play) => {
          const checked = currentSelected.includes(play.id);
          const atCapacity =
            !checked &&
            props.maxSelection !== undefined &&
            currentSelected.length >= props.maxSelection;
          const thumb = props.thumbnails?.[play.id];
          const elsewhere = props.scheduledElsewhereMap?.[play.id] ?? [];

          return (
            <label
              key={play.id}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-xs transition ${
                checked
                  ? 'border-[#B91C1C] bg-[#162C4E] text-white'
                  : atCapacity
                    ? 'cursor-not-allowed border-[#253D63]/60 bg-[#0B172A]/40 text-slate-500'
                    : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={atCapacity}
                onChange={() => togglePlay(play.id)}
                className="accent-[#B91C1C]"
              />
              {isModal && (
                <div className="flex h-11 w-18 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-300/60 bg-white">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={play.metadata.name}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-[9px] font-semibold text-slate-400">No PNG</span>
                  )}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate font-semibold">{play.metadata.name}</span>
                  {elsewhere.length > 0 && (
                    <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                      {elsewhere.slice(0, 2).join(', ')}
                    </span>
                  )}
                </div>
                <div className="truncate text-[10px] text-slate-400">
                  {getPlayMetaSubtitle(play)}
                </div>
              </div>
            </label>
          );
        })
      )}
    </div>
  );

  if (isModal) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-6"
        onClick={props.onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={props.modalTitle ?? 'Add Plays'}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-[#253D63] px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-white">
                {props.modalTitle ?? 'Select Plays'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {currentSelected.length} selected
                {props.maxSelection ? ` / ${props.maxSelection} max` : ''}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close play selector"
              onClick={props.onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="border-b border-[#253D63] bg-[#0B172A]/50 p-3.5">
            <PickerFilterControls
              totalCount={props.plays.length}
              matchCount={filteredPlays.length}
              query={query}
              onQueryChange={setQuery}
              filters={filters}
              onChangeFilters={setFilters}
              options={options}
              hasFavoritesSupport={Boolean(props.favoritePlayIds)}
            />
          </div>

          <div className="flex-1 overflow-y-auto p-3.5">{listBody}</div>

          <div className="flex items-center justify-between border-t border-[#253D63] bg-[#0B172A]/70 px-4 py-3">
            <span className="text-xs text-slate-300">
              {currentSelected.length} play{currentSelected.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={props.onClose}
                className="rounded-lg border border-[#253D63] px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  props.onChangeSelectedPlayIds(draftMultiIds);
                  props.onConfirm?.(draftMultiIds);
                  props.onClose?.();
                }}
                className="rounded-lg bg-[#B91C1C] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#991B1B]"
              >
                Apply Selection
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <PickerFilterControls
        totalCount={props.plays.length}
        matchCount={filteredPlays.length}
        query={query}
        onQueryChange={setQuery}
        filters={filters}
        onChangeFilters={setFilters}
        options={options}
        hasFavoritesSupport={Boolean(props.favoritePlayIds)}
        compact
      />
      <div className="max-h-64 overflow-y-auto pr-1">{listBody}</div>
    </div>
  );
}
