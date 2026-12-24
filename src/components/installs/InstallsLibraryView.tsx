import {
  ChevronDown,
  ChevronUp,
  Filter,
  Plus,
  Presentation,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DEFAULT_INSTALL_TOPICS,
  type BrandProfile,
  type FilterOptionsConfig,
  type InstallFilterState,
  type InstallManifest,
  type PlayDocument,
} from '../../types/playbook';
import { toggleFilterValue } from '../../utils/filterPlays';
import {
  collectInstallFilterOptions,
  countActiveInstallFilters,
  createEmptyInstallFilterState,
  filterInstalls,
  resolveBrandForInstall,
} from '../../utils/installDeck';
import { InstallCard } from './InstallCard';
import { InstallLabelsModal, type InstallLabelsFormValue } from './InstallLabelsModal';

interface InstallsLibraryViewProps {
  installs: InstallManifest[];
  brands: BrandProfile[];
  masterBrands?: BrandProfile[];
  isCoachView?: boolean;
  masterInstallIds?: Set<string>;
  activeBrandId?: string;
  brandLogos: Record<string, string>;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  filterOptions: FilterOptionsConfig;
  onSaveFilterOptions: (next: FilterOptionsConfig) => Promise<void>;
  onOpenInstall: (installId: string) => void;
  onCreateInstall: (opts: {
    title: string;
    teamLevel: string;
    brandId?: string;
    teamLabels?: string[];
    topics?: string[];
  }) => Promise<InstallManifest>;
  onSaveInstall: (manifest: InstallManifest) => Promise<InstallManifest>;
  onDuplicateInstall: (installId: string) => Promise<InstallManifest | null>;
  onDeleteInstall: (installId: string) => Promise<void>;
}

type InstallSortKey = 'updated' | 'title' | 'date';

