import { Check, Layers, Plus, Search, Sparkles, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PLAYBOOK_BUCKET_CATEGORIES,
  type FormationTemplate,
  type PlayDocument,
  type PlaybookBucketCategory,
  type PlaybookConfig,
  type PlaybookGroupSlideTemplate,
  type PlaybookPhase,
} from '../../types/playbook';
import { getPlayCategory } from '../../utils/defaults';
import {
  PLAYBOOK_SLIDE_TEMPLATES,
  chunkPlayIdsForSlideSizes,
  collectAvailableConcepts,
  collectAvailableFormations,
  collectUnlockedCombinedFormations,
  gatherConceptVariations,
  getDefaultTemplateForPlayCount,
  getPrimaryFormationLabel,
  getSlideTemplateMeta,
  type ApplyGatheredConceptsOptions,
} from '../../utils/playbookBuilder';

interface GatherConceptsModalProps {
  plays: PlayDocument[];
  savedFormations?: FormationTemplate[];
  thumbnails: Record<string, string>;
  config: PlaybookConfig | null;
  playbookFormations: string[];
  buckets: PlaybookPhase[];
  defaultBucketId: string | null;
  onApply: (opts: ApplyGatheredConceptsOptions, nextFormations?: string[]) => void;
  onClose: () => void;
}

type DestinationMode =
  | 'into-bucket-grouped'
  | 'new-combined-bucket'
  | 'new-buckets-per-concept';

