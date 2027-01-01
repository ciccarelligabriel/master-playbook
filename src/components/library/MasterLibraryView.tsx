import {
  CheckSquare,
  FolderOpen,
  FolderPlus,
  Layers,
  Plus,
  Presentation,
  RotateCcw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { AddToInstallTarget } from '../../hooks/usePlaybookStore';
import type {
  BrandProfile,
  FilterOptionsConfig,
  FilterState,
  FormationTemplate,
  InstallManifest,
  PlayCategory,
  PlayDocument,
} from '../../types/playbook';
import { getPlayCategory } from '../../utils/defaults';
import {
  collectUsedCategoryValues,
  collectUsedTags,
  createEmptyFilterState,
  filterPlays,
} from '../../utils/filterPlays';
import { AddToInstallModal } from './AddToInstallModal';
import { FilterBar } from './FilterBar';
import { FilterManagerModal } from './FilterManagerModal';
import { FormationsLibraryGrid } from './FormationsLibraryGrid';
import { PlayCard } from './PlayCard';

interface MasterLibraryViewProps {
  plays: PlayDocument[];
  formations?: FormationTemplate[];
  thumbnails: Record<string, string>;
  installs: InstallManifest[];
  brands?: BrandProfile[];
  activeBrandId?: string;
  filterOptions: FilterOptionsConfig;
  isCoachView?: boolean;
  masterPlayIds?: Set<string>;
  masterFormationIds?: Set<string>;
  masterInstallIds?: Set<string>;
  hasLocalWorkspaceFolder?: boolean;
  fsSupported?: boolean;
  onSelectLocalFolder?: () => void;
  onSaveFilterOptions: (next: FilterOptionsConfig) => Promise<void>;
  onNewPlay: () => void;
  onOpenEditor: (playId: string) => void;
  onDuplicatePlay: (playId: string) => Promise<void>;
  onFlipCopyPlay: (playId: string) => Promise<void>;
  onDeletePlay: (playId: string) => Promise<void>;
  favoritePlayIds?: ReadonlySet<string>;
  onToggleFavoritePlay?: (playId: string) => void | Promise<void>;
  onNewFormation?: () => void;
  onNewPlayFromFormation?: (formation: FormationTemplate) => void;
  onEditFormation?: (formation: FormationTemplate) => void;
  onDuplicateFormation?: (formationId: string) => Promise<void>;
  onDeleteFormation?: (formationId: string) => Promise<void>;
  onImportLegacyFormationPlays?: (legacyPlays: PlayDocument[]) => Promise<void>;
  onAddPlaysToInstall: (
    playIds: string[],
    target: AddToInstallTarget,
  ) => Promise<InstallManifest | null>;
  onOpenInstall: (installId: string) => void;
}

export function MasterLibraryView({
  plays,
  formations = [],
  thumbnails,
  installs,
  brands = [],
  activeBrandId,
  filterOptions,
  isCoachView,
  masterPlayIds,
  masterFormationIds,
  masterInstallIds,
  hasLocalWorkspaceFolder,
  fsSupported,
  onSelectLocalFolder,
  onSaveFilterOptions,
  onNewPlay,
  onOpenEditor,
  onDuplicatePlay,
  onFlipCopyPlay,
  onDeletePlay,
  favoritePlayIds,
  onToggleFavoritePlay,
  onNewFormation,
  onNewPlayFromFormation,
  onEditFormation,
  onDuplicateFormation,
  onDeleteFormation,
  onImportLegacyFormationPlays,
  onAddPlaysToInstall,
  onOpenInstall,
}: MasterLibraryViewProps) {
  const [libraryTab, setLibraryTab] = useState<'plays' | 'formations'>('plays');
  const [filters, setFilters] = useState<FilterState>(() => createEmptyFilterState());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [installModalPlayIds, setInstallModalPlayIds] = useState<string[] | null>(null);
  const [pendingDeletePlay, setPendingDeletePlay] = useState<PlayDocument | null>(null);
  const [quickOpenInstallId, setQuickOpenInstallId] = useState<string>('');
  const [filterManagerOpen, setFilterManagerOpen] = useState(false);
  const [localBannerDismissed, setLocalBannerDismissed] = useState(false);

  const filteredPlays = useMemo(
    () => filterPlays(plays, filters, favoritePlayIds),
    [plays, filters, favoritePlayIds],
  );
  const favoriteCount = useMemo(
    () => plays.reduce((acc, p) => acc + (favoritePlayIds?.has(p.id) ? 1 : 0), 0),
    [plays, favoritePlayIds],
  );
  const editableInstalls = useMemo(
    () =>
      isCoachView && masterInstallIds
        ? installs.filter((inst) => !masterInstallIds.has(inst.id))
        : installs,
    [installs, isCoachView, masterInstallIds],
  );
  const usedTags = useMemo(() => collectUsedTags(plays), [plays]);
  const usedCategoryValues = useMemo(() => collectUsedCategoryValues(plays), [plays]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const categoryCounts = useMemo(() => {
    const counts: Record<PlayCategory, number> = {
      Pass: 0,
      Run: 0,
      Formation: 0,
      Motion: 0,
      'Pass Protection': 0,
    };
    for (const play of plays) {
      counts[getPlayCategory(play.metadata)] += 1;
    }
    return counts;
  }, [plays]);

  function toggleSelect(playId: string) {
    setSelectedIds((prev) =>
      prev.includes(playId) ? prev.filter((id) => id !== playId) : [...prev, playId],
    );
  }

  function selectAllFiltered() {
    setSelectedIds(filteredPlays.map((p) => p.id));
  }

  function clearSelection() {
    setSelectedIds([]);
  }

  async function confirmDelete() {
    if (!pendingDeletePlay) return;
    const id = pendingDeletePlay.id;
    setPendingDeletePlay(null);
    await onDeletePlay(id);
    setSelectedIds((prev) => prev.filter((item) => item !== id));
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#0B172A]">
      {/* Library Sub-Tabs: Plays & Concepts vs Saved Formations */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#253D63] bg-[#0F223D] px-4 py-2">
        <div
          role="tablist"
          aria-label="Master Library sections"
          className="inline-flex items-center gap-1 rounded-lg bg-[#0B172A] p-1"
        >
          <button
            id="tab-library-plays"
            role="tab"
            type="button"
            aria-selected={libraryTab === 'plays'}
            onClick={() => setLibraryTab('plays')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition ${
              libraryTab === 'plays'
                ? 'bg-[#162C4E] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-red-400" />
            <span>Plays &amp; Concepts</span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {plays.length}
            </span>
          </button>
          <button
            id="tab-library-formations"
            role="tab"
            type="button"
            aria-selected={libraryTab === 'formations'}
            onClick={() => setLibraryTab('formations')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition ${
              libraryTab === 'formations'
                ? 'bg-[#162C4E] text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5 text-sky-400" />
            <span>Saved Formations</span>
            <span className="rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {formations.length}
            </span>
          </button>
        </div>
        <span className="hidden text-[11px] text-slate-400 sm:inline">
          {libraryTab === 'formations'
            ? 'Save alignments once — loading one auto-tags personnel, strength, and tags.'
            : 'Filter and manage your concepts, runs, motions, and protections.'}
        </span>
      </div>

      {libraryTab === 'formations' ? (
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div className="mx-auto max-w-[1600px]">
            <FormationsLibraryGrid
              formations={formations}
              plays={plays}
              isCoachView={isCoachView}
              masterFormationIds={masterFormationIds}
              onNewFormation={() => onNewFormation?.()}
              onNewPlayFromFormation={(fm) => onNewPlayFromFormation?.(fm)}
              onEditFormation={(fm) => onEditFormation?.(fm)}
              onDuplicateFormation={async (id) => {
                await onDuplicateFormation?.(id);
              }}
              onDeleteFormation={async (id) => {
                await onDeleteFormation?.(id);
              }}
              onImportLegacyFormationPlays={onImportLegacyFormationPlays}
            />
          </div>
        </div>
      ) : (
      <>
      <FilterBar
        filters={filters}
        filterOptions={filterOptions}
        usedTags={usedTags}
        usedCategoryValues={usedCategoryValues}
        totalCount={plays.length}
        filteredCount={filteredPlays.length}
        favoriteCount={favoriteCount}
        categoryCounts={categoryCounts}
        onChange={setFilters}
        onClearAll={() => setFilters(createEmptyFilterState())}
        onOpenFilterManager={() => setFilterManagerOpen(true)}
      />

      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-[1600px]">
          {/* Coach View: Local Workspace Prompt */}
          {isCoachView &&
            fsSupported &&
            !hasLocalWorkspaceFolder &&
            !localBannerDismissed &&
            onSelectLocalFolder && (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-100">
                <div className="flex items-center gap-2.5">
                  <FolderOpen className="h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    <strong className="text-white">Select a Local Workspace Folder</strong>{' '}
                    to save your Installs, Brand Profiles, Custom Play Copies &amp; Slide PNGs
                    on your PC. Or skip and browse / download 16:9 PDFs anytime.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    id="btn-banner-select-local-folder"
                    type="button"
                    onClick={onSelectLocalFolder}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white transition hover:bg-amber-500"
                  >
                    Select Local Workspace Folder
                  </button>
                  <button
                    type="button"
                    aria-label="Dismiss local folder prompt"
                    onClick={() => setLocalBannerDismissed(true)}
                    className="rounded p-1 text-amber-200/70 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

          {/* Installs Quick-Open Bar */}
          {installs.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#253D63] bg-[#0F223D]/75 px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Presentation className="h-4 w-4 text-red-400" />
                <span className="font-semibold text-white">Install Decks:</span>
                <span>{installs.length} saved</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  id="select-library-open-install"
                  aria-label="Choose install deck to open"
                  value={
                    installs.some((i) => i.id === quickOpenInstallId)
                      ? quickOpenInstallId
                      : (installs[0]?.id ?? '')
                  }
                  onChange={(e) => setQuickOpenInstallId(e.target.value)}
                  className="max-w-[260px] rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                >
                  {installs.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {isCoachView && masterInstallIds?.has(inst.id) ? '[Master] ' : ''}
                      {inst.title} ({inst.slides.length} slides)
                    </option>
                  ))}
                </select>
                <button
                  id="btn-library-open-install"
                  type="button"
                  onClick={() => {
                    const targetId = installs.some((i) => i.id === quickOpenInstallId)
                      ? quickOpenInstallId
                      : installs[0]?.id;
                    if (targetId) onOpenInstall(targetId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#162C4E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E3A64]"
                >
                  <Presentation className="h-3.5 w-3.5 text-red-400" />
                  <span>Open Install</span>
                </button>
              </div>
            </div>
          )}

          {/* Bulk Selection Toolbar */}
          {selectedIds.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B91C1C]/60 bg-[#0F223D] px-4 py-2.5 shadow-lg">
              <div className="flex items-center gap-3 text-xs font-semibold text-white">
                <CheckSquare className="h-4 w-4 text-red-400" />
                <span>{selectedIds.length} selected</span>
                {filteredPlays.length > selectedIds.length && (
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    className="rounded border border-[#253D63] bg-[#0B172A] px-2.5 py-1 text-[11px] text-slate-200 hover:border-slate-400"
                  >
                    Select All Filtered ({filteredPlays.length})
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  id="btn-bulk-add-to-install"
                  type="button"
                  onClick={() => setInstallModalPlayIds(selectedIds)}
                  className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white shadow hover:bg-[#991B1B]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>Add Selected to Install</span>
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="flex items-center gap-1 rounded-lg border border-[#253D63] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </button>
              </div>
            </div>
          )}

          {/* Empty State: No plays yet */}
          {plays.length === 0 ? (
            <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/70 p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#162C4E] text-red-400">
                <Layers className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                Your Master Playbook Is Empty
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Start designing your Canadian 12-man plays. Each saved play writes a clean{' '}
                <code className="font-mono text-xs text-slate-200">.json</code> and
                crisp 2×{' '}
                <code className="font-mono text-xs text-slate-200">.png</code> directly into{' '}
                <code className="font-mono text-xs text-slate-200">/plays/</code>.
              </p>
              <button
                id="btn-empty-new-play"
                type="button"
                onClick={onNewPlay}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#991B1B]"
              >
                <Plus className="h-4 w-4" />
                <span>Draw First 12-Man Play</span>
              </button>
            </div>
          ) : filteredPlays.length === 0 ? (
            /* Empty State: Filter returned 0 plays */
            <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[#253D63] bg-[#0F223D]/70 p-8 text-center">
              <h2 className="text-lg font-bold text-white">
                {filters.favoritesOnly && favoriteCount === 0
                  ? 'No Favorite Plays Yet'
                  : 'No Plays Match Filters'}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                {filters.favoritesOnly && favoriteCount === 0
                  ? 'No favorite plays yet. Click the star icon on any play card to add it to your favorites.'
                  : 'Try clearing one or more filter categories or search keywords.'}
              </p>
              <button
                type="button"
                onClick={() => setFilters(createEmptyFilterState())}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#162C4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A64]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear All Filters</span>
              </button>
            </div>
          ) : (
            /* Responsive Play Card Grid */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredPlays.map((play) => (
                  <PlayCard
                    key={play.id}
                    play={play}
                    thumbnailUrl={thumbnails[play.id]}
                    selected={selectedSet.has(play.id)}
                    isCoachView={isCoachView}
                    isMasterPlay={masterPlayIds?.has(play.id)}
                    isFavorite={favoritePlayIds?.has(play.id) ?? false}
                    onToggleFavorite={
                      onToggleFavoritePlay ? (id) => void onToggleFavoritePlay(id) : undefined
                    }
                    onToggleSelect={toggleSelect}
                  onOpenEditor={onOpenEditor}
                  onDuplicate={(id) => void onDuplicatePlay(id)}
                  onFlipCopy={(id) => void onFlipCopyPlay(id)}
                  onAddToInstall={(id) => setInstallModalPlayIds([id])}
                  onRequestDelete={(p) => setPendingDeletePlay(p)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      </>
      )}

      {/* Add to Install Modal */}
      {installModalPlayIds && (
        <AddToInstallModal
          playCount={installModalPlayIds.length}
          installs={editableInstalls}
          brands={brands}
          activeBrandId={activeBrandId}
          topicSuggestions={filterOptions.installTopics}
          onClose={() => setInstallModalPlayIds(null)}
          onConfirm={async (target, openAfterSave) => {
            const saved = await onAddPlaysToInstall(installModalPlayIds, target);
            setSelectedIds([]);
            if (openAfterSave && saved) {
              onOpenInstall(saved.id);
            }
          }}
        />
      )}

      {/* Confirm Delete Modal */}
      {pendingDeletePlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-play-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center gap-2.5 text-red-400">
              <Trash2 className="h-5 w-5" />
              <h2 id="delete-play-title" className="text-base font-bold text-white">
                Delete Play?
              </h2>
            </div>
            <p className="text-sm text-slate-300">
              Remove <strong className="text-white">{pendingDeletePlay.metadata.name}</strong>{' '}
              and its PNG diagram from <code className="font-mono text-xs">/plays/</code>?
              This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeletePlay(null)}
                className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-delete-play"
                type="button"
                onClick={() => void confirmDelete()}
                className="rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
              >
                Delete Play
              </button>
            </div>
          </div>
        </div>
      )}
      {filterManagerOpen && (
        <FilterManagerModal
          filterOptions={filterOptions}
          onSave={onSaveFilterOptions}
          onClose={() => setFilterManagerOpen(false)}
        />
      )}
    </div>
  );
}