export function InstallsLibraryView({
  installs,
  brands,
  masterBrands = [],
  isCoachView,
  masterInstallIds,
  activeBrandId,
  brandLogos,
  playsById,
  thumbnails,
  filterOptions,
  onSaveFilterOptions,
  onOpenInstall,
  onCreateInstall,
  onSaveInstall,
  onDuplicateInstall,
  onDeleteInstall,
}: InstallsLibraryViewProps) {
  const [filters, setFilters] = useState<InstallFilterState>(() =>
    createEmptyInstallFilterState(),
  );
  const [sourceFilter, setSourceFilter] = useState<'all' | 'master' | 'local'>('all');
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [sortBy, setSortBy] = useState<InstallSortKey>('updated');

  const [createOpen, setCreateOpen] = useState(false);
  const [createSeasonDate, setCreateSeasonDate] = useState('');
  const [editingInstall, setEditingInstall] = useState<InstallManifest | null>(null);
  const [pendingDelete, setPendingDelete] = useState<InstallManifest | null>(null);
  const [manageLabelsOpen, setManageLabelsOpen] = useState(false);
  const [manageTab, setManageTab] = useState<'installTopics' | 'installTeams'>(
    'installTopics',
  );
  const [newLabelInput, setNewLabelInput] = useState('');

  const lookupBrands = useMemo(() => {
    const seen = new Set(brands.map((b) => b.id));
    const extras = masterBrands.filter((b) => !seen.has(b.id));
    return extras.length > 0 ? [...brands, ...extras] : brands;
  }, [brands, masterBrands]);

  const availableOptions = useMemo(
    () =>
      collectInstallFilterOptions(
        installs,
        lookupBrands,
        filterOptions.installTeams,
        filterOptions.installTopics,
      ),
    [installs, lookupBrands, filterOptions.installTeams, filterOptions.installTopics],
  );

  const filteredInstalls = useMemo(() => {
    const bySource =
      isCoachView && sourceFilter !== 'all'
        ? installs.filter((inst) => {
            const isMaster = Boolean(masterInstallIds?.has(inst.id));
            return sourceFilter === 'master' ? isMaster : !isMaster;
          })
        : installs;
    const matched = filterInstalls(bySource, filters, lookupBrands);
    return [...matched].sort((a, b) => {
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title, undefined, {
          numeric: true,
          sensitivity: 'base',
        });
      }
      if (sortBy === 'date') {
        return b.seasonDate.localeCompare(a.seasonDate);
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [installs, filters, lookupBrands, sortBy, isCoachView, sourceFilter, masterInstallIds]);

  const activeCount =
    countActiveInstallFilters(filters) + (isCoachView && sourceFilter !== 'all' ? 1 : 0);
  const defaultBrandId = activeBrandId ?? brands[0]?.id ?? 'default-studio';

  async function handleConfirmCreate(value: InstallLabelsFormValue) {
    const created = await onCreateInstall({
      title: value.title,
      teamLevel: value.teamLevel,
      brandId: value.brandId,
      teamLabels: value.teamLabels,
      topics: value.topics,
    });
    onOpenInstall(created.id);
  }

  async function handleConfirmEditLabels(value: InstallLabelsFormValue) {
    if (!editingInstall) return;
    await onSaveInstall({
      ...editingInstall,
      title: value.title,
      brandId: value.brandId,
      teamLevel: value.teamLevel,
      seasonDate: value.seasonDate,
      teamLabels: value.teamLabels,
      topics: value.topics,
    });
    setEditingInstall(null);
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    setPendingDelete(null);
    await onDeleteInstall(id);
  }

  async function handleAddManagedLabel(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newLabelInput.trim();
    if (!trimmed) return;
    const list = filterOptions[manageTab];
    if (!list.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      await onSaveFilterOptions({
        ...filterOptions,
        [manageTab]: [...list, trimmed],
      });
    }
    setNewLabelInput('');
  }

  async function handleRemoveManagedLabel(item: string) {
    await onSaveFilterOptions({
      ...filterOptions,
      [manageTab]: filterOptions[manageTab].filter((entry) => entry !== item),
    });
  }

  async function handleResetManagedTopics() {
    await onSaveFilterOptions({
      ...filterOptions,
      installTopics: [...DEFAULT_INSTALL_TOPICS],
    });
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#0B172A]">
      {/* Filter & Controls Bar */}
      <section
        aria-label="Installs Library Search and Filters"
        className="border-b border-[#253D63] bg-[#0F223D]/95 px-4 py-3.5 shadow-sm"
      >
        <div className="mx-auto max-w-[1600px] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative min-w-[260px] max-w-xl flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="input-install-library-search"
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search install title, team, topic, or slide headings..."
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-2 pr-9 pl-9 text-sm text-white placeholder-slate-400 outline-none transition focus:border-red-500/70 focus:ring-2 focus:ring-red-500/20"
              />
              {filters.search && (
                <button
                  type="button"
                  aria-label="Clear install search"
                  onClick={() => setFilters({ ...filters, search: '' })}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-300">
                Showing{' '}
                <strong className="font-mono text-white">{filteredInstalls.length}</strong>{' '}
                of <strong className="font-mono text-white">{installs.length}</strong>{' '}
                installs
              </span>

              {isCoachView && installs.length > 0 && (
                <div
                  role="group"
                  aria-label="Filter installs by source"
                  className="inline-flex items-center rounded-lg border border-[#253D63] bg-[#0B172A] p-0.5 text-[11px] font-semibold"
                >
                  {(['all', 'master', 'local'] as const).map((option) => (
                    <button
                      key={option}
                      id={`btn-install-source-${option}`}
                      type="button"
                      aria-pressed={sourceFilter === option}
                      onClick={() => setSourceFilter(option)}
                      className={`rounded-md px-2.5 py-1 capitalize transition ${
                        sourceFilter === option
                          ? option === 'master'
                            ? 'bg-sky-600 text-white'
                            : option === 'local'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#162C4E] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}

              <select
                id="select-install-sort"
                aria-label="Sort installs"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as InstallSortKey)}
                className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 outline-none focus:border-red-500"
              >
                <option value="updated">Recently Updated</option>
                <option value="title">Title (A–Z)</option>
                <option value="date">Season Date</option>
              </select>

              <button
                id="btn-manage-install-labels"
                type="button"
                onClick={() => setManageLabelsOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                <span>Manage Labels</span>
              </button>

              <button
                id="btn-toggle-install-filters"
                type="button"
                onClick={() => setFiltersExpanded((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
              >
                <Filter className="h-3.5 w-3.5 text-red-400" />
                <span>Filters</span>
                {activeCount > 0 && (
                  <span className="rounded-full bg-[#B91C1C] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    {activeCount}
                  </span>
                )}
                {filtersExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {activeCount > 0 && (
                <button
                  id="btn-clear-install-filters"
                  type="button"
                  onClick={() => {
                    setFilters(createEmptyInstallFilterState());
                    setSourceFilter('all');
                  }}
                  className="flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/50 px-2.5 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-900/50 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Clear All</span>
                </button>
              )}

              <button
                id="btn-library-new-install"
                type="button"
                onClick={() => {
                  setCreateSeasonDate(new Date().toISOString().slice(0, 10));
                  setCreateOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-[#991B1B]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Install</span>
              </button>
            </div>
          </div>

          {filtersExpanded && installs.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#253D63]/80 bg-[#0B172A]/60 p-3">
              {/* Team Filter Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-20 shrink-0 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Team
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableOptions.teams.map((team) => {
                    const active = filters.teams.includes(team);
                    return (
                      <button
                        key={team}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setFilters({
                            ...filters,
                            teams: toggleFilterValue(filters.teams, team),
                          })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                            : 'border-[#253D63] bg-[#0B172A]/80 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        {team}
                      </button>
                    );
                  })}
                  {availableOptions.teams.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setManageTab('installTeams');
                        setManageLabelsOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#253D63] px-2.5 py-1 text-[11px] text-slate-400 hover:border-slate-400 hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add team label</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Topic Filter Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-20 shrink-0 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Topic
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {availableOptions.topics.map((topic) => {
                    const active = filters.topics.includes(topic);
                    return (
                      <button
                        key={topic}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setFilters({
                            ...filters,
                            topics: toggleFilterValue(filters.topics, topic),
                          })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-amber-500 bg-amber-600 text-white shadow-sm'
                            : 'border-[#253D63] bg-[#0B172A]/80 text-slate-300 hover:border-slate-500 hover:text-white'
                        }`}
                      >
                        {topic}
                      </button>
                    );
                  })}
                  {availableOptions.topics.length === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setManageTab('installTopics');
                        setManageLabelsOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-dashed border-[#253D63] px-2.5 py-1 text-[11px] text-slate-400 hover:border-slate-400 hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add topic</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-[1600px]">
          {installs.length === 0 ? (
            <div className="mx-auto mt-12 max-w-lg rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/70 p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#162C4E] text-red-400">
                <Presentation className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                Your Installs Library Is Empty
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Create branded 16:9 install decks and organize them by team and topic
                (Formations &amp; Motions, Run Game, Pass Game, Pass Protection, and more).
              </p>
              <button
                id="btn-empty-new-install"
                type="button"
                onClick={() => {
                  setCreateSeasonDate(new Date().toISOString().slice(0, 10));
                  setCreateOpen(true);
                }}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#991B1B]"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Install Deck</span>
              </button>
            </div>
          ) : filteredInstalls.length === 0 ? (
            <div className="mx-auto mt-12 max-w-md rounded-2xl border border-[#253D63] bg-[#0F223D]/70 p-8 text-center">
              <h2 className="text-lg font-bold text-white">No Installs Match Filters</h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Try clearing your search or team/topic filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilters(createEmptyInstallFilterState());
                  setSourceFilter('all');
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#162C4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A64]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear All Filters</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredInstalls.map((inst) => {
                const isMasterInstall = Boolean(masterInstallIds?.has(inst.id));
                const brand = resolveBrandForInstall(
                  {
                    schemaVersion: 1,
                    activeBrandId: defaultBrandId,
                    brands: lookupBrands,
                    editorDefaults: {
                      gridSnap: true,
                      snapStepYards: 0.5,
                      fieldView: 'open',
                      ballPlacement: 'middle',
                    },
                    updatedAt: '',
                  },
                  inst.brandId,
                );
                return (
                  <InstallCard
                    key={inst.id}
                    install={inst}
                    brand={brand}
                    brandLogoUrl={brandLogos[brand.id]}
                    playsById={playsById}
                    thumbnails={thumbnails}
                    isCoachView={isCoachView}
                    isMasterInstall={isMasterInstall}
                    onOpen={onOpenInstall}
                    onEditLabels={(target) => {
                      if (isCoachView && masterInstallIds?.has(target.id)) return;
                      setEditingInstall(target);
                    }}
                    onDuplicate={(id) => void onDuplicateInstall(id)}
                    onRequestDelete={(target) => {
                      if (isCoachView && masterInstallIds?.has(target.id)) return;
                      setPendingDelete(target);
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Create New Install Modal */}
      {createOpen && (
        <InstallLabelsModal
          mode="create"
          brands={brands}
          initialValue={{
            title: '',
            brandId: defaultBrandId,
            teamLevel: 'Varsity',
            seasonDate: createSeasonDate,
            teamLabels: [],
            topics: [],
          }}
          availableTeams={availableOptions.teams}
          availableTopics={availableOptions.topics}
          filterOptions={filterOptions}
          onSaveFilterOptions={onSaveFilterOptions}
          onSubmit={handleConfirmCreate}
          onClose={() => setCreateOpen(false)}
        />
      )}

      {/* Edit Install Labels Modal */}
      {editingInstall && (
        <InstallLabelsModal
          mode="edit"
          brands={brands}
          initialValue={{
            title: editingInstall.title,
            brandId: editingInstall.brandId,
            teamLevel: editingInstall.teamLevel,
            seasonDate: editingInstall.seasonDate,
            teamLabels: editingInstall.teamLabels ?? [],
            topics: editingInstall.topics ?? [],
          }}
          availableTeams={availableOptions.teams}
          availableTopics={availableOptions.topics}
          filterOptions={filterOptions}
          onSaveFilterOptions={onSaveFilterOptions}
          onSubmit={handleConfirmEditLabels}
          onClose={() => setEditingInstall(null)}
        />
      )}

      {/* Manage Install Team & Topic Labels Modal */}
      {manageLabelsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-install-labels-title"
            className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#253D63] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-sky-400" />
                <h2
                  id="manage-install-labels-title"
                  className="text-sm font-bold text-white"
                >
                  Manage Install Labels
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close label manager"
                onClick={() => setManageLabelsOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5">
              <div className="flex items-center gap-1 rounded-lg bg-[#0B172A] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setManageTab('installTopics');
                    setNewLabelInput('');
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                    manageTab === 'installTopics'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Topics ({filterOptions.installTopics.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setManageTab('installTeams');
                    setNewLabelInput('');
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                    manageTab === 'installTeams'
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Teams ({filterOptions.installTeams.length})
                </button>
              </div>

              <form onSubmit={(e) => void handleAddManagedLabel(e)} className="flex gap-2">
                <input
                  type="text"
                  value={newLabelInput}
                  onChange={(e) => setNewLabelInput(e.target.value)}
                  placeholder={
                    manageTab === 'installTopics'
                      ? 'e.g., 2-Minute Drill, Short Yardage'
                      : 'e.g., Barons, U18, Junior'
                  }
                  className="min-w-0 flex-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-red-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </form>

              <div className="max-h-56 overflow-y-auto rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
                {filterOptions[manageTab].length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No saved labels yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {filterOptions[manageTab].map((item) => (
                      <span
                        key={item}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#253D63] bg-[#162C4E] px-2 py-1 text-xs font-medium text-white"
                      >
                        <span>{item}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${item}`}
                          onClick={() => void handleRemoveManagedLabel(item)}
                          className="rounded p-0.5 text-slate-400 hover:bg-red-900/50 hover:text-red-200"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                {manageTab === 'installTopics' ? (
                  <button
                    type="button"
                    onClick={() => void handleResetManagedTopics()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset default topics</span>
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setManageLabelsOpen(false)}
                  className="rounded-lg bg-[#162C4E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A64]"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-install-lib-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <div className="mb-3 flex items-center gap-2 text-red-400">
              <Trash2 className="h-5 w-5" />
              <h2 id="delete-install-lib-title" className="text-base font-bold text-white">
                Delete Install Deck?
              </h2>
            </div>
            <p className="text-sm text-slate-300">
              Remove <strong className="text-white">{pendingDelete.title}</strong> from{' '}
              <code className="font-mono text-xs">/installs/</code>? Your plays in{' '}
              <code className="font-mono text-xs">/plays/</code> will not be deleted.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#991B1B]"
              >
                Delete Deck
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
