import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Columns3,
  Copy,
  ExternalLink,
  Eye,
  FileDown,
  FilePlus2,
  FileText,
  GripVertical,
  ImageDown,
  ImagePlus,
  Layers,
  LayoutGrid,
  LayoutPanelTop,
  ListOrdered,
  Loader2,
  Lock,
  MousePointerClick,
  Palette,
  PanelTop,
  Plus,
  Presentation,
  Save,
  Scissors,
  SplitSquareHorizontal,
  Table,
  Tag,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  BrandProfile,
  FilterOptionsConfig,
  InstallManifest,
  InstallSlide,
  PlayDocument,
  PlaybookConfig,
} from '../../types/playbook';
import {
  collectInstallFilterOptions,
  createAgendaChecklistSlide,
  createConceptIntroSlide,
  createCoverSlide,
  createDiagramNotesSlide,
  createDiagramSpotlightSlide,
  createDualDiagramNotesSlide,
  createPlayCardSlide,
  createPlayComparisonSlide,
  createPlayGridSlide,
  createSectionDividerSlide,
  createTableSlide,
  createThreeColumnCardsSlide,
  createTripleDiagramNotesSlide,
  createTwoColumnNotesSlide,
  getSlideTypeLabel,
  reorderSlides,
  resolveBrandForInstall,
} from '../../utils/installDeck';
import { exportInstallToPdf } from '../../utils/exportInstallPdf';
import { GoogleSlidesExportModal } from './GoogleSlidesExportModal';
import { InstallLabelsModal, type InstallLabelsFormValue } from './InstallLabelsModal';
import { InstallsLibraryView } from './InstallsLibraryView';
import { ScaledSlidePreview } from './ScaledSlidePreview';
import { SlideInspector } from './SlideInspector';