export function GatherConceptsModal({
  plays,
  savedFormations = [],
  thumbnails,
  config,
  playbookFormations,
  buckets,
  defaultBucketId,
  onApply,
  onClose,
}: GatherConceptsModalProps) {
  const [formationScope, setFormationScope] = useState<'selected' | 'all'>(() =>
    playbookFormations.length > 0 ? 'selected' : 'all',
  );
  const [selectedFormations, setSelectedFormations] = useState<string[]>(
    () => [...playbookFormations],
  );
  const [saveFormationsToPlaybook, setSaveFormationsToPlaybook] = useState(true);
  const [customFormationInput, setCustomFormationInput] = useState('');

  const [selectedConcepts, setSelectedConcepts] = useState<string[]>([]);
  const [conceptInput, setConceptInput] = useState('');
  const [excludedPlayKeys, setExcludedPlayKeys] = useState<Set<string>>(() => new Set());

  const [destinationMode, setDestinationMode] = useState<DestinationMode>(
    'new-combined-bucket',
  );
  const [targetBucketId, setTargetBucketId] = useState<string>(
    defaultBucketId ?? buckets[0]?.id ?? '',
  );
  const [groupAsSeparateSections, setGroupAsSeparateSections] = useState(true);
  const [bucketName, setBucketName] = useState('');
  const [bucketNameTouched, setBucketNameTouched] = useState(false);
  const [bucketCategory, setBucketCategory] = useState<PlaybookBucketCategory>('Package');
  const [targetDate, setTargetDate] = useState('');
  const [slideTemplate, setSlideTemplate] = useState<PlaybookGroupSlideTemplate>('auto');
  const [autoSplitToTemplates, setAutoSplitToTemplates] = useState(true);

  const availableFormations = useMemo(
    () => collectAvailableFormations(plays, config, savedFormations),
    [plays, config, savedFormations],
  );

  const activeFormations = useMemo(
    () => (formationScope === 'selected' ? selectedFormations : []),
    [formationScope, selectedFormations],
  );

  const availableConcepts = useMemo(
    () => collectAvailableConcepts(plays, config, activeFormations),
    [plays, config, activeFormations],
  );

  const unlockedCombos = useMemo(
    () =>
      formationScope === 'selected'
        ? collectUnlockedCombinedFormations(plays, selectedFormations)
        : [],
    [plays, formationScope, selectedFormations],
  );

  const gathered = useMemo(
    () =>
      gatherConceptVariations({
        plays,
        formations: activeFormations,
        concepts: selectedConcepts,
      }),
    [plays, activeFormations, selectedConcepts],
  );

  const formationsDifferFromPlaybook = useMemo(() => {
    if (formationScope !== 'selected') return false;
    const norm = (list: string[]) =>
      list
        .map((f) => f.trim().toLowerCase())
        .sort()
        .join('||');
    return norm(selectedFormations) !== norm(playbookFormations);
  }, [formationScope, selectedFormations, playbookFormations]);

  const existingIdsInTargetBucket = useMemo(() => {
    const idToCheck =
      destinationMode === 'into-bucket-grouped' ? targetBucketId : defaultBucketId;
    const target = buckets.find((b) => b.id === idToCheck);
    const set = new Set<string>();
    if (!target) return set;
    for (const s of target.sections) {
      for (const id of s.playIds) set.add(id);
    }
    return set;
  }, [buckets, defaultBucketId, destinationMode, targetBucketId]);

  const effectiveBucketName = bucketNameTouched
    ? bucketName
    : selectedConcepts.join(' / ');

  const toggleFormation = (label: string) => {
    const key = label.trim().toLowerCase();
    setFormationScope('selected');
    setSelectedFormations((prev) =>
      prev.some((f) => f.trim().toLowerCase() === key)
        ? prev.filter((f) => f.trim().toLowerCase() !== key)
        : [...prev, label.trim()],
    );
  };

  const addCustomFormation = () => {
    const trimmed = customFormationInput.trim();
    if (!trimmed) return;
    if (!selectedFormations.some((f) => f.toLowerCase() === trimmed.toLowerCase())) {
      setSelectedFormations((prev) => [...prev, trimmed]);
    }
    setFormationScope('selected');
    setCustomFormationInput('');
  };

  const addConcept = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setSelectedConcepts((prev) =>
      prev.some((c) => c.toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [...prev, trimmed],
    );
    setConceptInput('');
  };

  const toggleConcept = (label: string) => {
    const key = label.trim().toLowerCase();
    setSelectedConcepts((prev) =>
      prev.some((c) => c.trim().toLowerCase() === key)
        ? prev.filter((c) => c.trim().toLowerCase() !== key)
        : [...prev, label.trim()],
    );
  };

  const togglePlayCheck = (concept: string, playId: string) => {
    const k = `${concept.toLowerCase()}::${playId}`;
    setExcludedPlayKeys((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  const setAllForConcept = (concept: string, playIds: string[], checked: boolean) => {
    setExcludedPlayKeys((prev) => {
      const next = new Set(prev);
      for (const id of playIds) {
        const k = `${concept.toLowerCase()}::${id}`;
        if (checked) next.delete(k);
        else next.add(k);
      }
      return next;
    });
  };

  const selectedGroups = useMemo(
    () =>
      gathered.groups.map((g) => ({
        concept: g.concept,
        playIds: g.plays
          .filter((p) => !excludedPlayKeys.has(`${g.concept.toLowerCase()}::${p.id}`))
          .map((p) => p.id),
      })),
    [gathered.groups, excludedPlayKeys],
  );

  const uniqueCheckedPlayCount = useMemo(() => {
    const set = new Set<string>();
    for (const g of selectedGroups) {
      for (const id of g.playIds) set.add(id);
    }
    return set.size;
  }, [selectedGroups]);

  const handleConfirm = () => {
    if (uniqueCheckedPlayCount === 0) return;

    const nextFormations =
      formationsDifferFromPlaybook && saveFormationsToPlaybook
        ? selectedFormations
        : undefined;

    if (destinationMode === 'into-bucket-grouped' && targetBucketId) {
      if (groupAsSeparateSections) {
        onApply(
          {
            mode: 'into-bucket-grouped',
            targetBucketId,
            slideTemplate,
            autoSplitToTemplates,
            groups: selectedGroups,
          },
          nextFormations,
        );
      } else {
        onApply(
          {
            mode: 'into-bucket-combined',
            targetBucketId,
            combinedGroupName: selectedConcepts.join(' / ') || 'Gathered Concepts',
            slideTemplate,
            autoSplitToTemplates,
            groups: selectedGroups,
          },
          nextFormations,
        );
      }
    } else if (destinationMode === 'new-buckets-per-concept') {
      onApply(
        {
          mode: 'new-buckets-per-concept',
          bucketCategory,
          targetDate: targetDate.trim() || undefined,
          slideTemplate,
          autoSplitToTemplates,
          groups: selectedGroups,
        },
        nextFormations,
      );
    } else {
      onApply(
        {
          mode: 'new-combined-bucket',
          bucketName: effectiveBucketName.trim() || selectedConcepts.join(' / '),
          bucketCategory,
          targetDate: targetDate.trim() || undefined,
          combineIntoSingleGroup: !groupAsSeparateSections,
          slideTemplate,
          autoSplitToTemplates,
          groups: selectedGroups,
        },
        nextFormations,
      );
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-5">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gather-concepts-modal-title"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#253D63] bg-[#162C4E] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#B91C1C]/20 text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="gather-concepts-modal-title"
                className="text-sm font-bold text-white sm:text-base"
              >
                Gather Concepts from Formations
              </h2>
              <p className="text-[11px] text-slate-300">
                Pick formations and concepts (e.g., Stretch, Jet, Toss) to gather matching
                variations together into a concept bucket.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Gather Concepts modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Step 1: Formation Scope */}
          <section className="space-y-2.5 rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold tracking-wider text-sky-300 uppercase">
                1. Formation Scope
              </h3>
              <div className="inline-flex rounded-lg border border-[#253D63] bg-[#0F223D] p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setFormationScope('selected')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    formationScope === 'selected'
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Selected Formations ({selectedFormations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFormationScope('all')}
                  className={`rounded-md px-2.5 py-1 transition ${
                    formationScope === 'all'
                      ? 'bg-[#B91C1C] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All Formations
                </button>
              </div>
            </div>

            {formationScope === 'selected' && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {availableFormations.map((fmt) => {
                    const active = selectedFormations.some(
                      (f) => f.trim().toLowerCase() === fmt.label.toLowerCase(),
                    );
                    return (
                      <button
                        key={fmt.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleFormation(fmt.label)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                          active
                            ? 'border-sky-400 bg-sky-600/30 text-white'
                            : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                        }`}
                      >
                        {active && <Check className="h-3 w-3 text-sky-300" />}
                        <span>{fmt.label}</span>
                        <span className="rounded bg-black/25 px-1 font-mono text-[10px] text-slate-300">
                          {fmt.playCount}
                        </span>
                      </button>
                    );
                  })}
                  {availableFormations.length === 0 && (
                    <span className="text-[11px] text-slate-400">
                      No formations found in library yet. Add a custom formation below or
                      switch to All Formations.
                    </span>
                  )}
                </div>

                {selectedFormations.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#253D63]/70 bg-[#0F223D]/70 px-2.5 py-1.5 text-[11px]">
                    <span className="text-slate-400">
                      Exclusionary match: pulls only plays whose formations are all selected.
                    </span>
                    {unlockedCombos.length > 0 && (
                      <>
                        <span className="font-semibold text-emerald-300">
                          Auto-included combos:
                        </span>
                        {unlockedCombos.map((combo) => (
                          <span
                            key={combo.label}
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-emerald-400/40"
                          >
                            <span>{combo.label}</span>
                            <span className="font-mono opacity-80">
                              ({combo.playCount})
                            </span>
                          </span>
                        ))}
                      </>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label="Add custom formation"
                      value={customFormationInput}
                      onChange={(e) => setCustomFormationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomFormation();
                        }
                      }}
                      placeholder="Add formation..."
                      className="w-40 rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1 text-[11px] text-white outline-none focus:border-[#B91C1C]"
                    />
                    <button
                      type="button"
                      onClick={addCustomFormation}
                      className="rounded-lg border border-[#253D63] bg-[#162C4E] px-2 py-1 text-[11px] font-semibold text-slate-200 hover:text-white"
                    >
                      Add
                    </button>
                  </div>

                  {formationsDifferFromPlaybook && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
                      <input
                        type="checkbox"
                        checked={saveFormationsToPlaybook}
                        onChange={(e) => setSaveFormationsToPlaybook(e.target.checked)}
                        className="accent-sky-500"
                      />
                      <span>Save these formations to this playbook</span>
                    </label>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Step 2: Select Concepts */}
          <section className="space-y-2.5 rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3.5">
            <h3 className="text-xs font-bold tracking-wider text-amber-300 uppercase">
              2. Select Concepts to Gather
            </h3>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  aria-label="Search or add concept"
                  value={conceptInput}
                  onChange={(e) => setConceptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addConcept(conceptInput);
                    }
                  }}
                  placeholder="Type concept (e.g. Stretch, Jet, Toss) and press Enter..."
                  className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] py-1.5 pr-3 pl-8 text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
                />
              </div>
              <button
                type="button"
                onClick={() => addConcept(conceptInput)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#162C4E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A64]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>

            {selectedConcepts.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-slate-400 uppercase">
                  Selected:
                </span>
                {selectedConcepts.map((c) => (
                  <span
                    key={c}
                    className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/40"
                  >
                    <span>{c}</span>
                    <button
                      type="button"
                      aria-label={`Remove concept ${c}`}
                      onClick={() => toggleConcept(c)}
                      className="rounded-full p-0.5 hover:bg-white/10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {availableConcepts.length > 0 && (
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pt-1">
                {availableConcepts.map((opt) => {
                  const active = selectedConcepts.some(
                    (c) => c.trim().toLowerCase() === opt.label.toLowerCase(),
                  );
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleConcept(opt.label)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                        active
                          ? 'border-amber-400 bg-amber-500/25 text-white'
                          : opt.matchCount > 0
                            ? 'border-[#253D63] bg-[#0F223D] text-slate-200 hover:border-amber-400/60'
                            : 'border-[#253D63]/60 bg-[#0F223D]/40 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span className="font-mono text-[10px] opacity-80">
                        ({opt.matchCount})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 3: Matched Variations Preview */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wider text-slate-200 uppercase">
                3. Matched Variations Preview
              </h3>
              <span className="text-[11px] text-slate-400">
                {uniqueCheckedPlayCount} unique play
                {uniqueCheckedPlayCount === 1 ? '' : 's'} selected
              </span>
            </div>

            {selectedConcepts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#253D63] bg-[#0B172A]/40 px-4 py-8 text-center text-xs text-slate-400">
                Select or type one or more concepts above (like{' '}
                <strong className="text-slate-200">Stretch</strong>,{' '}
                <strong className="text-slate-200">Jet</strong>, and{' '}
                <strong className="text-slate-200">Toss</strong>) to preview matching plays
                across your formations.
              </div>
            ) : (
              <div className="space-y-3">
                {gathered.groups.map((group) => {
                  const groupIds = group.plays.map((p) => p.id);
                  const checkedIds = group.plays
                    .filter(
                      (p) =>
                        !excludedPlayKeys.has(`${group.concept.toLowerCase()}::${p.id}`),
                    )
                    .map((p) => p.id);
                  const checkedCount = checkedIds.length;
                  const fixedMeta = getSlideTemplateMeta(slideTemplate);
                  const fitChunks = chunkPlayIdsForSlideSizes(
                    checkedIds,
                    fixedMeta?.slotCount,
                  );
                  const fitLabel =
                    checkedCount === 0
                      ? null
                      : fitChunks.length > 1
                        ? `Splits: ${fitChunks.map((c) => c.length).join(' + ')} slides`
                        : (fixedMeta?.shortLabel ??
                          getSlideTemplateMeta(getDefaultTemplateForPlayCount(checkedCount))
                            ?.shortLabel ??
                          null);
                  const fitIsSplit = fitChunks.length > 1;

                  return (
                    <div
                      key={group.concept}
                      className="overflow-hidden rounded-xl border border-[#253D63] bg-[#0B172A]/80"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253D63] bg-[#162C4E]/70 px-3 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-white">
                            {group.concept}
                          </span>
                          <span className="rounded-full bg-[#0B172A] px-2 py-0.5 font-mono text-[10px] font-bold text-slate-300">
                            {checkedCount} / {group.plays.length}
                          </span>
                          {fitLabel && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                fitIsSplit
                                  ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                                  : 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40'
                              }`}
                            >
                              {fitLabel}
                            </span>
                          )}
                        </div>
                        {group.plays.length > 0 && (
                          <div className="flex items-center gap-2 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() =>
                                setAllForConcept(group.concept, groupIds, true)
                              }
                              className="text-sky-300 hover:text-sky-200"
                            >
                              Select All
                            </button>
                            <span className="text-slate-600">|</span>
                            <button
                              type="button"
                              onClick={() =>
                                setAllForConcept(group.concept, groupIds, false)
                              }
                              className="text-slate-400 hover:text-slate-200"
                            >
                              None
                            </button>
                          </div>
                        )}
                      </div>

                      {group.plays.length === 0 ? (
                        <div className="px-3 py-3 text-[11px] text-slate-400 italic">
                          No matching plays for &ldquo;{group.concept}&rdquo; in the current
                          formation scope.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-2">
                          {group.plays.map((play) => {
                            const k = `${group.concept.toLowerCase()}::${play.id}`;
                            const checked = !excludedPlayKeys.has(k);
                            const alreadyInBucket = existingIdsInTargetBucket.has(play.id);
                            return (
                              <label
                                key={k}
                                className={`flex cursor-pointer items-center gap-2.5 rounded-lg border p-2 transition ${
                                  checked
                                    ? 'border-sky-500/60 bg-[#0F223D]'
                                    : 'border-[#253D63]/60 bg-[#0B172A] opacity-60'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePlayCheck(group.concept, play.id)}
                                  className="h-3.5 w-3.5 shrink-0 accent-[#B91C1C]"
                                />
                                <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-300/60 bg-white">
                                  {thumbnails[play.id] ? (
                                    <img
                                      src={thumbnails[play.id]}
                                      alt={play.metadata.name}
                                      className="h-full w-full object-contain"
                                    />
                                  ) : (
                                    <span className="text-[8px] font-semibold text-slate-400">
                                      No PNG
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="truncate text-xs font-bold text-white">
                                    {play.metadata.name}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                    <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-200">
                                      {getPrimaryFormationLabel(play)}
                                    </span>
                                    <span className="text-[9px] text-slate-400">
                                      {getPlayCategory(play.metadata)} ·{' '}
                                      {play.metadata.personnel}
                                    </span>
                                    {alreadyInBucket && (
                                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                                        Already in bucket
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Step 4: Grouping Destination */}
          <section className="space-y-3 rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-3.5">
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-200 uppercase">
              <Layers className="h-3.5 w-3.5 text-slate-400" />
              <span>4. Grouping Destination</span>
            </h3>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {buckets.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDestinationMode('into-bucket-grouped')}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    destinationMode === 'into-bucket-grouped'
                      ? 'border-[#B91C1C] bg-[#162C4E] text-white'
                      : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                  }`}
                >
                  <div className="text-xs font-bold">Into Existing Bucket</div>
                  <div className="text-[10px] text-slate-400">
                    Add to a bucket you already created
                  </div>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDestinationMode('new-combined-bucket')}
                className={`rounded-lg border p-2.5 text-left transition ${
                  destinationMode === 'new-combined-bucket'
                    ? 'border-[#B91C1C] bg-[#162C4E] text-white'
                    : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                }`}
              >
                <div className="text-xs font-bold">New Combined Bucket</div>
                <div className="text-[10px] text-slate-400">
                  Group all selected concepts in 1 bucket
                </div>
              </button>
              <button
                type="button"
                onClick={() => setDestinationMode('new-buckets-per-concept')}
                className={`rounded-lg border p-2.5 text-left transition ${
                  destinationMode === 'new-buckets-per-concept'
                    ? 'border-[#B91C1C] bg-[#162C4E] text-white'
                    : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400'
                }`}
              >
                <div className="text-xs font-bold">Separate Bucket Each</div>
                <div className="text-[10px] text-slate-400">
                  One bucket per concept ({selectedConcepts.length || 'e.g. 3'})
                </div>
              </button>
            </div>

            {destinationMode === 'into-bucket-grouped' && buckets.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Target Bucket
                  </label>
                  <select
                    value={targetBucketId}
                    onChange={(e) => setTargetBucketId(e.target.value)}
                    className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                  >
                    {buckets.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#253D63] bg-[#0F223D] px-3 py-1.5 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={groupAsSeparateSections}
                      onChange={(e) => setGroupAsSeparateSections(e.target.checked)}
                      className="accent-[#B91C1C]"
                    />
                    <span>Keep concepts as separate groups</span>
                  </label>
                </div>
              </div>
            )}

            {destinationMode === 'new-combined-bucket' && (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Bucket Name
                    </label>
                    <input
                      type="text"
                      aria-label="New bucket name"
                      value={effectiveBucketName}
                      onChange={(e) => {
                        setBucketNameTouched(true);
                        setBucketName(e.target.value);
                      }}
                      placeholder="e.g., Stretch / Jet / Toss"
                      className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Category
                    </label>
                    <select
                      value={bucketCategory}
                      onChange={(e) =>
                        setBucketCategory(e.target.value as PlaybookBucketCategory)
                      }
                      className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                    >
                      {PLAYBOOK_BUCKET_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Install Tag (optional)
                    </label>
                    <input
                      type="text"
                      value={targetDate}
                      onChange={(e) => setTargetDate(e.target.value)}
                      placeholder="e.g., Install 1"
                      className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                    />
                  </div>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={groupAsSeparateSections}
                    onChange={(e) => setGroupAsSeparateSections(e.target.checked)}
                    className="accent-[#B91C1C]"
                  />
                  <span>
                    Keep concepts as separate groups inside the bucket (recommended)
                  </span>
                </label>
              </div>
            )}

            {destinationMode === 'new-buckets-per-concept' && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Category for New Buckets
                  </label>
                  <select
                    value={bucketCategory}
                    onChange={(e) =>
                      setBucketCategory(e.target.value as PlaybookBucketCategory)
                    }
                    className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                  >
                    {PLAYBOOK_BUCKET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Install Tag (optional)
                  </label>
                  <input
                    type="text"
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    placeholder="e.g., Install 1"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>
            )}

            {/* Slide Template Constraint */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-[#253D63]/70 pt-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Slide Template Alignment
                </label>
                <select
                  aria-label="Slide template for gathered groups"
                  value={slideTemplate}
                  onChange={(e) =>
                    setSlideTemplate(e.target.value as PlaybookGroupSlideTemplate)
                  }
                  className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                >
                  <option value="auto">Auto-fit (1, 2, 3, 4, 6 plays)</option>
                  {PLAYBOOK_SLIDE_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label} ({tpl.slotCount} play{tpl.slotCount === 1 ? '' : 's'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#253D63] bg-[#0F223D] px-3 py-1.5 text-[11px] text-slate-200">
                  <input
                    type="checkbox"
                    checked={autoSplitToTemplates}
                    onChange={(e) => setAutoSplitToTemplates(e.target.checked)}
                    className="accent-[#B91C1C]"
                  />
                  <span>Auto-split groups to match slide capacities (1, 2, 3, 4, 6)</span>
                </label>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#253D63] bg-[#162C4E] px-5 py-3">
          <div className="text-[11px] text-slate-300">
            {uniqueCheckedPlayCount > 0 ? (
              <span>
                Ready to add <strong className="text-white">{uniqueCheckedPlayCount}</strong>{' '}
                unique play{uniqueCheckedPlayCount === 1 ? '' : 's'}
                {formationScope === 'selected' && selectedFormations.length > 0
                  ? ` from ${selectedFormations.length} formation${selectedFormations.length === 1 ? '' : 's'}`
                  : ''}
                .
              </span>
            ) : (
              <span>Select concepts with matching plays to continue.</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#253D63] bg-[#0B172A] px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              id="btn-confirm-gather-concepts"
              type="button"
              disabled={uniqueCheckedPlayCount === 0}
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-1.5 text-xs font-bold text-white shadow transition hover:bg-[#991B1B] disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                Gather {uniqueCheckedPlayCount} Play{uniqueCheckedPlayCount === 1 ? '' : 's'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
