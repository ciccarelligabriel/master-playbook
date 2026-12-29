import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  FileDown,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  Plus,
  Presentation,
  RefreshCw,
  Save,
  Scissors,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PLAYBOOK_BUCKET_CATEGORIES,
  type BrandProfile,
  type FormationTemplate,
  type InstallManifest,
  type PlayDocument,
  type PlaybookBucketCategory,
  type PlaybookConfig,
  type PlaybookGroupSlideTemplate,
  type PlaybookPlan,
} from '../../types/playbook';
import { getPlayCategory } from '../../utils/defaults';
import { exportPlaybookToPdf } from '../../utils/exportPlaybookPdf';
import { resolveBrandForInstall } from '../../utils/installDeck';
import {
  PLAYBOOK_SLIDE_TEMPLATES,
  addFormationDiagramsToPlaybook,
  addPhaseToPlaybook,
  addSectionToPhase,
  applyGatheredConceptsToPlaybook,
  buildFormationConceptMatrix,
  collectAvailableFormations,
  collectUnlockedCombinedFormations,
  countUnsyncedPlaysForGroup,
  describeGroupSlidePlan,
  generateInstallManifestFromPhase,
  generateInstallManifestFromPlaybook,
  generatePreviewSlidesForSection,
  getCanonicalFormationComboLabel,
  getPlaybookStats,
  getPrimaryFormationLabel,
  inferCategoryForSectionName,
  isCombinedFormationLabel,
  isFormationRowUnlockedBySelection,
  movePlayBetweenSections,
  playMatchesFormationRow,
  removePhaseFromPlaybook,
  removePlayFromPlaybookSection,
  removeSectionFromPhase,
  reorderPhaseSections,
  reorderPlaybookPhases,
  reorderPlaysInSection,
  setPlaybookSelectedFormations,
  setPlaysInPlaybookSection,
  setSectionNotes,
  setSectionSlideTemplate,
  splitSectionToMatchSlideTemplate,
  syncConceptGroupFromLibrary,
  togglePlaybookFormation,
  type ApplyGatheredConceptsOptions,
  type PlaybookStarterPreset,
} from '../../utils/playbookBuilder';
import { InstallPlayPicker } from '../installs/InstallPlayPicker';
import { ScaledSlidePreview } from '../installs/ScaledSlidePreview';
import { GatherConceptsModal } from './GatherConceptsModal';