interface InstallsViewProps {
  installs: InstallManifest[];
  selectedInstallId: string | null;
  onSelectInstallId: (installId: string | null) => void;
  plays: PlayDocument[];
  thumbnails: Record<string, string>;
  favoritePlayIds?: ReadonlySet<string>;
  config: PlaybookConfig | null;
  brandLogos: Record<string, string>;
  filterOptions: FilterOptionsConfig;
  onSaveFilterOptions: (next: FilterOptionsConfig) => Promise<void>;
  onSaveInstall: (
    manifest: InstallManifest,
    options?: { silent?: boolean },
  ) => Promise<InstallManifest>;
  onCreateInstall: (opts: {
    title: string;
    teamLevel: string;
    brandId?: string;
    teamLabels?: string[];
    topics?: string[];
  }) => Promise<InstallManifest>;
  onDuplicateInstall: (installId: string) => Promise<InstallManifest | null>;
  onDeleteInstall: (installId: string) => Promise<void>;
  onSwitchBrand: (brandId: string) => Promise<void>;
  onOpenBrandsModal: () => void;
  onOpenPlayInEditor: (playId: string) => void;
  isCoachView?: boolean;
  masterInstallIds?: Set<string>;
  masterBrands?: BrandProfile[];
  hasLocalWorkspaceFolder?: boolean;
  ownerAccessToken?: string | null;
  googleOAuthClientId?: string;
  onExportSlidePngs: (opts: {
    manifest: InstallManifest;
    brand: BrandProfile;
    brandLogoUrl?: string;
    playsById: Record<string, PlayDocument>;
    onProgress?: (current: number, total: number) => void;
  }) => Promise<{ mode: 'folder' | 'download'; count: number; targetLabel: string }>;
  onOpenGoogleSettings: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function InstallsView({
  installs,
  selectedInstallId,
  onSelectInstallId,
  plays,
  thumbnails,
  favoritePlayIds,
  config,
  brandLogos,
  filterOptions,
  onSaveFilterOptions,
  onSaveInstall,
  onCreateInstall,
  onDuplicateInstall,
  onDeleteInstall,
  onSwitchBrand,
  onOpenBrandsModal,
  onOpenPlayInEditor,
  isCoachView,
  masterInstallIds,
  masterBrands = [],
  hasLocalWorkspaceFolder,
  ownerAccessToken,
  googleOAuthClientId,
  onExportSlidePngs,
  onOpenGoogleSettings,
  onNotify,
}: InstallsViewProps) {
  const activeInstallSource = useMemo(() => {
    if (!selectedInstallId) return null;
    return installs.find((i) => i.id === selectedInstallId) ?? null;
  }, [installs, selectedInstallId]);

  const sourceSyncKey = activeInstallSource
    ? `${activeInstallSource.id}:${activeInstallSource.updatedAt}`
    : 'none';
  const [lastSyncKey, setLastSyncKey] = useState<string>(sourceSyncKey);
  const [draft, setDraft] = useState<InstallManifest | null>(() =>
    activeInstallSource ? structuredClone(activeInstallSource) : null,
  );
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(
    () => activeInstallSource?.slides[0]?.id ?? null,
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newSeasonDate, setNewSeasonDate] = useState('');
  const [labelsModalOpen, setLabelsModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfProgressText, setPdfProgressText] = useState('');
  const [exportingPngs, setExportingPngs] = useState(false);
  const [pngProgressText, setPngProgressText] = useState('');
  const [slidesModalOpen, setSlidesModalOpen] = useState(false);
  const [duplicatingMaster, setDuplicatingMaster] = useState(false);

  // Sync draft when the selected manifest changes externally (e.g., Library Add/Open or brand switch)
  if (sourceSyncKey !== lastSyncKey) {
    setLastSyncKey(sourceSyncKey);
    if (!activeInstallSource) {
      setDraft(null);
      setSelectedSlideId(null);
    } else {
      setDraft(structuredClone(activeInstallSource));
      setSelectedSlideId((prevId) =>
        prevId && activeInstallSource.slides.some((s) => s.id === prevId)
          ? prevId
          : (activeInstallSource.slides[0]?.id ?? null),
      );
    }
    setDirty(false);
  }

  const playsById = useMemo(() => {
    const map: Record<string, PlayDocument> = {};
    for (const play of plays) {
      map[play.id] = play;
    }
    return map;
  }, [plays]);

  const brands: BrandProfile[] = useMemo(() => config?.brands ?? [], [config?.brands]);
  const lookupBrands: BrandProfile[] = useMemo(() => {
    const seen = new Set(brands.map((b) => b.id));
    const extras = masterBrands.filter((b) => !seen.has(b.id));
    return extras.length > 0 ? [...brands, ...extras] : brands;
  }, [brands, masterBrands]);
  const isViewingMasterInstall = Boolean(
    isCoachView && activeInstallSource && masterInstallIds?.has(activeInstallSource.id),
  );
  const activeBrand = resolveBrandForInstall(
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
    draft?.brandId,
  );
  const activeBrandLogoUrl = brandLogos[activeBrand.id];
  const availableLabelOptions = useMemo(
    () =>
      collectInstallFilterOptions(
        installs,
        brands,
        filterOptions.installTeams,
        filterOptions.installTopics,
      ),
    [installs, brands, filterOptions.installTeams, filterOptions.installTopics],
  );

  const selectedSlideIndex = useMemo(() => {
    if (!draft || draft.slides.length === 0) return -1;
    const idx = draft.slides.findIndex((s) => s.id === selectedSlideId);
    return idx >= 0 ? idx : 0;
  }, [draft, selectedSlideId]);

  const selectedSlide =
    draft && selectedSlideIndex >= 0 ? draft.slides[selectedSlideIndex] : null;

  const referencedPlayIds = useMemo(() => {
    if (!selectedSlide) return [];
    const ids: string[] = [];
    switch (selectedSlide.type) {
      case 'diagram-notes':
      case 'diagram-spotlight':
      case 'play-card':
        if (selectedSlide.playId) ids.push(selectedSlide.playId);
        break;
      case 'dual-diagram-notes':
        if (selectedSlide.topPlayId) ids.push(selectedSlide.topPlayId);
        if (selectedSlide.bottomPlayId) ids.push(selectedSlide.bottomPlayId);
        break;
      case 'triple-diagram-notes':
        for (const slot of selectedSlide.slots) {
          if (slot.playId) ids.push(slot.playId);
        }
        break;
      case 'play-comparison':
        if (selectedSlide.leftPlayId) ids.push(selectedSlide.leftPlayId);
        if (selectedSlide.rightPlayId) ids.push(selectedSlide.rightPlayId);
        break;
      case 'play-grid':
        for (const id of selectedSlide.playIds) {
          if (id) ids.push(id);
        }
        break;
      default:
        break;
    }
    return Array.from(new Set(ids));
  }, [selectedSlide]);

  const commitDraft = async (next: InstallManifest, autoSave = false) => {
    if (isViewingMasterInstall) return;
    setDraft(next);
    if (autoSave) {
      const saved = await onSaveInstall(next, { silent: true });
      setDraft(structuredClone(saved));
      setDirty(false);
    } else {
      setDirty(true);
    }
  };

  const handleSaveManual = async () => {
    if (!draft || isViewingMasterInstall) return;
    setSaving(true);
    try {
      const saved = await onSaveInstall(draft);
      setDraft(structuredClone(saved));
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateMasterToEdit = async () => {
    if (!draft) return;
    setDuplicatingMaster(true);
    try {
      const copy = await onDuplicateInstall(draft.id);
      if (copy) {
        onSelectInstallId(copy.id);
        setSelectedSlideId(copy.slides[0]?.id ?? null);
      }
    } finally {
      setDuplicatingMaster(false);
    }
  };

  const handleCreateNewDeck = async (value: InstallLabelsFormValue) => {
    const created = await onCreateInstall({
      title: value.title,
      teamLevel: value.teamLevel,
      brandId: value.brandId,
      teamLabels: value.teamLabels,
      topics: value.topics,
    });
    onSelectInstallId(created.id);
    setSelectedSlideId(created.slides[0]?.id ?? null);
  };

  const handleSaveLabels = async (value: InstallLabelsFormValue) => {
    if (!draft || isViewingMasterInstall) return;
    await commitDraft(
      {
        ...draft,
        title: value.title,
        brandId: value.brandId,
        teamLevel: value.teamLevel,
        seasonDate: value.seasonDate,
        teamLabels: value.teamLabels,
        topics: value.topics,
      },
      true,
    );
  };

  const handleBackToLibrary = async () => {
    if (draft && dirty && !isViewingMasterInstall) {
      await onSaveInstall(draft, { silent: true });
      setDirty(false);
    }
    onSelectInstallId(null);
  };

  const handleAddSlide = (slide: InstallSlide) => {
    if (!draft || isViewingMasterInstall) return;
    const insertAt =
      selectedSlideIndex >= 0 ? selectedSlideIndex + 1 : draft.slides.length;
    const nextSlides = [...draft.slides];
    nextSlides.splice(insertAt, 0, slide);
    setSelectedSlideId(slide.id);
    void commitDraft({ ...draft, slides: nextSlides }, true);
  };

  const handleUpdateSlide = (updated: InstallSlide) => {
    if (!draft || isViewingMasterInstall) return;
    const nextSlides = draft.slides.map((s) => (s.id === updated.id ? updated : s));
    setDraft({ ...draft, slides: nextSlides });
    setDirty(true);
  };

  const handleReorder = (fromIndex: number, toIndex: number) => {
    if (!draft || isViewingMasterInstall || fromIndex === toIndex) return;
    const nextSlides = reorderSlides(draft.slides, fromIndex, toIndex);
    void commitDraft({ ...draft, slides: nextSlides }, true);
  };

  const handleDuplicateSlide = (index: number) => {
    if (!draft || isViewingMasterInstall) return;
    const source = draft.slides[index];
    if (!source) return;
    const clone: InstallSlide = {
      ...structuredClone(source),
      id: crypto.randomUUID(),
    };
    const nextSlides = [...draft.slides];
    nextSlides.splice(index + 1, 0, clone);
    setSelectedSlideId(clone.id);
    void commitDraft({ ...draft, slides: nextSlides }, true);
  };

  const handleDeleteSlide = (index: number) => {
    if (!draft || isViewingMasterInstall) return;
    const removed = draft.slides[index];
    const nextSlides = draft.slides.filter((_, idx) => idx !== index);
    if (removed?.id === selectedSlideId) {
      const nextActive = nextSlides[Math.min(index, nextSlides.length - 1)] ?? null;
      setSelectedSlideId(nextActive?.id ?? null);
    }
    void commitDraft({ ...draft, slides: nextSlides }, true);
  };

  const handleChangeDeckBrand = async (nextBrandId: string) => {
    if (isViewingMasterInstall) return;
    await onSwitchBrand(nextBrandId);
    if (!draft) return;
    await commitDraft({ ...draft, brandId: nextBrandId }, true);
  };

  const handleConfirmDeleteInstall = async () => {
    if (!draft || isViewingMasterInstall) return;
    const deletedId = draft.id;
    setConfirmDeleteOpen(false);
    await onDeleteInstall(deletedId);
    onSelectInstallId(null);
  };

  const handleExportPdf = async () => {
    if (!draft || draft.slides.length === 0) return;
    setExportingPdf(true);
    setPdfProgressText(`0/${draft.slides.length}`);
    try {
      const result = await exportInstallToPdf({
        manifest: draft,
        brand: activeBrand,
        brandLogoUrl: activeBrandLogoUrl,
        playsById,
        thumbnails,
        onProgress: (current, total) => setPdfProgressText(`${current}/${total}`),
      });
      onNotify(
        'success',
        `Exported ${result.pageCount}-slide PDF (${result.fileName})`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PDF export failed.';
      onNotify('error', msg);
    } finally {
      setExportingPdf(false);
      setPdfProgressText('');
    }
  };

  const handleExportSlidePngs = async () => {
    if (!draft || draft.slides.length === 0) return;
    setExportingPngs(true);
    setPngProgressText(`0/${draft.slides.length}`);
    try {
      const result = await onExportSlidePngs({
        manifest: draft,
        brand: activeBrand,
        brandLogoUrl: activeBrandLogoUrl,
        playsById,
        onProgress: (current, total) => setPngProgressText(`${current}/${total}`),
      });
      onNotify(
        'success',
        result.mode === 'folder'
          ? `Saved ${result.count} slide PNGs to ${result.targetLabel}`
          : `Downloaded ${result.count} slide PNGs`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PNG export failed.';
      onNotify('error', msg);
    } finally {
      setExportingPngs(false);
      setPngProgressText('');
    }
  };

  // Library mode when no specific install is selected
  if (!activeInstallSource || !draft) {
    return (
      <InstallsLibraryView
        installs={installs}
        brands={brands}
        masterBrands={masterBrands}
        isCoachView={isCoachView}
        masterInstallIds={masterInstallIds}
        activeBrandId={config?.activeBrandId}
        brandLogos={brandLogos}
        playsById={playsById}
        thumbnails={thumbnails}
        filterOptions={filterOptions}
        onSaveFilterOptions={onSaveFilterOptions}
        onOpenInstall={(id) => onSelectInstallId(id)}
        onCreateInstall={onCreateInstall}
        onSaveInstall={(manifest) => onSaveInstall(manifest)}
        onDuplicateInstall={onDuplicateInstall}
        onDeleteInstall={onDeleteInstall}
      />
    );
  }

  const labelCount = (draft.teamLabels?.length ?? 0) + (draft.topics?.length ?? 0);

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#0B172A]">
      {/* Top Install Builder Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#253D63] bg-[#0F223D]/90 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-back-to-installs-library"
            type="button"
            onClick={() => void handleBackToLibrary()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Installs</span>
          </button>

          <button
            id="btn-new-install"
            type="button"
            onClick={() => {
              setNewSeasonDate(new Date().toISOString().slice(0, 10));
              setNewModalOpen(true);
            }}
            title="Create another install deck"
            className="inline-flex items-center gap-1 rounded-lg bg-[#B91C1C] px-2.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-[#991B1B]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">New</span>
          </button>

          {isViewingMasterInstall ? (
            <div className="flex flex-wrap items-center gap-2 pl-1">
              <span className="inline-flex items-center gap-1 rounded border border-sky-400/50 bg-sky-950/70 px-2 py-0.5 text-[10px] font-bold tracking-wide text-sky-200 uppercase">
                <Lock className="h-3 w-3 text-sky-400" />
                <span>Master · View Only</span>
              </span>
              <span className="text-sm font-bold text-white">{draft.title}</span>
              {(draft.teamLevel || draft.seasonDate) && (
                <span className="text-xs text-slate-400">
                  {[draft.teamLevel, draft.seasonDate].filter(Boolean).join(' · ')}
                </span>
              )}
            </div>
          ) : (
            <>
              <input
                id="input-install-title"
                type="text"
                aria-label="Install title"
                value={draft.title}
                onChange={(e) => {
                  setDraft({ ...draft, title: e.target.value });
                  setDirty(true);
                }}
                placeholder="Install Title"
                className="w-48 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs font-semibold text-white outline-none focus:border-[#B91C1C]"
              />

              <input
                id="input-install-team-level"
                type="text"
                aria-label="Team level"
                value={draft.teamLevel}
                onChange={(e) => {
                  setDraft({ ...draft, teamLevel: e.target.value });
                  setDirty(true);
                }}
                placeholder="Level (Varsity)"
                className="w-24 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-[#B91C1C]"
              />

              <input
                id="input-install-season-date"
                type="date"
                aria-label="Season or install date"
                value={draft.seasonDate}
                onChange={(e) => {
                  setDraft({ ...draft, seasonDate: e.target.value });
                  setDirty(true);
                }}
                className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-[#B91C1C]"
              />

              <button
                id="btn-edit-install-labels"
                type="button"
                onClick={() => setLabelsModalOpen(true)}
                title="Edit team & topic labels"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:border-sky-400 hover:text-white"
              >
                <Tag className="h-3.5 w-3.5" />
                <span>Labels</span>
                {labelCount > 0 && (
                  <span className="rounded-full bg-sky-600/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    {labelCount}
                  </span>
                )}
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Brand Switcher (editable) / Pill (read-only Master) */}
          <div className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-2 py-1">
            <span
              className="h-3 w-3 rounded-xs border border-white/25"
              style={{ backgroundColor: activeBrand.primaryColor }}
            />
            <span
              className="h-3 w-3 rounded-xs border border-white/25"
              style={{ backgroundColor: activeBrand.accentColor }}
            />
            {isViewingMasterInstall ? (
              <span className="px-0.5 text-xs font-semibold text-slate-200">
                {activeBrand.name}
              </span>
            ) : (
              <select
                id="select-install-brand"
                aria-label="Select brand profile"
                value={activeBrand.id}
                onChange={(e) => void handleChangeDeckBrand(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white outline-none"
              >
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.id} className="bg-[#0F223D] text-white">
                    {brand.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!isViewingMasterInstall && (
            <button
              id="btn-open-brands-modal"
              type="button"
              onClick={onOpenBrandsModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-slate-400 hover:text-white"
            >
              <Palette className="h-3.5 w-3.5 text-red-400" />
              <span>Brands</span>
            </button>
          )}

          {draft && (
            <>
              <button
                id="btn-export-pdf"
                type="button"
                disabled={exportingPdf || draft.slides.length === 0}
                onClick={() => void handleExportPdf()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white transition disabled:opacity-45 ${
                  isCoachView
                    ? 'bg-[#B91C1C] shadow hover:bg-[#991B1B]'
                    : 'border border-[#253D63] bg-[#162C4E] hover:border-slate-400 hover:bg-[#1E3A64]'
                }`}
              >
                {exportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                ) : (
                  <FileDown
                    className={`h-3.5 w-3.5 ${isCoachView ? 'text-white' : 'text-emerald-400'}`}
                  />
                )}
                <span>
                  {exportingPdf
                    ? `PDF ${pdfProgressText}`
                    : isCoachView
                      ? 'Download 16:9 PDF'
                      : 'Export PDF'}
                </span>
              </button>

              <button
                id="btn-export-slide-pngs"
                type="button"
                disabled={exportingPngs || draft.slides.length === 0}
                onClick={() => void handleExportSlidePngs()}
                title={
                  hasLocalWorkspaceFolder
                    ? 'Export 1920x1080 slide PNGs to your local /exports/ folder'
                    : 'Download 1920x1080 slide PNGs'
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-sky-400 hover:bg-[#1E3A64] disabled:opacity-45"
              >
                {exportingPngs ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                ) : (
                  <ImageDown className="h-3.5 w-3.5 text-sky-400" />
                )}
                <span>
                  {exportingPngs
                    ? `PNG ${pngProgressText}`
                    : hasLocalWorkspaceFolder
                      ? 'Export PNGs to Folder'
                      : 'Export PNGs'}
                </span>
              </button>

              {!isCoachView && (
                <button
                  id="btn-export-slides"
                  type="button"
                  disabled={draft.slides.length === 0}
                  onClick={() => setSlidesModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-amber-400 hover:bg-[#1E3A64] disabled:opacity-45"
                >
                  <Presentation className="h-3.5 w-3.5 text-amber-400" />
                  <span>Google Slides</span>
                </button>
              )}

              {isViewingMasterInstall ? (
                <button
                  id="btn-duplicate-master-install"
                  type="button"
                  disabled={duplicatingMaster}
                  onClick={() => void handleDuplicateMasterToEdit()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-sky-500 disabled:opacity-60"
                >
                  {duplicatingMaster ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{duplicatingMaster ? 'Duplicating...' : 'Duplicate to Edit'}</span>
                </button>
              ) : (
                <>
                  <button
                    id="btn-save-install"
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveManual()}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shadow transition ${
                      dirty
                        ? 'bg-[#B91C1C] text-white hover:bg-[#991B1B]'
                        : 'border border-[#253D63] bg-[#162C4E] text-emerald-300 hover:bg-[#1E3A64]'
                    }`}
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{saving ? 'Saving...' : dirty ? 'Save Install*' : 'Saved'}</span>
                  </button>

                  <button
                    id="btn-delete-install"
                    type="button"
                    aria-label="Delete install deck"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="rounded-lg border border-[#253D63] p-1.5 text-slate-400 transition hover:border-red-500/60 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Read-Only Master Install Banner */}
      {isViewingMasterInstall && draft && (
        <div
          data-testid="banner-readonly-master-install"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-500/35 bg-sky-950/45 px-4 py-2 text-xs text-sky-100"
        >
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-sky-400" />
            <span>
              <strong className="text-white">Read-Only Master Install.</strong> You can
              browse all slides and export PDF/PNGs. Duplicate this deck to edit your own
              independent copy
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

      {/* Main Builder Area */}
      {!draft ? (
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-md rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/70 p-10 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#162C4E] text-red-400">
              <Presentation className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Build a 16:9 Install Deck
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Build decks with Openers (Cover, Divider, Agenda), Text &amp; Rules
              (Intro, 2-Col, 3-Col), Diagram + Text layouts (Diag+Txt, Hero+Txt,
              2 Diag+Txt, 3 Diag+Txt), and Play Sheets (1-Play, Compare, Grid) styled with your
              active team brand profile.
            </p>
            <button
              id="btn-empty-new-install"
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#991B1B]"
            >
              <Plus className="h-4 w-4" />
              <span>Create First Install Deck</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {/* Left Rail: Slide Add + Drag-and-Drop Reorderable Slide List */}
          <aside className="flex max-h-72 shrink-0 flex-col border-b border-[#253D63] bg-[#0F223D]/80 lg:max-h-none lg:w-64 lg:border-r lg:border-b-0 xl:w-72">
            {isViewingMasterInstall ? (
              <div className="flex items-center justify-between border-b border-[#253D63] px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                    Slides
                  </span>
                  <span className="rounded border border-sky-500/40 bg-sky-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                    Read-Only
                  </span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">
                  {draft.slides.length} {draft.slides.length === 1 ? 'slide' : 'slides'}
                </span>
              </div>
            ) : (
            <div className="border-b border-[#253D63] p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Add Slide Layout
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {draft.slides.length} slides
                </span>
              </div>
              <div className="space-y-2">
                <div>
                  <span className="mb-1 block text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    Openers
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      id="btn-add-slide-cover"
                      type="button"
                      onClick={() =>
                        handleAddSlide(createCoverSlide(draft.title, draft.teamLevel))
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-red-400" />
                      <span>Cover</span>
                    </button>
                    <button
                      id="btn-add-slide-divider"
                      type="button"
                      onClick={() => handleAddSlide(createSectionDividerSlide())}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <Scissors className="h-3.5 w-3.5 text-red-400" />
                      <span>Divider</span>
                    </button>
                    <button
                      id="btn-add-slide-agenda"
                      type="button"
                      onClick={() => handleAddSlide(createAgendaChecklistSlide())}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <ListOrdered className="h-3.5 w-3.5 text-sky-400" />
                      <span>Agenda</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    Text &amp; Rules
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      id="btn-add-slide-concept-intro"
                      type="button"
                      onClick={() => handleAddSlide(createConceptIntroSlide())}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <FileText className="h-3.5 w-3.5 text-sky-400" />
                      <span>Intro</span>
                    </button>
                    <button
                      id="btn-add-slide-two-column"
                      type="button"
                      onClick={() => handleAddSlide(createTwoColumnNotesSlide())}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <Columns2 className="h-3.5 w-3.5 text-sky-400" />
                      <span>2-Col</span>
                    </button>
                    <button
                      id="btn-add-slide-three-column"
                      type="button"
                      onClick={() => handleAddSlide(createThreeColumnCardsSlide())}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <Columns3 className="h-3.5 w-3.5 text-sky-400" />
                      <span>3-Col</span>
                    </button>
                    <button
                      id="btn-add-slide-table"
                      type="button"
                      onClick={() => handleAddSlide(createTableSlide())}
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <Table className="h-3.5 w-3.5 text-sky-400" />
                      <span>Table</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    Text + Diagrams
                  </span>
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      id="btn-add-slide-diagram-notes"
                      type="button"
                      onClick={() =>
                        handleAddSlide(createDiagramNotesSlide(plays[0]?.id ?? ''))
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Diag+Txt</span>
                    </button>
                    <button
                      id="btn-add-slide-diagram-spotlight"
                      type="button"
                      onClick={() =>
                        handleAddSlide(createDiagramSpotlightSlide(plays[0]?.id ?? ''))
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <PanelTop className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Hero+Txt</span>
                    </button>
                    <button
                      id="btn-add-slide-dual-diagram"
                      type="button"
                      onClick={() =>
                        handleAddSlide(
                          createDualDiagramNotesSlide(
                            plays[0]?.id ?? '',
                            plays[1]?.id ?? plays[0]?.id ?? '',
                          ),
                        )
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <Layers className="h-3.5 w-3.5 text-emerald-400" />
                      <span>2 Diag+Txt</span>
                    </button>
                    <button
                      id="btn-add-slide-triple-diagram"
                      type="button"
                      onClick={() =>
                        handleAddSlide(
                          createTripleDiagramNotesSlide(
                            plays[0]?.id ?? '',
                            plays[1]?.id ?? plays[0]?.id ?? '',
                            plays[2]?.id ?? plays[1]?.id ?? plays[0]?.id ?? '',
                          ),
                        )
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <LayoutPanelTop className="h-3.5 w-3.5 text-emerald-400" />
                      <span>3 Diag+Txt</span>
                    </button>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-[9px] font-bold tracking-wider text-slate-500 uppercase">
                    Play Sheets
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      id="btn-add-slide-play-card"
                      type="button"
                      onClick={() =>
                        handleAddSlide(createPlayCardSlide(plays[0]?.id ?? ''))
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <FilePlus2 className="h-3.5 w-3.5 text-amber-400" />
                      <span>1-Play</span>
                    </button>
                    <button
                      id="btn-add-slide-play-comparison"
                      type="button"
                      onClick={() =>
                        handleAddSlide(
                          createPlayComparisonSlide(
                            plays[0]?.id ?? '',
                            plays[1]?.id ?? plays[0]?.id ?? '',
                          ),
                        )
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <SplitSquareHorizontal className="h-3.5 w-3.5 text-amber-400" />
                      <span>Compare</span>
                    </button>
                    <button
                      id="btn-add-slide-play-grid"
                      type="button"
                      onClick={() =>
                        handleAddSlide(
                          createPlayGridSlide(
                            '2x2',
                            'Concept Overview',
                            plays.slice(0, 4).map((p) => p.id),
                          ),
                        )
                      }
                      className="flex flex-col items-center gap-0.5 rounded-lg border border-[#253D63] bg-[#0B172A] px-1.5 py-1.5 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                    >
                      <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
                      <span>Grid</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
            )}

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {draft.slides.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#253D63] bg-[#0B172A]/60 p-4 text-center text-xs text-slate-400">
                  No slides yet. Pick an opener, text/rules layout, diagram + text slide,
                  or play sheet above.
                </div>
              ) : (
                draft.slides.map((slide, idx) => {
                  const isSelected = selectedSlide?.id === slide.id;
                  const isDragOver = dragOverIndex === idx && dragIndex !== idx;

                  return (
                    <div
                      key={slide.id}
                      draggable={!isViewingMasterInstall}
                      onDragStart={
                        isViewingMasterInstall
                          ? undefined
                          : (e) => {
                              setDragIndex(idx);
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', String(idx));
                            }
                      }
                      onDragOver={
                        isViewingMasterInstall
                          ? undefined
                          : (e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (dragOverIndex !== idx) setDragOverIndex(idx);
                            }
                      }
                      onDrop={
                        isViewingMasterInstall
                          ? undefined
                          : (e) => {
                              e.preventDefault();
                              const from =
                                dragIndex ??
                                Number.parseInt(e.dataTransfer.getData('text/plain'), 10);
                              setDragIndex(null);
                              setDragOverIndex(null);
                              if (!Number.isNaN(from) && from !== idx) {
                                handleReorder(from, idx);
                              }
                            }
                      }
                      onDragEnd={
                        isViewingMasterInstall
                          ? undefined
                          : () => {
                              setDragIndex(null);
                              setDragOverIndex(null);
                            }
                      }
                      className={`group rounded-xl border p-2 transition ${
                        isSelected
                          ? 'border-[#B91C1C] bg-[#162C4E] shadow-md'
                          : isDragOver
                            ? 'border-amber-400 bg-[#162C4E]/60'
                            : 'border-[#253D63] bg-[#0B172A]/80 hover:border-slate-500'
                      }`}
                    >
                      <button
                        id={`btn-select-slide-${idx}`}
                        type="button"
                        onClick={() => setSelectedSlideId(slide.id)}
                        className="block w-full text-left"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-1 text-[11px]">
                          <span className="flex items-center gap-1 font-bold text-white">
                            {!isViewingMasterInstall && (
                              <GripVertical className="h-3.5 w-3.5 cursor-grab text-slate-400" />
                            )}
                            <span>#{idx + 1}</span>
                            <span className="text-slate-300">{getSlideTypeLabel(slide)}</span>
                          </span>
                        </div>
                        <div className="aspect-video w-full overflow-hidden rounded-md border border-[#253D63] bg-slate-900">
                          <ScaledSlidePreview
                            slide={slide}
                            manifest={draft}
                            brand={activeBrand}
                            brandLogoUrl={activeBrandLogoUrl}
                            playsById={playsById}
                            thumbnails={thumbnails}
                            slideNumber={idx + 1}
                            totalSlides={draft.slides.length}
                          />
                        </div>
                      </button>

                      {!isViewingMasterInstall && (
                        <div className="mt-1.5 flex items-center justify-end gap-1">
                          <button
                            id={`btn-slide-up-${idx}`}
                            type="button"
                            title="Move slide up"
                            disabled={idx === 0}
                            onClick={() => handleReorder(idx, idx - 1)}
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            id={`btn-slide-down-${idx}`}
                            type="button"
                            title="Move slide down"
                            disabled={idx === draft.slides.length - 1}
                            onClick={() => handleReorder(idx, idx + 1)}
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            id={`btn-slide-dup-${idx}`}
                            type="button"
                            title="Duplicate slide"
                            onClick={() => handleDuplicateSlide(idx)}
                            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            id={`btn-slide-del-${idx}`}
                            type="button"
                            title="Remove slide"
                            onClick={() => handleDeleteSlide(idx)}
                            className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Center: Live 16:9 Stage */}
          <main className="flex min-h-[340px] min-w-0 flex-1 flex-col overflow-hidden bg-[#08111F] p-3 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[#0F223D] px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
                  16:9 Live Preview · 1920×1080
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-950/50 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                  {isViewingMasterInstall ? (
                    <>
                      <Eye className="h-3 w-3" />
                      <span>Read-Only Master Preview</span>
                    </>
                  ) : (
                    <>
                      <MousePointerClick className="h-3 w-3" />
                      <span>Click any text on slide to edit</span>
                    </>
                  )}
                </span>
                <span className="text-slate-400">
                  Brand: <strong className="text-white">{activeBrand.name}</strong>
                </span>
              </div>

              {draft.slides.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    id="btn-prev-slide"
                    type="button"
                    disabled={selectedSlideIndex <= 0}
                    onClick={() => {
                      const prev = draft.slides[selectedSlideIndex - 1];
                      if (prev) setSelectedSlideId(prev.id);
                    }}
                    className="rounded-lg border border-[#253D63] bg-[#0F223D] p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="font-mono text-xs text-slate-200">
                    Slide {selectedSlideIndex + 1} of {draft.slides.length}
                  </span>
                  <button
                    id="btn-next-slide"
                    type="button"
                    disabled={selectedSlideIndex >= draft.slides.length - 1}
                    onClick={() => {
                      const next = draft.slides[selectedSlideIndex + 1];
                      if (next) setSelectedSlideId(next.id);
                    }}
                    className="rounded-lg border border-[#253D63] bg-[#0F223D] p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-1 items-center justify-center overflow-hidden">
              {selectedSlide ? (
                <div className="h-full w-full overflow-hidden rounded-xl border border-[#253D63] bg-[#0B172A] p-3 shadow-2xl">
                  <ScaledSlidePreview
                    slide={selectedSlide}
                    manifest={draft}
                    brand={activeBrand}
                    brandLogoUrl={activeBrandLogoUrl}
                    playsById={playsById}
                    thumbnails={thumbnails}
                    slideNumber={selectedSlideIndex + 1}
                    totalSlides={draft.slides.length}
                    interactive={!isViewingMasterInstall}
                    onUpdateSlide={isViewingMasterInstall ? undefined : handleUpdateSlide}
                  />
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#253D63] bg-[#0F223D]/60 px-8 py-12 text-center text-sm text-slate-400">
                  Add a slide from the left rail to preview your 16:9 deck.
                </div>
              )}
            </div>
          </main>

          {/* Right Rail: Slide Inspector (editable) or Read-Only Slide Details */}
          {isViewingMasterInstall ? (
            <aside className="flex w-full shrink-0 flex-col border-t border-[#253D63] bg-[#0F223D]/85 lg:w-80 lg:border-t-0 lg:border-l">
              <div className="flex items-center justify-between border-b border-[#253D63] px-4 py-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-sky-400" />
                  <h2 className="text-xs font-bold tracking-wider text-slate-200 uppercase">
                    Slide Details
                  </h2>
                </div>
                {selectedSlide && (
                  <span className="rounded bg-[#0B172A] px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                    #{selectedSlideIndex + 1} · {getSlideTypeLabel(selectedSlide)}
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
                {(draft.teamLabels?.length ?? 0) > 0 || (draft.topics?.length ?? 0) > 0 ? (
                  <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
                    <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Deck Labels
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(draft.teamLabels ?? []).map((team) => (
                        <span
                          key={`ro-team-${team}`}
                          className="rounded border border-sky-500/40 bg-sky-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200"
                        >
                          {team}
                        </span>
                      ))}
                      {(draft.topics ?? []).map((topic) => (
                        <span
                          key={`ro-topic-${topic}`}
                          className="rounded border border-amber-500/40 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200"
                        >
                          {topic}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    Plays on This Slide
                  </span>
                  {referencedPlayIds.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-[#253D63] bg-[#0B172A]/40 px-3 py-3 text-[11px] text-slate-400">
                      This slide does not reference any plays.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {referencedPlayIds.map((pid) => {
                        const playDoc = playsById[pid];
                        const thumb = thumbnails[pid];
                        return (
                          <div
                            key={pid}
                            className="flex items-center gap-2.5 rounded-lg border border-[#253D63] bg-[#0B172A]/70 p-2"
                          >
                            <div className="h-11 w-16 shrink-0 overflow-hidden rounded border border-[#253D63] bg-slate-900">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={playDoc?.metadata.name ?? 'Play preview'}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[9px] text-slate-500">
                                  No PNG
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-white">
                                {playDoc?.metadata.name ?? 'Missing Play'}
                              </p>
                              {playDoc && (
                                <button
                                  type="button"
                                  onClick={() => onOpenPlayInEditor(pid)}
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  <span>View Play</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 rounded-xl border border-sky-500/35 bg-sky-950/35 p-3.5">
                  <p className="leading-relaxed text-[11px] text-sky-100">
                    This is a read-only Master Install. Duplicating creates an
                    independent local copy you can freely edit, reorder, rebrand, and
                    export without affecting the Master deck.
                  </p>
                  <button
                    type="button"
                    disabled={duplicatingMaster}
                    onClick={() => void handleDuplicateMasterToEdit()}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-3 py-2 text-xs font-semibold text-white shadow transition hover:bg-sky-500 disabled:opacity-60"
                  >
                    {duplicatingMaster ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{duplicatingMaster ? 'Duplicating...' : 'Duplicate to Edit'}</span>
                  </button>
                </div>
              </div>
            </aside>
          ) : (
            <SlideInspector
              slide={selectedSlide}
              plays={plays}
              thumbnails={thumbnails}
              favoritePlayIds={favoritePlayIds}
              onUpdateSlide={handleUpdateSlide}
              onOpenPlayInEditor={onOpenPlayInEditor}
            />
          )}
        </div>
      )}

      {/* New Install Modal */}
      {newModalOpen && (
        <InstallLabelsModal
          mode="create"
          brands={brands}
          initialValue={{
            title: '',
            brandId: config?.activeBrandId ?? brands[0]?.id ?? 'default-studio',
            teamLevel: 'Varsity',
            seasonDate: newSeasonDate,
            teamLabels: [],
            topics: [],
          }}
          availableTeams={availableLabelOptions.teams}
          availableTopics={availableLabelOptions.topics}
          filterOptions={filterOptions}
          onSaveFilterOptions={onSaveFilterOptions}
          onSubmit={handleCreateNewDeck}
          onClose={() => setNewModalOpen(false)}
        />
      )}

      {/* Edit Active Install Labels Modal */}
      {labelsModalOpen && (
        <InstallLabelsModal
          mode="edit"
          brands={brands}
          initialValue={{
            title: draft.title,
            brandId: draft.brandId,
            teamLevel: draft.teamLevel,
            seasonDate: draft.seasonDate,
            teamLabels: draft.teamLabels ?? [],
            topics: draft.topics ?? [],
          }}
          availableTeams={availableLabelOptions.teams}
          availableTopics={availableLabelOptions.topics}
          filterOptions={filterOptions}
          onSaveFilterOptions={onSaveFilterOptions}
          onSubmit={handleSaveLabels}
          onClose={() => setLabelsModalOpen(false)}
        />
      )}

      {/* Google Slides Export Modal (Owner / Local Modes only) */}
      {!isCoachView && slidesModalOpen && draft && (
        <GoogleSlidesExportModal
          manifest={draft}
          brand={activeBrand}
          brandLogoUrl={activeBrandLogoUrl}
          playsById={playsById}
          thumbnails={thumbnails}
          googleOAuthClientId={googleOAuthClientId}
          accessTokenOverride={ownerAccessToken ?? undefined}
          onOpenSettings={onOpenGoogleSettings}
          onPresentationSaved={async (presentationId) => {
            await commitDraft({ ...draft, presentationId }, true);
          }}
          onClose={() => setSlidesModalOpen(false)}
        />
      )}

      {/* Confirm Delete Install Modal */}
      {confirmDeleteOpen && draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-install-title"
            className="w-full max-w-sm rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
          >
            <h2 id="delete-install-title" className="text-base font-bold text-white">
              Delete Install Deck?
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Remove <strong className="text-white">{draft.title}</strong> from{' '}
              <code className="font-mono text-xs">/installs/</code>? Your plays in{' '}
              <code className="font-mono text-xs">/plays/</code> will not be deleted.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                id="btn-cancel-delete-install"
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-delete-install"
                type="button"
                onClick={() => void handleConfirmDeleteInstall()}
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