interface PlaybookBuilderViewProps {
  playbooks: PlaybookPlan[];
  plays: PlayDocument[];
  formations?: FormationTemplate[];
  thumbnails: Record<string, string>;
  installs: InstallManifest[];
  config: PlaybookConfig | null;
  brandLogos: Record<string, string>;
  onSavePlaybook: (
    plan: PlaybookPlan,
    options?: { silent?: boolean },
  ) => Promise<PlaybookPlan>;
  onCreatePlaybook: (opts: {
    title: string;
    season: string;
    teamLevel: string;
    brandId?: string;
    selectedFormations?: string[];
    starterPreset?: PlaybookStarterPreset;
    phaseCount?: number;
  }) => Promise<PlaybookPlan>;
  onDuplicatePlaybook: (playbookId: string) => Promise<PlaybookPlan | null>;
  onDeletePlaybook: (playbookId: string) => Promise<void>;
  onSaveInstall: (
    manifest: InstallManifest,
    options?: { silent?: boolean },
  ) => Promise<InstallManifest>;
  onOpenInstall: (installId: string) => void;
  onOpenPlayInEditor: (playId: string) => void;
  isCoachView?: boolean;
  masterPlaybookIds?: Set<string>;
  masterBrands?: BrandProfile[];
  hasLocalWorkspaceFolder?: boolean;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const BUCKET_CATEGORY_DOT: Record<PlaybookBucketCategory, string> = {
  Package: 'bg-amber-400',
  Formations: 'bg-sky-400',
  Run: 'bg-emerald-400',
  Pass: 'bg-indigo-400',
  'RPO / Screen': 'bg-cyan-400',
  Motion: 'bg-fuchsia-400',
  Protection: 'bg-slate-400',
  Situational: 'bg-rose-400',
};

export function PlaybookBuilderView({
  playbooks,
  plays,
  formations: savedFormations = [],
  thumbnails,
  installs,
  config,
  brandLogos,
  onSavePlaybook,
  onCreatePlaybook,
  onDuplicatePlaybook,
  onDeletePlaybook,
  onSaveInstall,
  onOpenInstall,
  onOpenPlayInEditor,
  isCoachView,
  masterPlaybookIds,
  masterBrands = [],
  hasLocalWorkspaceFolder,
  onNotify,
}: PlaybookBuilderViewProps) {
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string | null>(null);
  const [librarySearch, setLibrarySearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'master' | 'local'>('all');
  const [duplicatingMaster, setDuplicatingMaster] = useState(false);

  // New Playbook modal state
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSeason, setNewSeason] = useState(() => `${new Date().getFullYear()} Season`);
  const [newLevel, setNewLevel] = useState('Varsity');
  const [newBrandId, setNewBrandId] = useState(
    config?.activeBrandId ?? 'default-studio',
  );
  const [newFormations, setNewFormations] = useState<string[]>([]);
  const [newFormationInput, setNewFormationInput] = useState('');
  const [newStarterPreset, setNewStarterPreset] =
    useState<PlaybookStarterPreset>('concept-starter');

  const sourcePlan = useMemo(
    () =>
      selectedPlaybookId
        ? (playbooks.find((p) => p.id === selectedPlaybookId) ?? null)
        : null,
    [playbooks, selectedPlaybookId],
  );

  const sourceKey = sourcePlan ? `${sourcePlan.id}:${sourcePlan.updatedAt}` : 'none';
  const [lastSyncKey, setLastSyncKey] = useState(sourceKey);
  const [draft, setDraft] = useState<PlaybookPlan | null>(() =>
    sourcePlan ? structuredClone(sourcePlan) : null,
  );
  const [activePhaseId, setActivePhaseId] = useState<string | null>(
    () => sourcePlan?.phases[0]?.id ?? null,
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  // View toggles
  const [viewMode, setViewMode] = useState<'builder' | 'matrix'>('builder');
  const [bucketViewMode, setBucketViewMode] = useState<'concepts' | 'formations'>(
    'concepts',
  );
  const [matrixSubView, setMatrixSubView] = useState<'grid' | 'board'>('grid');
  const [matrixGranularity, setMatrixGranularity] = useState<'groups' | 'buckets'>(
    'groups',
  );
  const [matrixBucketFilter, setMatrixBucketFilter] = useState<string>('all');
  const [matrixHideEmptyGroups, setMatrixHideEmptyGroups] = useState(false);

  // Inline editors / modals
  const [manageFormationsOpen, setManageFormationsOpen] = useState(false);
  const [formationSearch, setFormationSearch] = useState('');
  const [customFormationDraft, setCustomFormationDraft] = useState('');
  const [gatherModalOpen, setGatherModalOpen] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [newSectionTemplate, setNewSectionTemplate] =
    useState<PlaybookGroupSlideTemplate>('auto');
  const [addingSection, setAddingSection] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    phaseId: string;
    sectionId: string;
    sectionName: string;
    initialFormation?: string;
    initialQuery?: string;
    maxSelection?: number;
  } | null>(null);
  const [slidePreviewTarget, setSlidePreviewTarget] = useState<{
    phaseId: string;
    sectionId: string;
    slideIndex: number;
  } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  if (sourceKey !== lastSyncKey) {
    setLastSyncKey(sourceKey);
    if (!sourcePlan) {
      setDraft(null);
      setActivePhaseId(null);
    } else {
      setDraft(structuredClone(sourcePlan));
      setActivePhaseId((prev) =>
        prev && sourcePlan.phases.some((p) => p.id === prev)
          ? prev
          : (sourcePlan.phases[0]?.id ?? null),
      );
    }
    setDirty(false);
    setManageFormationsOpen(false);
    setMatrixBucketFilter('all');
  }

  const playsById = useMemo(() => {
    const map: Record<string, PlayDocument> = {};
    for (const p of plays) {
      map[p.id] = p;
    }
    return map;
  }, [plays]);

  const availableFormations = useMemo(
    () => collectAvailableFormations(plays, config, savedFormations),
    [plays, config, savedFormations],
  );

  const filteredFormationOptions = useMemo(() => {
    const q = formationSearch.trim().toLowerCase();
    if (!q) return availableFormations;
    return availableFormations.filter((f) => f.label.toLowerCase().includes(q));
  }, [availableFormations, formationSearch]);

  const brands: BrandProfile[] = useMemo(() => config?.brands ?? [], [config?.brands]);
  const lookupBrands: BrandProfile[] = useMemo(() => {
    const seen = new Set(brands.map((b) => b.id));
    const extras = masterBrands.filter((b) => !seen.has(b.id));
    return extras.length > 0 ? [...brands, ...extras] : brands;
  }, [brands, masterBrands]);

  const resolveDisplayBrand = (brandId?: string): BrandProfile =>
    resolveBrandForInstall(
      config
        ? { ...config, brands: lookupBrands }
        : lookupBrands.length > 0
          ? {
              schemaVersion: 1,
              activeBrandId: lookupBrands[0].id,
              brands: lookupBrands,
              editorDefaults: {
                gridSnap: true,
                snapStepYards: 0.5,
                fieldView: 'open',
                ballPlacement: 'middle',
              },
              updatedAt: '',
            }
          : null,
      brandId,
    );

  const isViewingMasterPlaybook = Boolean(
    isCoachView && sourcePlan && masterPlaybookIds?.has(sourcePlan.id),
  );

  const filteredPlaybooks = useMemo(() => {
    const bySource =
      isCoachView && sourceFilter !== 'all'
        ? playbooks.filter((pb) => {
            const isMaster = Boolean(masterPlaybookIds?.has(pb.id));
            return sourceFilter === 'master' ? isMaster : !isMaster;
          })
        : playbooks;
    const q = librarySearch.trim().toLowerCase();
    if (!q) return bySource;
    return bySource.filter(
      (pb) =>
        pb.title.toLowerCase().includes(q) ||
        pb.season.toLowerCase().includes(q) ||
        pb.teamLevel.toLowerCase().includes(q) ||
        (pb.selectedFormations ?? []).some((f) => f.toLowerCase().includes(q)) ||
        pb.phases.some((b) => b.name.toLowerCase().includes(q)),
    );
  }, [isCoachView, sourceFilter, masterPlaybookIds, librarySearch, playbooks]);

  const mutateDraft = (updater: (prev: PlaybookPlan) => PlaybookPlan) => {
    if (isViewingMasterPlaybook) return;
    setDraft((prev) => (prev ? updater(prev) : null));
    setDirty(true);
  };

  const handleSave = async () => {
    if (!draft || isViewingMasterPlaybook) return;
    setSaving(true);
    try {
      const saved = await onSavePlaybook(draft);
      setLastSyncKey(`${saved.id}:${saved.updatedAt}`);
      setDirty(false);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save playbook.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateMasterToEdit = async () => {
    if (!draft) return;
    setDuplicatingMaster(true);
    try {
      const copy = await onDuplicatePlaybook(draft.id);
      if (copy) {
        setSelectedPlaybookId(copy.id);
        setActivePhaseId(copy.phases[0]?.id ?? null);
      }
    } finally {
      setDuplicatingMaster(false);
    }
  };

  const toggleNewModalFormation = (label: string) => {
    const key = label.trim().toLowerCase();
    setNewFormations((prev) =>
      prev.some((f) => f.toLowerCase() === key)
        ? prev.filter((f) => f.toLowerCase() !== key)
        : [...prev, label.trim()],
    );
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    try {
      const created = await onCreatePlaybook({
        title,
        season: newSeason.trim() || `${new Date().getFullYear()} Season`,
        teamLevel: newLevel.trim() || 'Varsity',
        brandId: newBrandId || config?.activeBrandId,
        selectedFormations: newFormations,
        starterPreset: newStarterPreset,
      });
      setNewModalOpen(false);
      setNewTitle('');
      setNewFormations([]);
      setNewFormationInput('');
      setSelectedPlaybookId(created.id);
      setActivePhaseId(created.phases[0]?.id ?? null);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to create playbook.');
    }
  };

  const handleApplyGathered = (
    opts: ApplyGatheredConceptsOptions,
    nextFormations?: string[],
  ) => {
    if (!draft || isViewingMasterPlaybook) return;
    let working = nextFormations
      ? setPlaybookSelectedFormations(draft, nextFormations)
      : draft;
    const result = applyGatheredConceptsToPlaybook(working, opts);
    working = result.plan;
    setDraft(working);
    setDirty(true);

    if (result.createdBucketIds.length > 0) {
      setActivePhaseId(result.createdBucketIds[0]);
      setViewMode('builder');
    } else if (opts.mode === 'into-bucket-grouped' || opts.mode === 'into-bucket-combined') {
      setActivePhaseId(opts.targetBucketId);
      setViewMode('builder');
    }

    onNotify(
      result.addedPlayCount > 0 ? 'success' : 'info',
      result.addedPlayCount > 0
        ? `Gathered ${result.addedPlayCount} play variation${result.addedPlayCount === 1 ? '' : 's'} into your concept bucket.`
        : 'All selected plays were already in that bucket.',
    );
  };

  const handleAddFormationDiagrams = () => {
    if (!draft || isViewingMasterPlaybook) return;
    const result = addFormationDiagramsToPlaybook(draft, plays);
    if (result.addedCount === 0 && !result.bucketId) {
      onNotify(
        'info',
        'No matching Formation-category diagrams found for your selected formations.',
      );
      return;
    }
    setDraft(result.plan);
    if (result.addedCount > 0) setDirty(true);
    if (result.bucketId) setActivePhaseId(result.bucketId);
    onNotify(
      result.addedCount > 0 ? 'success' : 'info',
      result.addedCount > 0
        ? `Added ${result.addedCount} formation diagram${result.addedCount === 1 ? '' : 's'} to Base Formations.`
        : 'All matching formation diagrams are already in the playbook.',
    );
  };

  const handleGeneratePhaseDeck = async (phaseId: string, openAfter: boolean) => {
    if (!draft || isViewingMasterPlaybook) return;
    const phase = draft.phases.find((p) => p.id === phaseId);
    if (!phase) return;
    const existing = phase.linkedInstallId
      ? installs.find((i) => i.id === phase.linkedInstallId)
      : undefined;

    const manifest = generateInstallManifestFromPhase({
      plan: draft,
      phase,
      playsById,
      existingManifest: existing,
    });

    if (manifest.slides.length <= 1) {
      onNotify('info', `Add at least one play to "${phase.name}" before generating a deck.`);
      return;
    }

    try {
      const savedInstall = await onSaveInstall(manifest, { silent: true });
      const nextPlan: PlaybookPlan = {
        ...draft,
        phases: draft.phases.map((p) =>
          p.id === phaseId ? { ...p, linkedInstallId: savedInstall.id } : p,
        ),
      };
      const savedPlan = await onSavePlaybook(nextPlan, { silent: true });
      setDraft(structuredClone(savedPlan));
      setLastSyncKey(`${savedPlan.id}:${savedPlan.updatedAt}`);
      setDirty(false);
      onNotify(
        'success',
        `${existing ? 'Synced' : 'Generated'} deck "${savedInstall.title}" (${savedInstall.slides.length} slides).`,
      );
      if (openAfter) {
        onOpenInstall(savedInstall.id);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to generate deck.');
    }
  };

  const handleGenerateFullDeck = async () => {
    if (!draft || isViewingMasterPlaybook) return;
    const existing = draft.fullPlaybookInstallId
      ? installs.find((i) => i.id === draft.fullPlaybookInstallId)
      : undefined;
    const manifest = generateInstallManifestFromPlaybook({
      plan: draft,
      playsById,
      existingManifest: existing,
    });
    if (manifest.slides.length <= 1) {
      onNotify('info', 'Add at least one play before generating the full playbook deck.');
      return;
    }
    try {
      const savedInstall = await onSaveInstall(manifest, { silent: true });
      const nextPlan: PlaybookPlan = {
        ...draft,
        fullPlaybookInstallId: savedInstall.id,
      };
      const savedPlan = await onSavePlaybook(nextPlan, { silent: true });
      setDraft(structuredClone(savedPlan));
      setLastSyncKey(`${savedPlan.id}:${savedPlan.updatedAt}`);
      setDirty(false);
      onNotify(
        'success',
        `${existing ? 'Synced' : 'Generated'} full playbook deck (${savedInstall.slides.length} slides).`,
      );
      onOpenInstall(savedInstall.id);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to generate full deck.');
    }
  };

  const handleExportPdf = async (includePlayCards: boolean) => {
    if (!draft) return;
    const brand = resolveDisplayBrand(draft.brandId);
    setExportingPdf(true);
    setPdfProgress('Preparing PDF...');
    try {
      const result = await exportPlaybookToPdf({
        plan: draft,
        brand,
        brandLogoUrl: brandLogos[brand.id],
        playsById,
        thumbnails,
        includePlayCards,
        onProgress: (_cur, _total, label) => setPdfProgress(label),
      });
      onNotify(
        'success',
        `Exported "${result.fileName}" (${result.pageCount} page${result.pageCount === 1 ? '' : 's'}).`,
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to export playbook PDF.');
    } finally {
      setExportingPdf(false);
      setPdfProgress('');
    }
  };

  // =========================================================================
  // Playbooks Library Landing View
  // =========================================================================
  if (!draft) {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto bg-[#0B172A] p-4 sm:p-6">
        <div className="mx-auto w-full max-w-6xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white uppercase">
                Playbooks
              </h2>
              <p className="text-xs text-slate-400">
                Organize playbooks by team formations and concept buckets. Gather variations
                like Stretch, Jet, and Toss across your formations, review coverage in the
                matrix, and export decks or PDF binders.
              </p>
            </div>
            <button
              id="btn-new-playbook"
              type="button"
              onClick={() => {
                setNewBrandId(config?.activeBrandId ?? 'default-studio');
                setNewFormations([]);
                setNewFormationInput('');
                setNewStarterPreset('concept-starter');
                setNewModalOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white shadow transition hover:bg-[#991B1B]"
            >
              <Plus className="h-4 w-4" />
              <span>New Playbook</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search playbooks by title, formation, bucket, or season..."
                className="w-full rounded-xl border border-[#253D63] bg-[#0F223D] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-400 outline-none focus:border-[#B91C1C]"
              />
            </div>

            {isCoachView && playbooks.length > 0 && (
              <div
                role="group"
                aria-label="Filter playbooks by source"
                className="inline-flex items-center rounded-lg border border-[#253D63] bg-[#0F223D] p-0.5 text-[11px] font-semibold"
              >
                {(['all', 'master', 'local'] as const).map((option) => (
                  <button
                    key={option}
                    id={`btn-playbook-source-${option}`}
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
          </div>

          {filteredPlaybooks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/50 px-6 py-16 text-center">
              <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-500" />
              <p className="text-sm font-bold text-white">
                {playbooks.length === 0
                  ? 'No playbooks created yet'
                  : 'No playbooks match your search or filter'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                Create a playbook, pick your team&apos;s formations, and gather concept
                variations (like Stretch, Jet, and Toss) into organized concept buckets.
              </p>
              <button
                type="button"
                onClick={() => setNewModalOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white hover:bg-[#991B1B]"
              >
                <Plus className="h-4 w-4" />
                <span>Create Your First Playbook</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPlaybooks.map((pb) => {
                const stats = getPlaybookStats(pb, playsById);
                const brand = resolveDisplayBrand(pb.brandId);
                const isReadOnlyMaster = Boolean(
                  isCoachView && masterPlaybookIds?.has(pb.id),
                );
                const formations = pb.selectedFormations ?? [];
                return (
                  <div
                    key={pb.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#253D63] bg-[#0F223D] p-4 shadow-lg transition hover:border-slate-400"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#253D63] bg-[#0B172A] px-2.5 py-0.5 text-[10px] font-bold text-slate-300">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: brand.accentColor }}
                            />
                            {pb.teamLevel}
                          </span>
                          {isCoachView && (
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                                isReadOnlyMaster
                                  ? 'border-sky-300 bg-sky-100 text-sky-900'
                                  : 'border-emerald-300 bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {isReadOnlyMaster ? 'Master' : 'Local'}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">
                          {pb.season}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white">{pb.title}</h3>
                      <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-300">
                        <span className="rounded bg-[#162C4E] px-2 py-0.5 font-semibold">
                          {pb.phases.length} bucket{pb.phases.length === 1 ? '' : 's'}
                        </span>
                        <span className="rounded bg-[#162C4E] px-2 py-0.5 font-semibold">
                          {stats.uniquePlayCount} unique play
                          {stats.uniquePlayCount === 1 ? '' : 's'}
                        </span>
                      </div>

                      {formations.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1">
                          {formations.slice(0, 4).map((f) => (
                            <span
                              key={f}
                              className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-200 ring-1 ring-sky-500/30"
                            >
                              {f}
                            </span>
                          ))}
                          {formations.length > 4 && (
                            <span className="text-[10px] text-slate-400">
                              +{formations.length - 4}
                            </span>
                          )}
                        </div>
                      )}

                      {pb.phases.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {pb.phases.slice(0, 4).map((b) => (
                            <span
                              key={b.id}
                              className="rounded bg-[#0B172A] px-1.5 py-0.5 text-[10px] font-medium text-slate-300"
                            >
                              {b.name}
                            </span>
                          ))}
                          {pb.phases.length > 4 && (
                            <span className="text-[10px] text-slate-400">
                              +{pb.phases.length - 4}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#253D63] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlaybookId(pb.id);
                          setActivePhaseId(pb.phases[0]?.id ?? null);
                        }}
                        className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold text-white transition ${
                          isReadOnlyMaster
                            ? 'bg-[#162C4E] hover:bg-[#1E3A64]'
                            : 'bg-[#B91C1C] hover:bg-[#991B1B]'
                        }`}
                      >
                        {isReadOnlyMaster ? (
                          <>
                            <Eye className="h-3.5 w-3.5 text-sky-300" />
                            <span>View Playbook</span>
                          </>
                        ) : (
                          <span>Open Playbook</span>
                        )}
                      </button>
                      {isReadOnlyMaster ? (
                        <button
                          type="button"
                          title="Duplicate to your local workspace to edit"
                          aria-label={`Duplicate ${pb.title}`}
                          onClick={() => void onDuplicatePlaybook(pb.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/60 px-2.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:border-sky-400 hover:bg-sky-900/60 hover:text-white"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Duplicate</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            title="Duplicate playbook"
                            aria-label={`Duplicate ${pb.title}`}
                            onClick={() => void onDuplicatePlaybook(pb.id)}
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-300 hover:border-slate-400 hover:text-white"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete playbook"
                            aria-label={`Delete ${pb.title}`}
                            onClick={() => {
                              if (isCoachView && masterPlaybookIds?.has(pb.id)) return;
                              setConfirmDeleteId(pb.id);
                            }}
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-300 hover:border-red-500/60 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* New Playbook Modal */}
        {newModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="new-playbook-title"
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 id="new-playbook-title" className="text-base font-bold text-white">
                  Create Concept Playbook
                </h2>
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleCreateSubmit} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-300">
                    Playbook Title
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., 2026 Offensive Playbook"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Season
                    </label>
                    <input
                      type="text"
                      value={newSeason}
                      onChange={(e) => setNewSeason(e.target.value)}
                      placeholder="2026 Fall"
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Team Level
                    </label>
                    <input
                      type="text"
                      value={newLevel}
                      onChange={(e) => setNewLevel(e.target.value)}
                      placeholder="Varsity"
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Brand Profile
                    </label>
                    <select
                      value={newBrandId}
                      onChange={(e) => setNewBrandId(e.target.value)}
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
                    >
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-300">
                      Starting Structure
                    </label>
                    <select
                      value={newStarterPreset}
                      onChange={(e) =>
                        setNewStarterPreset(e.target.value as PlaybookStarterPreset)
                      }
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
                    >
                      <option value="concept-starter">Concept Starter (4 Buckets)</option>
                      <option value="single-bucket">Single Package Bucket</option>
                      <option value="empty">Blank Playbook</option>
                    </select>
                  </div>
                </div>

                {/* Team Formations Picker */}
                <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">
                      Team Formations (optional)
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {newFormations.length} selected
                    </span>
                  </div>
                  {availableFormations.length > 0 && (
                    <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                      {availableFormations.map((fmt) => {
                        const active = newFormations.some(
                          (f) => f.toLowerCase() === fmt.label.toLowerCase(),
                        );
                        return (
                          <button
                            key={fmt.label}
                            type="button"
                            aria-pressed={active}
                            onClick={() => toggleNewModalFormation(fmt.label)}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                              active
                                ? 'border-sky-400 bg-sky-600/30 text-white'
                                : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                            }`}
                          >
                            {active && <Check className="h-2.5 w-2.5 text-sky-300" />}
                            <span>{fmt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newFormationInput}
                      onChange={(e) => setNewFormationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = newFormationInput.trim();
                          if (trimmed) {
                            if (
                              !newFormations.some(
                                (f) => f.toLowerCase() === trimmed.toLowerCase(),
                              )
                            ) {
                              setNewFormations((prev) => [...prev, trimmed]);
                            }
                            setNewFormationInput('');
                          }
                        }
                      }}
                      placeholder="Add custom formation (e.g., Trips, Bunch)..."
                      className="flex-1 rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1 text-[11px] text-white outline-none focus:border-[#B91C1C]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = newFormationInput.trim();
                        if (trimmed) {
                          if (
                            !newFormations.some(
                              (f) => f.toLowerCase() === trimmed.toLowerCase(),
                            )
                          ) {
                            setNewFormations((prev) => [...prev, trimmed]);
                          }
                          setNewFormationInput('');
                        }
                      }}
                      className="rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:text-white"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setNewModalOpen(false)}
                    className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white hover:bg-[#991B1B]"
                  >
                    Create Playbook
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Confirm Delete Modal */}
        {confirmDeleteId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
            <div className="w-full max-w-xs rounded-2xl border border-[#253D63] bg-[#0F223D] p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-white">Delete Playbook?</h3>
              <p className="mt-2 text-xs text-slate-300">
                This deletes the playbook plan only. Your Master Library plays and generated
                Install Decks are kept.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="rounded-lg border border-[#253D63] px-3 py-1.5 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = confirmDeleteId;
                    setConfirmDeleteId(null);
                    void onDeletePlaybook(id);
                  }}
                  className="rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-600"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // Open Playbook View
  // =========================================================================
  const stats = getPlaybookStats(draft, playsById);
  const activePhaseIndex = Math.max(
    0,
    draft.phases.findIndex((p) => p.id === activePhaseId),
  );
  const activePhase = draft.phases[activePhaseIndex] ?? null;
  const activePhaseLinkedInstall = activePhase?.linkedInstallId
    ? installs.find((i) => i.id === activePhase.linkedInstallId)
    : undefined;
  const fullPlaybookLinkedInstall = draft.fullPlaybookInstallId
    ? installs.find((i) => i.id === draft.fullPlaybookInstallId)
    : undefined;
  const draftDisplayBrand = resolveDisplayBrand(draft.brandId);
  const selectedFormations = draft.selectedFormations ?? [];
  const unlockedCombos = collectUnlockedCombinedFormations(plays, selectedFormations);

  const matrix = buildFormationConceptMatrix(draft, playsById);
  const effectiveMatrixBucketFilter =
    matrixBucketFilter !== 'all' &&
    draft.phases.some((p) => p.id === matrixBucketFilter)
      ? matrixBucketFilter
      : 'all';
  const visibleMatrixBuckets =
    effectiveMatrixBucketFilter === 'all'
      ? matrix.buckets
      : matrix.buckets.filter((b) => b.bucketId === effectiveMatrixBucketFilter);
  const matrixGroupColumns = visibleMatrixBuckets.flatMap((b) =>
    b.groups
      .filter((g) => !matrixHideEmptyGroups || g.playIds.length > 0)
      .map((g) => ({
        bucketId: b.bucketId,
        bucketName: b.bucketName,
        sectionId: g.sectionId,
        sectionName: g.sectionName,
        conceptFilter: g.conceptFilter,
        slidePlan: g.slidePlan,
        playCount: g.playIds.length,
      })),
  );

  // Active bucket plays grouped by formation (for "By Formation" view inside bucket)
  const activeBucketFormationGroups = (() => {
    if (!activePhase) return [];
    const uniquePlays = new Map<string, { play: PlayDocument; groups: string[] }>();
    for (const sec of activePhase.sections) {
      for (const playId of sec.playIds) {
        const play = playsById[playId];
        if (!play) continue;
        const entry = uniquePlays.get(playId);
        if (entry) {
          if (!entry.groups.includes(sec.name)) entry.groups.push(sec.name);
        } else {
          uniquePlays.set(playId, { play, groups: [sec.name] });
        }
      }
    }

    const entries = Array.from(uniquePlays.values());
    const comboRows: string[] = [];
    const extraRows: string[] = [];
    const seenKeys = new Set(selectedFormations.map((f) => f.toLowerCase()));

    for (const { play } of entries) {
      const covered = selectedFormations.some((f) => playMatchesFormationRow(play, f));
      if (!covered) {
        const label = getCanonicalFormationComboLabel(play, selectedFormations);
        const key = label.toLowerCase();
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          if (
            isCombinedFormationLabel(label) &&
            isFormationRowUnlockedBySelection(label, selectedFormations)
          ) {
            comboRows.push(label);
          } else {
            extraRows.push(label);
          }
        }
      }
    }

    const orderedLabels = [
      ...selectedFormations,
      ...comboRows.sort((a, b) => a.localeCompare(b)),
      ...extraRows.sort((a, b) => a.localeCompare(b)),
    ];

    return orderedLabels
      .map((formation) => ({
        formation,
        isCombo:
          isCombinedFormationLabel(formation) &&
          isFormationRowUnlockedBySelection(formation, selectedFormations),
        isExtra:
          selectedFormations.length > 0 &&
          !isFormationRowUnlockedBySelection(formation, selectedFormations),
        items: entries
          .filter(({ play }) => playMatchesFormationRow(play, formation))
          .sort((a, b) => a.play.metadata.name.localeCompare(b.play.metadata.name)),
      }))
      .filter((g) => g.items.length > 0);
  })();

  const pickerPhase = pickerTarget
    ? draft.phases.find((p) => p.id === pickerTarget.phaseId)
    : undefined;
  const pickerSection = pickerPhase?.sections.find(
    (s) => s.id === pickerTarget?.sectionId,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0B172A]">
      {/* Top Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#253D63] bg-[#162C4E] px-3 py-2 text-xs">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedPlaybookId(null)}
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Playbooks</span>
          </button>

          {isViewingMasterPlaybook ? (
            <div className="flex flex-wrap items-center gap-2 pl-1">
              <span className="inline-flex items-center gap-1 rounded border border-sky-400/50 bg-sky-950/70 px-2 py-0.5 text-[10px] font-bold tracking-wide text-sky-200 uppercase">
                <Lock className="h-3 w-3 text-sky-400" />
                <span>Master · View Only</span>
              </span>
              <span className="text-xs font-bold text-white sm:text-sm">{draft.title}</span>
              {(draft.teamLevel || draft.season) && (
                <span className="text-[11px] text-slate-400">
                  {[draft.teamLevel, draft.season].filter(Boolean).join(' · ')}
                </span>
              )}
            </div>
          ) : (
            <input
              type="text"
              aria-label="Playbook title"
              value={draft.title}
              onChange={(e) => mutateDraft((prev) => ({ ...prev, title: e.target.value }))}
              className="w-44 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-[#B91C1C] sm:w-56"
            />
          )}

          <div className="flex items-center rounded-lg border border-[#253D63] bg-[#0B172A] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('builder')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                viewMode === 'builder'
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="h-3 w-3" />
              <span>Concept Buckets</span>
            </button>
            <button
              id="btn-view-formation-matrix"
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                viewMode === 'matrix'
                  ? 'bg-[#B91C1C] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3 w-3" />
              <span>Formation × Concept Matrix</span>
            </button>
          </div>

          {isViewingMasterPlaybook ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1">
              <span
                className="h-2.5 w-2.5 rounded-xs border border-white/25"
                style={{ backgroundColor: draftDisplayBrand.primaryColor }}
              />
              <span
                className="h-2.5 w-2.5 rounded-xs border border-white/25"
                style={{ backgroundColor: draftDisplayBrand.accentColor }}
              />
              <span className="text-[11px] font-semibold text-slate-200">
                {draftDisplayBrand.name}
              </span>
            </div>
          ) : (
            <select
              aria-label="Playbook brand profile"
              value={draft.brandId}
              onChange={(e) => mutateDraft((prev) => ({ ...prev, brandId: e.target.value }))}
              className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] font-semibold text-slate-200 outline-none focus:border-[#B91C1C]"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {exportingPdf && (
            <span className="flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/60 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>{pdfProgress || 'Exporting...'}</span>
            </span>
          )}

          {!isViewingMasterPlaybook && (
            <button
              id="btn-gather-concepts"
              type="button"
              onClick={() => setGatherModalOpen(true)}
              className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25 hover:text-white"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Gather Concepts</span>
            </button>
          )}

          <button
            id="btn-export-playbook-schedule-pdf"
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf(false)}
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-400 hover:text-white disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Matrix PDF</span>
          </button>

          <button
            id="btn-export-playbook-full-pdf"
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf(true)}
            className="flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-slate-400 hover:text-white disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">Full PDF</span>
          </button>

          {isViewingMasterPlaybook ? (
            <>
              {fullPlaybookLinkedInstall && (
                <button
                  type="button"
                  onClick={() => onOpenInstall(fullPlaybookLinkedInstall.id)}
                  className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60 hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Open Full Deck</span>
                </button>
              )}
              <button
                id="btn-duplicate-master-playbook"
                type="button"
                disabled={duplicatingMaster}
                onClick={() => void handleDuplicateMasterToEdit()}
                className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow transition hover:bg-sky-500 disabled:opacity-60"
              >
                {duplicatingMaster ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{duplicatingMaster ? 'Duplicating...' : 'Duplicate to Edit'}</span>
              </button>
            </>
          ) : (
            <>
              {fullPlaybookLinkedInstall && (
                <button
                  type="button"
                  onClick={() => onOpenInstall(fullPlaybookLinkedInstall.id)}
                  className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60 hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Open Full Deck</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleGenerateFullDeck()}
                className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60 hover:text-white"
              >
                <Presentation className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {fullPlaybookLinkedInstall ? 'Sync Full Deck' : 'Full Deck'}
                </span>
              </button>

              <button
                id="btn-save-playbook"
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#991B1B] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : dirty ? 'Save *' : 'Save'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Read-Only Master Playbook Banner */}
      {isViewingMasterPlaybook && (
        <div
          data-testid="banner-readonly-master-playbook"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sky-500/35 bg-sky-950/45 px-4 py-2 text-xs text-sky-100"
        >
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-sky-400" />
            <span>
              <strong className="text-white">Read-Only Master Playbook.</strong> Browse
              concept buckets and the Formation × Concept Matrix, open linked plays/decks,
              or export PDFs. Duplicate this playbook to edit your own independent copy
              {!hasLocalWorkspaceFolder
                ? ' (saved in this session until you select a Local Folder).'
                : '.'}
            </span>
          </div>
          <button
            type="button"
            disabled={duplicatingMaster}
            onClick={() => void handleDuplicateMasterToEdit()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-sky-500 disabled:opacity-60"
          >
            <Copy className="h-3 w-3" />
            <span>Duplicate to Edit</span>
          </button>
        </div>
      )}

      {/* Team Formations Strip */}
      <div className="shrink-0 border-b border-[#253D63] bg-[#0F223D]/80 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              <Tag className="h-3 w-3 text-sky-400" />
              <span>Team Formations:</span>
            </span>
            {selectedFormations.length === 0 ? (
              <span className="text-[11px] text-slate-400 italic">
                All formations (pick specific formations to scope concept gathering)
              </span>
            ) : (
              <>
                {selectedFormations.map((formation) => (
                  <span
                    key={formation}
                    className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100 ring-1 ring-sky-400/40"
                  >
                    <span>{formation}</span>
                    {!isViewingMasterPlaybook && (
                      <button
                        type="button"
                        aria-label={`Remove formation ${formation}`}
                        onClick={() =>
                          mutateDraft((prev) => togglePlaybookFormation(prev, formation))
                        }
                        className="rounded-full p-0.5 hover:bg-white/10"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                ))}
                {unlockedCombos.length > 0 && (
                  <>
                    <span className="ml-1 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                      + Combos:
                    </span>
                    {unlockedCombos.map((combo) => (
                      <span
                        key={combo.label}
                        data-testid="unlocked-combo-pill"
                        title="Automatically included because all component formations are installed"
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/35"
                      >
                        <span>{combo.label}</span>
                      </span>
                    ))}
                  </>
                )}
              </>
            )}
          </div>

          {!isViewingMasterPlaybook && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setManageFormationsOpen((prev) => !prev)}
                className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-sky-400/60 hover:text-white"
              >
                {manageFormationsOpen ? 'Done' : '+ Manage Formations'}
              </button>
              <button
                type="button"
                onClick={handleAddFormationDiagrams}
                className="rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60"
              >
                + Add Formation Diagrams
              </button>
            </div>
          )}
        </div>

        {/* Inline Formations Manager */}
        {!isViewingMasterPlaybook && manageFormationsOpen && (
          <div className="mt-2.5 space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A] p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[180px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={formationSearch}
                  onChange={(e) => setFormationSearch(e.target.value)}
                  placeholder="Filter library formations..."
                  className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] py-1 pr-2.5 pl-8 text-[11px] text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  aria-label="Custom formation name"
                  value={customFormationDraft}
                  onChange={(e) => setCustomFormationDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const trimmed = customFormationDraft.trim();
                      if (trimmed) {
                        mutateDraft((prev) => togglePlaybookFormation(prev, trimmed));
                        setCustomFormationDraft('');
                      }
                    }
                  }}
                  placeholder="Custom formation..."
                  className="w-40 rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1 text-[11px] text-white outline-none focus:border-[#B91C1C]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = customFormationDraft.trim();
                    if (trimmed) {
                      mutateDraft((prev) => togglePlaybookFormation(prev, trimmed));
                      setCustomFormationDraft('');
                    }
                  }}
                  className="rounded-lg bg-[#162C4E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E3A64]"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
              {filteredFormationOptions.map((fmt) => {
                const active = selectedFormations.some(
                  (f) => f.toLowerCase() === fmt.label.toLowerCase(),
                );
                return (
                  <button
                    key={fmt.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      mutateDraft((prev) => togglePlaybookFormation(prev, fmt.label))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      active
                        ? 'border-sky-400 bg-sky-600/30 text-white'
                        : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {active && <Check className="h-3 w-3 text-sky-300" />}
                    <span>{fmt.label}</span>
                    <span className="font-mono text-[10px] opacity-75">
                      {fmt.playCount}
                    </span>
                  </button>
                );
              })}
              {filteredFormationOptions.length === 0 && (
                <span className="text-[11px] text-slate-400">
                  No matching formations in the library.
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      {viewMode === 'matrix' ? (
        <div className="flex-1 overflow-auto p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                Formation × Concept Matrix
              </h3>
              <p className="text-[11px] text-slate-400">
                {matrix.formations.length} formation
                {matrix.formations.length === 1 ? '' : 's'} · {draft.phases.length} bucket
                {draft.phases.length === 1 ? '' : 's'} · {stats.uniquePlayCount} unique play
                {stats.uniquePlayCount === 1 ? '' : 's'} · {matrix.totalSlides} content slide
                {matrix.totalSlides === 1 ? '' : 's'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {matrixSubView === 'grid' && (
                <div className="inline-flex rounded-lg border border-[#253D63] bg-[#0F223D] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setMatrixGranularity('groups')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      matrixGranularity === 'groups'
                        ? 'bg-[#162C4E] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Columns: Concept Groups
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixGranularity('buckets')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      matrixGranularity === 'buckets'
                        ? 'bg-[#162C4E] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Columns: Concept Buckets
                  </button>
                </div>
              )}

              <div className="inline-flex rounded-lg border border-[#253D63] bg-[#0F223D] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMatrixSubView('grid')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    matrixSubView === 'grid'
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Formation × Concept Grid
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixSubView('board')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    matrixSubView === 'board'
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Bucket Columns Board
                </button>
              </div>
            </div>
          </div>

          {/* Matrix Filter Strip */}
          {(draft.phases.length > 1 ||
            (matrixSubView === 'grid' && matrixGranularity === 'groups')) && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#253D63] bg-[#0F223D]/70 px-3 py-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {draft.phases.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setMatrixBucketFilter('all')}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                        effectiveMatrixBucketFilter === 'all'
                          ? 'border-sky-400 bg-sky-600/30 text-white'
                          : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      All Buckets
                    </button>
                    {draft.phases.map((b) => (
                      <button
                        key={`mx-filter-${b.id}`}
                        type="button"
                        onClick={() => setMatrixBucketFilter(b.id)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          effectiveMatrixBucketFilter === b.id
                            ? 'border-sky-400 bg-sky-600/30 text-white'
                            : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {b.name}
                      </button>
                    ))}
                  </>
                )}
              </div>

              {matrixSubView === 'grid' && matrixGranularity === 'groups' && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <input
                    type="checkbox"
                    checked={matrixHideEmptyGroups}
                    onChange={(e) => setMatrixHideEmptyGroups(e.target.checked)}
                    className="accent-sky-500"
                  />
                  <span>Hide empty groups</span>
                </label>
              )}
            </div>
          )}

          {matrixSubView === 'grid' ? (
            matrix.formations.length === 0 ||
            (matrixGranularity === 'groups'
              ? matrixGroupColumns.length === 0
              : visibleMatrixBuckets.length === 0) ? (
              <div className="rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/50 px-6 py-12 text-center">
                <LayoutGrid className="mx-auto mb-2.5 h-8 w-8 text-slate-500" />
                <p className="text-sm font-bold text-white">Matrix ready to populate</p>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                  Pick your Team Formations above and click{' '}
                  <strong className="text-amber-300">Gather Concepts</strong> to see every
                  formation × concept variation laid out side by side.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-lg">
                <table
                  data-testid="formation-concept-matrix-table"
                  className="w-full min-w-[640px] border-collapse text-left text-xs"
                >
                  <thead>
                    <tr className="border-b border-[#253D63] bg-[#162C4E]">
                      <th className="sticky left-0 z-10 min-w-[155px] border-r border-[#253D63] bg-[#162C4E] px-3.5 py-2.5 text-[10px] font-bold tracking-widest text-slate-300 uppercase">
                        Formation
                      </th>
                      {matrixGranularity === 'groups'
                        ? matrixGroupColumns.map((col) => {
                            const colBadgeTone =
                              col.slidePlan.status === 'exact'
                                ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                                : col.slidePlan.status === 'under'
                                  ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                                  : col.slidePlan.status === 'splits'
                                    ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                                    : 'bg-[#0B172A] text-slate-400 ring-1 ring-[#253D63]';
                            return (
                              <th
                                key={`${col.bucketId}::${col.sectionId}`}
                                className="min-w-[165px] border-r border-[#253D63]/70 px-3 py-2 align-bottom last:border-r-0"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActivePhaseId(col.bucketId);
                                    setViewMode('builder');
                                  }}
                                  className="block truncate text-[9px] font-semibold tracking-wider text-sky-300 uppercase hover:text-sky-100"
                                >
                                  {col.bucketName}
                                </button>
                                <div className="flex items-center justify-between gap-1 text-xs font-bold text-white">
                                  <span className="truncate">{col.sectionName}</span>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {col.playCount > 0 && (
                                      <button
                                        type="button"
                                        title={`Preview slide for ${col.sectionName}`}
                                        aria-label={`Preview slide for ${col.sectionName}`}
                                        onClick={() =>
                                          setSlidePreviewTarget({
                                            phaseId: col.bucketId,
                                            sectionId: col.sectionId,
                                            slideIndex: 0,
                                          })
                                        }
                                        className="rounded border border-sky-500/40 bg-sky-950/60 p-0.5 text-sky-200 hover:bg-sky-900/60 hover:text-white"
                                      >
                                        <Eye className="h-3 w-3" />
                                      </button>
                                    )}
                                    <span className="rounded bg-[#0B172A] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                                      {col.playCount}
                                    </span>
                                  </div>
                                </div>
                                <div className="mt-1">
                                  <span
                                    data-testid="matrix-col-slide-badge"
                                    className={`inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${colBadgeTone}`}
                                  >
                                    {col.slidePlan.badgeLabel}
                                  </span>
                                </div>
                              </th>
                            );
                          })
                        : visibleMatrixBuckets.map((b) => (
                            <th
                              key={b.bucketId}
                              className="min-w-[165px] border-r border-[#253D63]/70 px-3 py-2 align-bottom last:border-r-0"
                            >
                              <div className="truncate text-[9px] font-semibold tracking-wider text-amber-300 uppercase">
                                {b.bucketCategory ?? 'Bucket'}
                              </div>
                              <div className="flex items-center justify-between gap-1 text-xs font-bold text-white">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActivePhaseId(b.bucketId);
                                    setViewMode('builder');
                                  }}
                                  className="truncate text-left hover:text-sky-200"
                                >
                                  {b.bucketName}
                                </button>
                                <span className="rounded bg-[#0B172A] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                                  {b.totalPlays}
                                </span>
                              </div>
                              <div className="mt-1">
                                <span className="inline-block rounded-full bg-[#0B172A] px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">
                                  {b.slideCount} slide{b.slideCount === 1 ? '' : 's'}
                                </span>
                              </div>
                            </th>
                          ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#253D63]/70">
                    {matrix.formations.map((formation) => {
                      const isCombo =
                        isCombinedFormationLabel(formation) &&
                        isFormationRowUnlockedBySelection(formation, selectedFormations);
                      const isExtra =
                        selectedFormations.length > 0 &&
                        !isFormationRowUnlockedBySelection(formation, selectedFormations);
                      const formationPlayCount = matrix.getFormationPlayCount(formation);
                      return (
                      <tr key={formation} className="hover:bg-[#162C4E]/30">
                        <th className="sticky left-0 z-10 border-r border-[#253D63] bg-[#0F223D] px-3.5 py-2.5 text-xs font-bold text-sky-100">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate">{formation}</span>
                            <div className="flex shrink-0 items-center gap-1">
                              {isCombo && (
                                <span
                                  data-testid="matrix-row-combo-badge"
                                  className="rounded bg-emerald-500/20 px-1 py-0.5 text-[8px] font-bold text-emerald-200 uppercase"
                                >
                                  Combo
                                </span>
                              )}
                              {isExtra && (
                                <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[8px] font-bold text-amber-200 uppercase">
                                  Extra
                                </span>
                              )}
                              <span className="rounded bg-[#0B172A] px-1.5 py-0.5 font-mono text-[9px] text-slate-300">
                                {formationPlayCount}
                              </span>
                            </div>
                          </div>
                        </th>
                        {matrixGranularity === 'groups'
                          ? matrixGroupColumns.map((col) => {
                              const cellPlays = matrix.getPlaysForGroupCell(
                                formation,
                                col.bucketId,
                                col.sectionId,
                              );
                              const atCapacity =
                                col.slidePlan.maxCapacity !== null &&
                                col.playCount >= col.slidePlan.maxCapacity;
                              return (
                                <td
                                  key={`${formation}::${col.bucketId}::${col.sectionId}`}
                                  className={`border-r border-[#253D63]/50 px-2 py-2 align-top last:border-r-0 ${
                                    cellPlays.length > 0 ? 'bg-emerald-950/15' : ''
                                  }`}
                                >
                                  {cellPlays.length > 0 ? (
                                    <div className="space-y-1">
                                      {cellPlays.map((p) => (
                                        <button
                                          key={p.id}
                                          type="button"
                                          onClick={() => onOpenPlayInEditor(p.id)}
                                          className="block w-full truncate rounded border border-emerald-500/35 bg-[#0B172A] px-2 py-1 text-left text-[11px] font-medium text-slate-100 transition hover:border-emerald-400 hover:text-white"
                                        >
                                          {p.metadata.name}
                                        </button>
                                      ))}
                                    </div>
                                  ) : !isViewingMasterPlaybook ? (
                                    <button
                                      type="button"
                                      title={
                                        atCapacity
                                          ? `At template capacity (${col.playCount}/${col.slidePlan.maxCapacity}) — click to swap plays`
                                          : `Add ${formation} play to ${col.sectionName}`
                                      }
                                      aria-label={
                                        atCapacity
                                          ? `Swap plays in ${col.sectionName} (${col.playCount}/${col.slidePlan.maxCapacity})`
                                          : `Add ${formation} play to ${col.sectionName}`
                                      }
                                      onClick={() =>
                                        setPickerTarget({
                                          phaseId: col.bucketId,
                                          sectionId: col.sectionId,
                                          sectionName: col.sectionName,
                                          initialFormation: formation,
                                          initialQuery:
                                            col.conceptFilter ?? col.sectionName,
                                          maxSelection:
                                            col.slidePlan.maxCapacity ?? undefined,
                                        })
                                      }
                                      className={`flex h-7 w-full items-center justify-center rounded border border-dashed text-[10px] transition ${
                                        atCapacity
                                          ? 'border-[#253D63]/60 text-slate-500 hover:border-amber-400/50 hover:text-amber-200'
                                          : 'border-[#253D63] text-slate-500 hover:border-sky-400/60 hover:text-sky-300'
                                      }`}
                                    >
                                      {atCapacity ? (
                                        <span>
                                          {col.playCount}/{col.slidePlan.maxCapacity}
                                        </span>
                                      ) : (
                                        <Plus className="h-3 w-3" />
                                      )}
                                    </button>
                                  ) : (
                                    <div className="py-1 text-center text-[10px] text-slate-600">
                                      —
                                    </div>
                                  )}
                                </td>
                              );
                            })
                          : visibleMatrixBuckets.map((b) => {
                              const cellPlays = matrix.getPlaysForBucketCell(
                                formation,
                                b.bucketId,
                              );
                              return (
                                <td
                                  key={`${formation}::${b.bucketId}`}
                                  className={`border-r border-[#253D63]/50 px-2 py-2 align-top last:border-r-0 ${
                                    cellPlays.length > 0 ? 'bg-emerald-950/15' : ''
                                  }`}
                                >
                                  {cellPlays.length > 0 ? (
                                    <div className="space-y-1">
                                      {cellPlays.map((p) => (
                                        <button
                                          key={p.id}
                                          type="button"
                                          onClick={() => onOpenPlayInEditor(p.id)}
                                          className="block w-full truncate rounded border border-emerald-500/35 bg-[#0B172A] px-2 py-1 text-left text-[11px] font-medium text-slate-100 transition hover:border-emerald-400 hover:text-white"
                                        >
                                          {p.metadata.name}
                                        </button>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="py-1 text-center text-[10px] text-slate-600">
                                      —
                                    </div>
                                  )}
                                </td>
                              );
                            })}
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
              {draft.phases
                .filter(
                  (b) =>
                    effectiveMatrixBucketFilter === 'all' ||
                    b.id === effectiveMatrixBucketFilter,
                )
                .map((bucket) => {
                  const linked = bucket.linkedInstallId
                    ? installs.find((i) => i.id === bucket.linkedInstallId)
                    : undefined;
                  const bucketMeta = matrix.buckets.find(
                    (mb) => mb.bucketId === bucket.id,
                  );
                  return (
                    <div
                      key={`mx-${bucket.id}`}
                      className="flex flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePhaseId(bucket.id);
                          setViewMode('builder');
                        }}
                        className="border-b border-[#253D63] bg-[#162C4E] px-3.5 py-2.5 text-left transition hover:bg-[#1E3A64]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-lg font-bold text-white uppercase">
                            {bucket.name}
                          </span>
                          <div className="flex items-center gap-1">
                            {bucketMeta && bucketMeta.slideCount > 0 && (
                              <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-200">
                                {bucketMeta.slideCount}s
                              </span>
                            )}
                            <span className="rounded bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                              {stats.phaseCounts[bucket.id] ?? 0}
                            </span>
                          </div>
                        </div>
                        {(bucket.bucketCategory || bucket.targetDate || bucket.subtitle) && (
                          <div className="truncate text-[10px] text-slate-300">
                            {[bucket.bucketCategory, bucket.targetDate, bucket.subtitle]
                              .filter(Boolean)
                              .join(' • ')}
                          </div>
                        )}
                      </button>
                      <div className="flex-1 space-y-2.5 p-3">
                        {bucket.sections.map((section) => {
                          const secPlays = section.playIds
                            .map((id) => playsById[id])
                            .filter((p): p is PlayDocument => Boolean(p));
                          const secPlan = describeGroupSlidePlan(section, secPlays.length);
                          const secBadgeTone =
                            secPlan.status === 'exact'
                              ? 'bg-emerald-500/15 text-emerald-200'
                              : secPlan.status === 'under'
                                ? 'bg-sky-500/15 text-sky-200'
                                : secPlan.status === 'splits'
                                  ? 'bg-amber-500/15 text-amber-200'
                                  : 'bg-[#0B172A] text-slate-400';
                          return (
                            <div key={`mx-sec-${section.id}`}>
                              <div className="mb-1 flex items-center justify-between gap-1 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                                <span className="truncate">{section.name}</span>
                                <div className="flex shrink-0 items-center gap-1">
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold normal-case ${secBadgeTone}`}
                                  >
                                    {secPlan.badgeLabel}
                                  </span>
                                  {secPlays.length > 0 && (
                                    <button
                                      type="button"
                                      title={`Preview slide for ${section.name}`}
                                      aria-label={`Preview slide for ${section.name}`}
                                      onClick={() =>
                                        setSlidePreviewTarget({
                                          phaseId: bucket.id,
                                          sectionId: section.id,
                                          slideIndex: 0,
                                        })
                                      }
                                      className="rounded border border-sky-500/40 bg-sky-950/60 p-0.5 text-sky-200 hover:bg-sky-900/60 hover:text-white"
                                    >
                                      <Eye className="h-2.5 w-2.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              {secPlays.length === 0 ? (
                                <div className="text-[10px] text-slate-500 italic">None</div>
                              ) : (
                                <div className="space-y-1">
                                  {secPlays.map((p) => (
                                    <button
                                      key={`mx-p-${section.id}-${p.id}`}
                                      type="button"
                                      onClick={() => onOpenPlayInEditor(p.id)}
                                      className="flex w-full items-center justify-between gap-1 rounded border border-[#253D63]/70 bg-[#0B172A] px-2 py-1 text-left text-[11px] text-slate-200 hover:border-slate-400 hover:text-white"
                                    >
                                      <span className="truncate font-medium">
                                        {p.metadata.name}
                                      </span>
                                      <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">
                                        {getPrimaryFormationLabel(p)}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {linked && (
                        <div className="border-t border-[#253D63] bg-[#0B172A]/60 px-3 py-2">
                          <button
                            type="button"
                            onClick={() => onOpenInstall(linked.id)}
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Open Deck</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {/* Left Rail: Concept Buckets */}
          <aside className="flex shrink-0 flex-col border-b border-[#253D63] bg-[#0F223D] p-2.5 lg:w-68 lg:border-r lg:border-b-0">
            <div className="mb-2 flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  Concept Buckets ({draft.phases.length})
                </span>
                {isViewingMasterPlaybook && (
                  <span className="rounded border border-sky-500/40 bg-sky-950/70 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">
                    Read-Only
                  </span>
                )}
              </div>
              {!isViewingMasterPlaybook && (
                <button
                  id="btn-add-playbook-phase"
                  type="button"
                  onClick={() => {
                    const next = addPhaseToPlaybook(draft);
                    setDraft(next);
                    setDirty(true);
                    const created = next.phases[next.phases.length - 1];
                    if (created) setActivePhaseId(created.id);
                  }}
                  className="flex items-center gap-1 rounded bg-[#B91C1C] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#991B1B]"
                >
                  <Plus className="h-3 w-3" />
                  <span>Bucket</span>
                </button>
              )}
            </div>

            {!isViewingMasterPlaybook && (
              <button
                type="button"
                onClick={() => setGatherModalOpen(true)}
                className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25 hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                <span>Gather Concepts</span>
              </button>
            )}

            <div className="no-scrollbar flex flex-row gap-1.5 overflow-x-auto lg:flex-1 lg:flex-col lg:overflow-y-auto">
              {draft.phases.map((bucket, idx) => {
                const active = bucket.id === activePhase?.id;
                const count = stats.phaseCounts[bucket.id] ?? 0;
                const dotClass =
                  BUCKET_CATEGORY_DOT[bucket.bucketCategory ?? 'Package'] ??
                  'bg-amber-400';
                const groupPreview = bucket.sections.map((s) => s.name).join(' · ');
                return (
                  <div
                    key={bucket.id}
                    className={`flex min-w-[155px] shrink-0 items-center justify-between gap-1 rounded-xl border p-2 transition lg:min-w-0 ${
                      active
                        ? 'border-[#B91C1C] bg-[#162C4E] text-white shadow'
                        : 'border-[#253D63] bg-[#0B172A]/80 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePhaseId(bucket.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} />
                        <span className="truncate text-xs font-bold">{bucket.name}</span>
                      </div>
                      {groupPreview && (
                        <div className="mt-0.5 truncate pl-3.5 text-[10px] text-slate-400">
                          {groupPreview}
                        </div>
                      )}
                      <div className="mt-0.5 flex items-center gap-1.5 pl-3.5 text-[10px] text-slate-400">
                        <span>
                          {count} play{count === 1 ? '' : 's'}
                        </span>
                        {bucket.targetDate && (
                          <span className="rounded bg-black/25 px-1 text-[9px] text-sky-300">
                            {bucket.targetDate}
                          </span>
                        )}
                      </div>
                    </button>
                    {!isViewingMasterPlaybook && (
                      <div className="hidden flex-col gap-0.5 lg:flex">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move ${bucket.name} up`}
                          onClick={() =>
                            mutateDraft((prev) => reorderPlaybookPhases(prev, idx, idx - 1))
                          }
                          className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.phases.length - 1}
                          aria-label={`Move ${bucket.name} down`}
                          onClick={() =>
                            mutateDraft((prev) => reorderPlaybookPhases(prev, idx, idx + 1))
                          }
                          className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Main Area: Active Concept Bucket */}
          <main className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-5">
            {!activePhase ? (
              <div className="rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/40 p-10 text-center">
                <Sparkles className="mx-auto mb-2.5 h-8 w-8 text-amber-300/70" />
                <p className="text-sm font-bold text-white">No concept buckets yet</p>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                  Click <strong className="text-amber-300">Gather Concepts</strong> to pull
                  Stretch, Jet, Toss, or any other concepts from your formations into a new
                  bucket, or add a blank bucket on the left.
                </p>
              </div>
            ) : (
              <div className="mx-auto max-w-4xl space-y-4">
                {/* Bucket Header Card */}
                <div className="space-y-3 rounded-2xl border border-[#253D63] bg-[#0F223D] p-4 shadow-lg">
                  {isViewingMasterPlaybook ? (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-white">
                              {activePhase.name}
                            </h3>
                            {activePhase.bucketCategory && (
                              <span className="rounded-full bg-[#162C4E] px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                                {activePhase.bucketCategory}
                              </span>
                            )}
                            {activePhase.targetDate && (
                              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                                {activePhase.targetDate}
                              </span>
                            )}
                          </div>
                          {activePhase.subtitle && (
                            <div className="text-xs text-slate-300">
                              {activePhase.subtitle}
                            </div>
                          )}
                        </div>
                        {activePhaseLinkedInstall && (
                          <button
                            type="button"
                            onClick={() => onOpenInstall(activePhaseLinkedInstall.id)}
                            className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>Open Deck</span>
                          </button>
                        )}
                      </div>
                      {activePhase.notes && (
                        <p className="rounded-lg border border-[#253D63]/70 bg-[#0B172A]/60 px-3 py-2 text-xs whitespace-pre-wrap text-slate-300">
                          {activePhase.notes}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          <input
                            type="text"
                            aria-label="Bucket name"
                            value={activePhase.name}
                            onChange={(e) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                phases: prev.phases.map((p) =>
                                  p.id === activePhase.id
                                    ? { ...p, name: e.target.value }
                                    : p,
                                ),
                              }))
                            }
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-[#B91C1C]"
                          />
                          <select
                            aria-label="Bucket category"
                            value={activePhase.bucketCategory ?? 'Package'}
                            onChange={(e) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                phases: prev.phases.map((p) =>
                                  p.id === activePhase.id
                                    ? {
                                        ...p,
                                        bucketCategory: e.target
                                          .value as PlaybookBucketCategory,
                                      }
                                    : p,
                                ),
                              }))
                            }
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-[#B91C1C]"
                          >
                            {PLAYBOOK_BUCKET_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            aria-label="Bucket subtitle"
                            value={activePhase.subtitle ?? ''}
                            onChange={(e) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                phases: prev.phases.map((p) =>
                                  p.id === activePhase.id
                                    ? { ...p, subtitle: e.target.value }
                                    : p,
                                ),
                              }))
                            }
                            placeholder="Description (optional)"
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                          />
                          <input
                            type="text"
                            aria-label="Optional install tag"
                            value={activePhase.targetDate ?? ''}
                            onChange={(e) =>
                              mutateDraft((prev) => ({
                                ...prev,
                                phases: prev.phases.map((p) =>
                                  p.id === activePhase.id
                                    ? { ...p, targetDate: e.target.value }
                                    : p,
                                ),
                              }))
                            }
                            placeholder="Install tag (optional, e.g. Install 1)"
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setGatherModalOpen(true)}
                            className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 hover:text-white"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Gather</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleGeneratePhaseDeck(activePhase.id, true)}
                            className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#991B1B]"
                          >
                            <Presentation className="h-3.5 w-3.5" />
                            <span>
                              {activePhaseLinkedInstall
                                ? 'Sync Bucket Deck'
                                : 'Generate Bucket Deck'}
                            </span>
                          </button>

                          {activePhaseLinkedInstall && (
                            <button
                              type="button"
                              onClick={() => onOpenInstall(activePhaseLinkedInstall.id)}
                              className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/50 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60"
                            >
                              <ExternalLink className="h-3 w-3" />
                              <span>Open Deck</span>
                            </button>
                          )}

                          {draft.phases.length > 1 && (
                            <button
                              type="button"
                              title="Delete bucket"
                              aria-label={`Delete ${activePhase.name}`}
                              onClick={() => {
                                const next = removePhaseFromPlaybook(draft, activePhase.id);
                                setDraft(next);
                                setDirty(true);
                                setActivePhaseId(next.phases[0]?.id ?? null);
                              }}
                              className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-400 hover:border-red-500/50 hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={activePhase.notes ?? ''}
                        onChange={(e) =>
                          mutateDraft((prev) => ({
                            ...prev,
                            phases: prev.phases.map((p) =>
                              p.id === activePhase.id ? { ...p, notes: e.target.value } : p,
                            ),
                          }))
                        }
                        placeholder="Bucket coaching notes, rules, or install emphasis..."
                        className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
                      />
                    </>
                  )}

                  {/* Inside-Bucket View Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#253D63]/70 pt-2.5">
                    <span className="text-[11px] text-slate-400">
                      {activePhase.sections.length} concept group
                      {activePhase.sections.length === 1 ? '' : 's'} ·{' '}
                      {stats.phaseCounts[activePhase.id] ?? 0} play
                      {(stats.phaseCounts[activePhase.id] ?? 0) === 1 ? '' : 's'}
                    </span>
                    <div className="inline-flex rounded-lg border border-[#253D63] bg-[#0B172A] p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setBucketViewMode('concepts')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          bucketViewMode === 'concepts'
                            ? 'bg-[#162C4E] text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        By Concept Group
                      </button>
                      <button
                        id="btn-bucket-view-formations"
                        type="button"
                        onClick={() => setBucketViewMode('formations')}
                        className={`rounded-md px-2.5 py-1 transition ${
                          bucketViewMode === 'formations'
                            ? 'bg-[#162C4E] text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        By Formation
                      </button>
                    </div>
                  </div>
                </div>

                {/* Bucket Content */}
                {bucketViewMode === 'formations' ? (
                  activeBucketFormationGroups.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#253D63] p-8 text-center text-xs text-slate-400">
                      No plays in this bucket yet. Gather concepts or add plays to see them
                      grouped by formation.
                    </div>
                  ) : (
                    <div
                      data-testid="bucket-by-formation-list"
                      className="space-y-3"
                    >
                      {activeBucketFormationGroups.map((group) => (
                        <div
                          key={group.formation}
                          className="overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D]"
                        >
                          <div className="flex items-center justify-between border-b border-[#253D63] bg-[#162C4E]/80 px-3.5 py-2.5">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-sky-100">
                                {group.formation}
                              </span>
                              {group.isCombo && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-200 uppercase">
                                  Combo
                                </span>
                              )}
                              {group.isExtra && (
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 uppercase">
                                  Extra
                                </span>
                              )}
                              <span className="rounded-full bg-[#0B172A] px-2 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                                {group.items.length}
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                            {group.items.map(({ play, groups }) => (
                              <button
                                key={`${group.formation}-${play.id}`}
                                type="button"
                                onClick={() => onOpenPlayInEditor(play.id)}
                                className="flex items-center gap-2.5 rounded-xl border border-[#253D63] bg-[#0B172A] p-2 text-left transition hover:border-sky-400/60"
                              >
                                <div className="flex h-11 w-18 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-300/60 bg-white">
                                  {thumbnails[play.id] ? (
                                    <img
                                      src={thumbnails[play.id]}
                                      alt={play.metadata.name}
                                      className="h-full w-full object-contain"
                                    />
                                  ) : (
                                    <span className="text-[9px] font-semibold text-slate-400">
                                      No PNG
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-bold text-white">
                                    {play.metadata.name}
                                  </div>
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {groups.map((gName) => (
                                      <span
                                        key={gName}
                                        className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200"
                                      >
                                        {gName}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    {activePhase.sections.map((section, sIdx) => {
                      const validPlays = section.playIds
                        .map((id) => playsById[id])
                        .filter((p): p is PlayDocument => Boolean(p));
                      const slidePlan = describeGroupSlidePlan(section, validPlays.length);
                      const unsyncedCount = isViewingMasterPlaybook
                        ? 0
                        : countUnsyncedPlaysForGroup(section, plays, selectedFormations);
                      const badgeTone =
                        slidePlan.status === 'exact'
                          ? 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                          : slidePlan.status === 'under'
                            ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40'
                            : slidePlan.status === 'splits'
                              ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                              : 'bg-[#0B172A] text-slate-400 ring-1 ring-[#253D63]';

                      return (
                        <div
                          key={section.id}
                          className="overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D]"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253D63] bg-[#162C4E]/80 px-3.5 py-2.5">
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              {isViewingMasterPlaybook ? (
                                <h4 className="px-1 py-0.5 text-sm font-bold text-white">
                                  {section.name}
                                </h4>
                              ) : (
                                <input
                                  type="text"
                                  aria-label="Concept group name"
                                  value={section.name}
                                  onChange={(e) =>
                                    mutateDraft((prev) => ({
                                      ...prev,
                                      phases: prev.phases.map((p) =>
                                        p.id === activePhase.id
                                          ? {
                                              ...p,
                                              sections: p.sections.map((s) =>
                                                s.id === section.id
                                                  ? { ...s, name: e.target.value }
                                                  : s,
                                              ),
                                            }
                                          : p,
                                      ),
                                    }))
                                  }
                                  className="w-40 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-bold text-white outline-none hover:border-[#253D63] focus:border-[#B91C1C] focus:bg-[#0B172A]"
                                />
                              )}
                              <span className="rounded-full bg-[#0B172A] px-2 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                                {validPlays.length}
                              </span>
                              <span
                                data-testid="group-slide-plan-badge"
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeTone}`}
                              >
                                {slidePlan.badgeLabel}
                              </span>
                              {isViewingMasterPlaybook ? (
                                slidePlan.templateMeta && (
                                  <span className="rounded bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                                    {slidePlan.templateMeta.label}
                                  </span>
                                )
                              ) : (
                                <select
                                  aria-label={`Slide template for ${section.name}`}
                                  value={section.slideTemplate ?? 'auto'}
                                  onChange={(e) =>
                                    mutateDraft((prev) =>
                                      setSectionSlideTemplate(
                                        prev,
                                        activePhase.id,
                                        section.id,
                                        e.target.value as PlaybookGroupSlideTemplate,
                                      ),
                                    )
                                  }
                                  className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[10px] font-semibold text-slate-200 outline-none focus:border-[#B91C1C]"
                                >
                                  <option value="auto">Auto (1/2/3/4/6)</option>
                                  {PLAYBOOK_SLIDE_TEMPLATES.map((tpl) => (
                                    <option key={tpl.id} value={tpl.id}>
                                      {tpl.label}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {section.conceptFilter && (
                                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200 ring-1 ring-amber-400/30">
                                  tag: {section.conceptFilter}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                              {validPlays.length > 0 && (
                                <button
                                  type="button"
                                  aria-label={`Preview slide for ${section.name}`}
                                  onClick={() =>
                                    setSlidePreviewTarget({
                                      phaseId: activePhase.id,
                                      sectionId: section.id,
                                      slideIndex: 0,
                                    })
                                  }
                                  className="flex items-center gap-1 rounded-lg border border-sky-500/40 bg-sky-950/60 px-2 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-900/60 hover:text-white"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Preview Slide</span>
                                </button>
                              )}

                              {!isViewingMasterPlaybook && (
                                <>
                                  {slidePlan.canSplitGroup && (
                                    <button
                                      type="button"
                                      aria-label={`Split ${section.name} into slide-sized groups`}
                                      onClick={() => {
                                        mutateDraft((prev) =>
                                          splitSectionToMatchSlideTemplate(
                                            prev,
                                            activePhase.id,
                                            section.id,
                                          ),
                                        );
                                        onNotify(
                                          'info',
                                          `Split "${section.name}" into ${slidePlan.slideCount} slide-sized groups (${slidePlan.slideChunks.join(' + ')}).`,
                                        );
                                      }}
                                      className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25 hover:text-white"
                                    >
                                      <Scissors className="h-3 w-3" />
                                      <span>Split</span>
                                    </button>
                                  )}
                                  {unsyncedCount > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = syncConceptGroupFromLibrary(draft, {
                                          bucketId: activePhase.id,
                                          sectionId: section.id,
                                          plays,
                                          formations: selectedFormations,
                                        });
                                        setDraft(res.plan);
                                        if (res.addedCount > 0) {
                                          setDirty(true);
                                          onNotify(
                                            'success',
                                            `Synced ${res.addedCount} new play${res.addedCount === 1 ? '' : 's'} into "${section.name}".`,
                                          );
                                        }
                                      }}
                                      className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/60 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-900/60"
                                    >
                                      <RefreshCw className="h-3 w-3" />
                                      <span>Sync +{unsyncedCount}</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPickerTarget({
                                        phaseId: activePhase.id,
                                        sectionId: section.id,
                                        sectionName: section.name,
                                        initialQuery: section.conceptFilter ?? '',
                                        maxSelection: slidePlan.maxCapacity ?? undefined,
                                      })
                                    }
                                    className="flex items-center gap-1 rounded-lg bg-[#B91C1C] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#991B1B]"
                                  >
                                    <Plus className="h-3 w-3" />
                                    <span>Add Plays</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={sIdx === 0}
                                    aria-label={`Move ${section.name} up`}
                                    onClick={() =>
                                      mutateDraft((prev) =>
                                        reorderPhaseSections(
                                          prev,
                                          activePhase.id,
                                          sIdx,
                                          sIdx - 1,
                                        ),
                                      )
                                    }
                                    className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={sIdx === activePhase.sections.length - 1}
                                    aria-label={`Move ${section.name} down`}
                                    onClick={() =>
                                      mutateDraft((prev) =>
                                        reorderPhaseSections(
                                          prev,
                                          activePhase.id,
                                          sIdx,
                                          sIdx + 1,
                                        ),
                                      )
                                    }
                                    className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Remove group ${section.name}`}
                                    onClick={() =>
                                      mutateDraft((prev) =>
                                        removeSectionFromPhase(
                                          prev,
                                          activePhase.id,
                                          section.id,
                                        ),
                                      )
                                    }
                                    className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="p-3">
                            {validPlays.length === 0 ? (
                              <p className="py-3 text-center text-[11px] text-slate-400">
                                {isViewingMasterPlaybook ? (
                                  <>No plays in {section.name}.</>
                                ) : (
                                  <>
                                    No plays in {section.name}. Click{' '}
                                    <strong className="text-slate-200">+ Add Plays</strong>{' '}
                                    or <strong className="text-amber-300">Gather</strong> to
                                    add variations from your formations.
                                  </>
                                )}
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {validPlays.map((play, pIdx) => (
                                  <div
                                    key={`${section.id}-${play.id}`}
                                    className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#253D63] bg-[#0B172A] p-2"
                                  >
                                    <div className="flex h-11 w-18 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-300/60 bg-white">
                                      {thumbnails[play.id] ? (
                                        <img
                                          src={thumbnails[play.id]}
                                          alt={play.metadata.name}
                                          className="h-full w-full object-contain"
                                        />
                                      ) : (
                                        <span className="text-[9px] font-semibold text-slate-400">
                                          No PNG
                                        </span>
                                      )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                      <div className="truncate text-xs font-bold text-white">
                                        {play.metadata.name}
                                      </div>
                                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                                        <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                                          {getPrimaryFormationLabel(play)}
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                          {getPlayCategory(play.metadata)} ·{' '}
                                          {play.metadata.personnel}
                                        </span>
                                        {(play.metadata.conceptTags ?? [])
                                          .slice(0, 3)
                                          .map((tag) => (
                                            <span
                                              key={tag}
                                              className="rounded bg-[#162C4E] px-1.5 py-0.5 text-[9px] text-slate-300"
                                            >
                                              {tag}
                                            </span>
                                          ))}
                                      </div>
                                    </div>

                                    {isViewingMasterPlaybook ? (
                                      <button
                                        type="button"
                                        onClick={() => onOpenPlayInEditor(play.id)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1 text-[11px] font-semibold text-sky-300 transition hover:border-sky-400/60 hover:text-sky-200"
                                      >
                                        <ExternalLink className="h-3 w-3" />
                                        <span>View Play</span>
                                      </button>
                                    ) : (
                                      <div className="flex items-center gap-1">
                                        <select
                                          aria-label={`Move ${play.metadata.name} to bucket or concept group`}
                                          value={`${activePhase.id}::${section.id}`}
                                          onChange={(e) => {
                                            const [toPhaseId, toSectionId] =
                                              e.target.value.split('::');
                                            if (!toPhaseId || !toSectionId) return;
                                            mutateDraft((prev) =>
                                              movePlayBetweenSections(prev, {
                                                playId: play.id,
                                                fromPhaseId: activePhase.id,
                                                fromSectionId: section.id,
                                                toPhaseId,
                                                toSectionId,
                                              }),
                                            );
                                          }}
                                          className="max-w-[140px] rounded border border-[#253D63] bg-[#0F223D] px-1.5 py-1 text-[10px] text-slate-200 outline-none"
                                        >
                                          {draft.phases.map((ph) => (
                                            <optgroup key={ph.id} label={ph.name}>
                                              {ph.sections.map((sec) => (
                                                <option
                                                  key={sec.id}
                                                  value={`${ph.id}::${sec.id}`}
                                                >
                                                  {ph.name} → {sec.name}
                                                </option>
                                              ))}
                                            </optgroup>
                                          ))}
                                        </select>

                                        <button
                                          type="button"
                                          disabled={pIdx === 0}
                                          aria-label={`Move ${play.metadata.name} up`}
                                          onClick={() =>
                                            mutateDraft((prev) =>
                                              reorderPlaysInSection(
                                                prev,
                                                activePhase.id,
                                                section.id,
                                                pIdx,
                                                pIdx - 1,
                                              ),
                                            )
                                          }
                                          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                                        >
                                          <ArrowUp className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={pIdx === validPlays.length - 1}
                                          aria-label={`Move ${play.metadata.name} down`}
                                          onClick={() =>
                                            mutateDraft((prev) =>
                                              reorderPlaysInSection(
                                                prev,
                                                activePhase.id,
                                                section.id,
                                                pIdx,
                                                pIdx + 1,
                                              ),
                                            )
                                          }
                                          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-25"
                                        >
                                          <ArrowDown className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          title="Open in Play Editor"
                                          aria-label={`Edit ${play.metadata.name}`}
                                          onClick={() => onOpenPlayInEditor(play.id)}
                                          className="rounded p-1 text-sky-300 hover:bg-sky-950/60"
                                        >
                                          <ExternalLink className="h-3 w-3" />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label={`Remove ${play.metadata.name} from ${section.name}`}
                                          onClick={() =>
                                            mutateDraft((prev) =>
                                              removePlayFromPlaybookSection(
                                                prev,
                                                activePhase.id,
                                                section.id,
                                                play.id,
                                              ),
                                            )
                                          }
                                          className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {(validPlays.length > 0 || Boolean(section.notes?.trim())) && (
                              <div className="mt-3 border-t border-[#253D63]/70 pt-2.5">
                                {isViewingMasterPlaybook ? (
                                  section.notes?.trim() ? (
                                    <p className="rounded-lg border border-[#253D63]/70 bg-[#0B172A]/60 px-2.5 py-1.5 text-[11px] whitespace-pre-wrap text-slate-300">
                                      {section.notes}
                                    </p>
                                  ) : null
                                ) : (
                                  <textarea
                                    rows={1}
                                    aria-label={`Slide notes for ${section.name}`}
                                    value={section.notes ?? ''}
                                    onChange={(e) =>
                                      mutateDraft((prev) =>
                                        setSectionNotes(
                                          prev,
                                          activePhase.id,
                                          section.id,
                                          e.target.value,
                                        ),
                                      )
                                    }
                                    placeholder="Slide teaching notes / coach tip (shown on generated slide & preview)..."
                                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] text-slate-100 placeholder-slate-500 outline-none focus:border-[#B91C1C]"
                                  />
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Add Concept Group */}
                    {!isViewingMasterPlaybook &&
                      (addingSection ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!newSectionName.trim()) return;
                            mutateDraft((prev) =>
                              addSectionToPhase(
                                prev,
                                activePhase.id,
                                newSectionName,
                                undefined,
                                newSectionTemplate,
                              ),
                            );
                            setNewSectionName('');
                            setNewSectionTemplate('auto');
                            setAddingSection(false);
                          }}
                          className="flex flex-wrap items-center gap-2 rounded-xl border border-[#253D63] bg-[#0F223D] p-3"
                        >
                          <input
                            type="text"
                            value={newSectionName}
                            onChange={(e) => setNewSectionName(e.target.value)}
                            placeholder="New concept group (e.g., Stretch, Jet, Toss, Screens)..."
                            className="min-w-[200px] flex-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                          />
                          <select
                            aria-label="Slide template for new concept group"
                            value={newSectionTemplate}
                            onChange={(e) =>
                              setNewSectionTemplate(
                                e.target.value as PlaybookGroupSlideTemplate,
                              )
                            }
                            className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-[#B91C1C]"
                          >
                            <option value="auto">Auto (1/2/3/4/6)</option>
                            {PLAYBOOK_SLIDE_TEMPLATES.map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                {tpl.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="submit"
                            className="rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-bold text-white"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAddingSection(false);
                              setNewSectionName('');
                              setNewSectionTemplate('auto');
                            }}
                            className="rounded-lg border border-[#253D63] px-3 py-1.5 text-xs font-semibold text-slate-300"
                          >
                            Cancel
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAddingSection(true)}
                          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#253D63] bg-[#0F223D]/40 py-2.5 text-xs font-semibold text-slate-300 transition hover:border-slate-400 hover:text-white"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Concept Group to {activePhase.name}</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      )}

      {/* Gather Concepts Modal */}
      {!isViewingMasterPlaybook && gatherModalOpen && (
        <GatherConceptsModal
          plays={plays}
          savedFormations={savedFormations}
          thumbnails={thumbnails}
          config={config}
          playbookFormations={selectedFormations}
          buckets={draft.phases}
          defaultBucketId={activePhase?.id ?? null}
          onApply={handleApplyGathered}
          onClose={() => setGatherModalOpen(false)}
        />
      )}

      {/* Multi-Select Play Picker Modal */}
      {!isViewingMasterPlaybook && pickerTarget && pickerSection && (
        <InstallPlayPicker
          mode="multi"
          variant="modal"
          modalTitle={`Add Plays — ${pickerTarget.sectionName}`}
          plays={plays}
          thumbnails={thumbnails}
          selectedPlayIds={pickerSection.playIds}
          maxSelection={pickerTarget.maxSelection}
          initialCategory={inferCategoryForSectionName(pickerTarget.sectionName)}
          initialFormation={pickerTarget.initialFormation}
          initialQuery={pickerTarget.initialQuery}
          scheduledElsewhereMap={stats.playScheduleMap}
          onChangeSelectedPlayIds={(nextIds) =>
            mutateDraft((prev) =>
              setPlaysInPlaybookSection(
                prev,
                pickerTarget.phaseId,
                pickerTarget.sectionId,
                nextIds,
              ),
            )
          }
          onClose={() => setPickerTarget(null)}
        />
      )}

      {/* Live Slide Preview Modal */}
      {slidePreviewTarget &&
        (() => {
          const previewBucket = draft.phases.find(
            (p) => p.id === slidePreviewTarget.phaseId,
          );
          const previewSection = previewBucket?.sections.find(
            (s) => s.id === slidePreviewTarget.sectionId,
          );
          if (!previewBucket || !previewSection) return null;
          const { manifest, slides } = generatePreviewSlidesForSection({
            plan: draft,
            bucket: previewBucket,
            section: previewSection,
            playsById,
          });
          if (slides.length === 0) return null;
          const safeIdx = Math.max(
            0,
            Math.min(slides.length - 1, slidePreviewTarget.slideIndex),
          );
          const currentSlide = slides[safeIdx];
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-6"
              onClick={() => setSlidePreviewTarget(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Slide preview for ${previewSection.name}`}
                onClick={(e) => e.stopPropagation()}
                className="flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253D63] bg-[#162C4E] px-4 py-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Slide Preview — {previewSection.name}
                    </h2>
                    <p className="text-[11px] text-slate-300">
                      Template: <strong className="text-sky-200">{currentSlide.type}</strong>
                      {slides.length > 1
                        ? ` · Slide ${safeIdx + 1} of ${slides.length}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {slides.length > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={safeIdx === 0}
                          aria-label="Previous preview slide"
                          onClick={() =>
                            setSlidePreviewTarget({
                              ...slidePreviewTarget,
                              slideIndex: safeIdx - 1,
                            })
                          }
                          className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-200 hover:text-white disabled:opacity-30"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={safeIdx === slides.length - 1}
                          aria-label="Next preview slide"
                          onClick={() =>
                            setSlidePreviewTarget({
                              ...slidePreviewTarget,
                              slideIndex: safeIdx + 1,
                            })
                          }
                          className="rounded-lg border border-[#253D63] bg-[#0B172A] p-1.5 text-slate-200 hover:text-white disabled:opacity-30"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      aria-label="Close slide preview"
                      onClick={() => setSlidePreviewTarget(null)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="bg-[#0B172A] p-4">
                  <div className="mx-auto aspect-video w-full overflow-hidden rounded-xl border border-[#253D63] bg-black">
                    <ScaledSlidePreview
                      slide={currentSlide}
                      manifest={manifest}
                      brand={draftDisplayBrand}
                      brandLogoUrl={brandLogos[draftDisplayBrand.id]}
                      playsById={playsById}
                      thumbnails={thumbnails}
                      slideNumber={safeIdx + 1}
                      totalSlides={slides.length}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
