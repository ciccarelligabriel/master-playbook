import type {
  InstallManifest,
  InstallSlide,
  PlayCategory,
  PlayDocument,
  PlaybookBucketCategory,
  PlaybookConfig,
  PlaybookGroupSlideTemplate,
  PlaybookPhase,
  PlaybookPlan,
  PlaybookSection,
} from '../types/playbook';
import { getPlayCategory } from './defaults';
import {
  createCoverSlide,
  createDiagramNotesSlide,
  createDiagramSpotlightSlide,
  createDualDiagramNotesSlide,
  createPlayCardSlide,
  createPlayComparisonSlide,
  createPlayGridSlide,
  createSectionDividerSlide,
  createTripleDiagramNotesSlide,
} from './installDeck';

export const SUPPORTED_GROUP_TEMPLATE_SIZES = [1, 2, 3, 4, 6] as const;
export type SupportedGroupTemplateSize = (typeof SUPPORTED_GROUP_TEMPLATE_SIZES)[number];

export interface PlaybookSlideTemplateMeta {
  id: Exclude<PlaybookGroupSlideTemplate, 'auto'>;
  label: string;
  shortLabel: string;
  slotCount: SupportedGroupTemplateSize;
  description: string;
}

export const PLAYBOOK_SLIDE_TEMPLATES: readonly PlaybookSlideTemplateMeta[] = [
  {
    id: 'play-card',
    label: '1-Play Card',
    shortLabel: '1-Play Card',
    slotCount: 1,
    description: 'Full-width play diagram with assignments and coaching points.',
  },
  {
    id: 'diagram-notes',
    label: '1-Diagram + Notes',
    shortLabel: '1-Diag + Notes',
    slotCount: 1,
    description: 'Split diagram paired with teaching notes and emphasis box.',
  },
  {
    id: 'diagram-spotlight',
    label: '1-Diagram Spotlight',
    shortLabel: 'Spotlight',
    slotCount: 1,
    description: 'Hero diagram with overview, landmarks, and alert cards.',
  },
  {
    id: 'play-comparison',
    label: '2-Play Comparison',
    shortLabel: '2-Play Compare',
    slotCount: 2,
    description: 'Two plays side-by-side with formation captions and notes.',
  },
  {
    id: 'dual-diagram-notes',
    label: '2-Diagram + Notes',
    shortLabel: '2-Diag + Notes',
    slotCount: 2,
    description: 'Two stacked diagrams paired with a teaching notes column.',
  },
  {
    id: 'triple-diagram-notes',
    label: '3-Diagram + Notes',
    shortLabel: '3-Diag + Notes',
    slotCount: 3,
    description: 'Three diagrams across the top with progression notes & coach tip.',
  },
  {
    id: 'play-grid-2x2',
    label: '4-Play Grid (2×2)',
    shortLabel: '2×2 Grid (4)',
    slotCount: 4,
    description: 'Four-play 2×2 grid with formation badges and side notes.',
  },
  {
    id: 'play-grid-3x2',
    label: '6-Play Grid (3×2)',
    shortLabel: '3×2 Grid (6)',
    slotCount: 6,
    description: 'Six-play 3×2 grid with formation badges and footer summary.',
  },
] as const;

export function getSlideTemplateMeta(
  template?: PlaybookGroupSlideTemplate,
): PlaybookSlideTemplateMeta | null {
  if (!template || template === 'auto') return null;
  return PLAYBOOK_SLIDE_TEMPLATES.find((t) => t.id === template) ?? null;
}

export function getDefaultTemplateForPlayCount(
  count: number,
): Exclude<PlaybookGroupSlideTemplate, 'auto'> {
  if (count <= 1) return 'play-card';
  if (count === 2) return 'play-comparison';
  if (count === 3) return 'triple-diagram-notes';
  if (count === 4) return 'play-grid-2x2';
  return 'play-grid-3x2';
}

function partitionCountIntoSupportedSizes(n: number): SupportedGroupTemplateSize[] {
  if (n <= 0) return [];
  if (n === 1) return [1];
  if (n === 2) return [2];
  if (n === 3) return [3];
  if (n === 4) return [4];
  if (n === 5) return [3, 2];
  if (n === 6) return [6];
  if (n === 7) return [4, 3];
  if (n === 8) return [4, 4];
  if (n === 9) return [6, 3];
  if (n === 10) return [6, 4];
  return [6, ...partitionCountIntoSupportedSizes(n - 6)];
}

export function chunkPlayIdsForSlideSizes(
  playIds: readonly string[],
  fixedSlotCount?: SupportedGroupTemplateSize,
): string[][] {
  if (playIds.length === 0) return [];
  if (fixedSlotCount) {
    const out: string[][] = [];
    for (let i = 0; i < playIds.length; i += fixedSlotCount) {
      out.push(playIds.slice(i, i + fixedSlotCount));
    }
    return out;
  }
  const sizes = partitionCountIntoSupportedSizes(playIds.length);
  const out: string[][] = [];
  let cursor = 0;
  for (const size of sizes) {
    out.push(playIds.slice(cursor, cursor + size));
    cursor += size;
  }
  return out;
}

export interface GroupSlidePlanSummary {
  template: PlaybookGroupSlideTemplate;
  templateMeta: PlaybookSlideTemplateMeta | null;
  maxCapacity: SupportedGroupTemplateSize | null;
  slideChunks: number[];
  slideCount: number;
  status: 'empty' | 'exact' | 'under' | 'splits';
  badgeLabel: string;
  canSplitGroup: boolean;
}

export function describeGroupSlidePlan(
  section: PlaybookSection,
  validPlayCount: number,
): GroupSlidePlanSummary {
  const template: PlaybookGroupSlideTemplate = section.slideTemplate ?? 'auto';
  const templateMeta = getSlideTemplateMeta(template);
  const maxCapacity = templateMeta?.slotCount ?? null;

  if (validPlayCount === 0) {
    return {
      template,
      templateMeta,
      maxCapacity,
      slideChunks: [],
      slideCount: 0,
      status: 'empty',
      badgeLabel: templateMeta ? `0/${templateMeta.slotCount} slots` : '0 plays',
      canSplitGroup: false,
    };
  }

  const sizes = maxCapacity
    ? chunkPlayIdsForSlideSizes(
        Array.from({ length: validPlayCount }, (_, i) => String(i)),
        maxCapacity,
      ).map((c) => c.length)
    : partitionCountIntoSupportedSizes(validPlayCount);

  if (sizes.length > 1) {
    return {
      template,
      templateMeta,
      maxCapacity,
      slideChunks: sizes,
      slideCount: sizes.length,
      status: 'splits',
      badgeLabel: `Splits: ${sizes.join(' + ')} (${sizes.length} slides)`,
      canSplitGroup: true,
    };
  }

  if (templateMeta) {
    const isExact = validPlayCount === templateMeta.slotCount;
    return {
      template,
      templateMeta,
      maxCapacity,
      slideChunks: sizes,
      slideCount: 1,
      status: isExact ? 'exact' : 'under',
      badgeLabel: `${validPlayCount}/${templateMeta.slotCount} · ${templateMeta.shortLabel}`,
      canSplitGroup: false,
    };
  }

  const autoId = getDefaultTemplateForPlayCount(validPlayCount);
  const autoMeta = getSlideTemplateMeta(autoId)!;
  return {
    template,
    templateMeta: null,
    maxCapacity: null,
    slideChunks: sizes,
    slideCount: 1,
    status: 'exact',
    badgeLabel: autoMeta.shortLabel,
    canSplitGroup: false,
  };
}

function stripChunkSuffix(name: string): string {
  return name.replace(/\s*\(\d+\/\d+\)\s*$/, '').trim() || name.trim();
}

function resolveTemplateForChunk(
  requested: PlaybookGroupSlideTemplate | undefined,
  chunkLength: number,
): Exclude<PlaybookGroupSlideTemplate, 'auto'> {
  const meta = getSlideTemplateMeta(requested);
  if (meta) {
    if (
      chunkLength === meta.slotCount ||
      meta.slotCount === 1 ||
      (meta.id === 'play-grid-2x2' && chunkLength <= 4) ||
      (meta.id === 'play-grid-3x2' && chunkLength <= 6)
    ) {
      return meta.id;
    }
  }
  return getDefaultTemplateForPlayCount(chunkLength);
}

export type PlaybookStarterPreset = 'concept-starter' | 'single-bucket' | 'empty';

export const DEFAULT_PLAYBOOK_SECTION_NAMES = [
  'Formations',
  'Motion',
  'Run',
  'Pass',
  'Protection',
] as const;

export const DEFAULT_PLAYBOOK_PHASE_COUNT = 4;

export function inferCategoryForSectionName(name: string): PlayCategory | 'All' {
  const n = name.trim().toLowerCase();
  if (n.includes('formation')) return 'Formation';
  if (n.includes('motion') || n.includes('shift')) return 'Motion';
  if (n.includes('protection') || n.includes('pass pro')) return 'Pass Protection';
  if (n.includes('red zone') || n.includes('goal line')) return 'All';
  if (
    n.includes('run') ||
    n.includes('option') ||
    n.includes('gap') ||
    n.includes('zone') ||
    n.includes('stretch') ||
    n.includes('toss') ||
    n.includes('sweep') ||
    n.includes('power') ||
    n.includes('counter')
  ) {
    return 'Run';
  }
  if (n.includes('pass') || n.includes('quick') || n.includes('screen') || n.includes('rpo')) {
    return 'Pass';
  }
  return 'All';
}

function normalizeLabelList(values?: readonly string[]): string[] {
  if (!values || values.length === 0) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createDefaultPlaybookSections(
  names: readonly string[] = DEFAULT_PLAYBOOK_SECTION_NAMES,
): PlaybookSection[] {
  return names.map((name) => ({
    id: crypto.randomUUID(),
    name,
    playIds: [],
  }));
}

export function createPlaybookPhase(
  name: string,
  sectionNames: readonly string[] = DEFAULT_PLAYBOOK_SECTION_NAMES,
  opts?: {
    bucketCategory?: PlaybookBucketCategory;
    subtitle?: string;
    targetDate?: string;
  },
): PlaybookPhase {
  return {
    id: crypto.randomUUID(),
    name: name.trim() || 'Concept Bucket',
    bucketCategory: opts?.bucketCategory,
    subtitle: opts?.subtitle ?? '',
    targetDate: opts?.targetDate ?? '',
    notes: '',
    sections: createDefaultPlaybookSections(sectionNames),
  };
}

export function createConceptBucket(opts: {
  name: string;
  bucketCategory?: PlaybookBucketCategory;
  subtitle?: string;
  targetDate?: string;
  groupNames?: readonly string[];
}): PlaybookPhase {
  return createPlaybookPhase(opts.name, opts.groupNames ?? [], {
    bucketCategory: opts.bucketCategory ?? 'Package',
    subtitle: opts.subtitle,
    targetDate: opts.targetDate,
  });
}

export function createNewPlaybookPlan(opts: {
  title: string;
  season?: string;
  teamLevel?: string;
  brandId?: string;
  selectedFormations?: string[];
  starterPreset?: PlaybookStarterPreset;
  phaseCount?: number;
}): PlaybookPlan {
  const now = new Date().toISOString();
  const selectedFormations = normalizeLabelList(opts.selectedFormations);

  let phases: PlaybookPhase[];
  if (opts.phaseCount !== undefined) {
    const count = Math.max(1, Math.min(16, Math.round(opts.phaseCount)));
    phases = Array.from({ length: count }, (_, idx) =>
      createPlaybookPhase(`Install ${idx + 1}`),
    );
  } else if (opts.starterPreset === 'empty') {
    phases = [];
  } else if (opts.starterPreset === 'single-bucket') {
    phases = [
      createConceptBucket({
        name: 'Core Package',
        bucketCategory: 'Package',
        groupNames: [],
      }),
    ];
  } else {
    phases = [
      createConceptBucket({
        name: 'Base Formations',
        bucketCategory: 'Formations',
        groupNames: ['Formations'],
      }),
      createConceptBucket({
        name: 'Run Concepts',
        bucketCategory: 'Run',
        groupNames: ['Core Run'],
      }),
      createConceptBucket({
        name: 'Pass Concepts',
        bucketCategory: 'Pass',
        groupNames: ['Core Pass'],
      }),
      createConceptBucket({
        name: 'Protection & Motion',
        bucketCategory: 'Protection',
        groupNames: ['Protection', 'Motion'],
      }),
    ];
  }

  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title: opts.title.trim() || 'Untitled Playbook',
    season: opts.season?.trim() || `${new Date().getFullYear()} Season`,
    teamLevel: opts.teamLevel?.trim() || 'Varsity',
    brandId: opts.brandId ?? 'default-studio',
    notes: '',
    selectedFormations,
    organizationMode: 'concept-buckets',
    phases,
    createdAt: now,
    updatedAt: now,
  };
}

function reorderArray<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function addPhaseToPlaybook(
  plan: PlaybookPlan,
  name?: string,
  sectionNames?: readonly string[],
  opts?: { bucketCategory?: PlaybookBucketCategory },
): PlaybookPlan {
  const nextName = name?.trim() || `Bucket ${plan.phases.length + 1}`;
  const groups = sectionNames !== undefined ? sectionNames : ['Core Variations'];
  return {
    ...plan,
    phases: [
      ...plan.phases,
      createConceptBucket({
        name: nextName,
        bucketCategory: opts?.bucketCategory ?? 'Package',
        groupNames: groups,
      }),
    ],
  };
}

export const addConceptBucketToPlaybook = addPhaseToPlaybook;

export function removePhaseFromPlaybook(
  plan: PlaybookPlan,
  phaseId: string,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.filter((p) => p.id !== phaseId),
  };
}

export function reorderPlaybookPhases(
  plan: PlaybookPlan,
  fromIndex: number,
  toIndex: number,
): PlaybookPlan {
  return {
    ...plan,
    phases: reorderArray(plan.phases, fromIndex, toIndex),
  };
}

export function addSectionToPhase(
  plan: PlaybookPlan,
  phaseId: string,
  sectionName: string,
  conceptFilter?: string,
  slideTemplate?: PlaybookGroupSlideTemplate,
): PlaybookPlan {
  const trimmed = sectionName.trim();
  if (!trimmed) return plan;
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: [
              ...phase.sections,
              {
                id: crypto.randomUUID(),
                name: trimmed,
                ...(conceptFilter?.trim() ? { conceptFilter: conceptFilter.trim() } : {}),
                ...(slideTemplate && slideTemplate !== 'auto'
                  ? { slideTemplate }
                  : {}),
                playIds: [],
              },
            ],
          }
        : phase,
    ),
  };
}

export function setSectionSlideTemplate(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
  slideTemplate: PlaybookGroupSlideTemplate,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.map((section) =>
              section.id === sectionId
                ? {
                    ...section,
                    slideTemplate: slideTemplate === 'auto' ? undefined : slideTemplate,
                  }
                : section,
            ),
          }
        : phase,
    ),
  };
}

export function setSectionNotes(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
  notes: string,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.map((section) =>
              section.id === sectionId ? { ...section, notes } : section,
            ),
          }
        : phase,
    ),
  };
}

export function splitSectionToMatchSlideTemplate(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) => {
      if (phase.id !== phaseId) return phase;
      const idx = phase.sections.findIndex((s) => s.id === sectionId);
      if (idx < 0) return phase;
      const section = phase.sections[idx];
      const meta = getSlideTemplateMeta(section.slideTemplate);
      const chunks = chunkPlayIdsForSlideSizes(section.playIds, meta?.slotCount);
      if (chunks.length <= 1) return phase;

      const baseName = stripChunkSuffix(section.name);
      const replacement: PlaybookSection[] = chunks.map((chunk, i) => ({
        id: i === 0 ? section.id : crypto.randomUUID(),
        name: `${baseName} (${i + 1}/${chunks.length})`,
        ...(i === 0 && section.conceptFilter
          ? { conceptFilter: section.conceptFilter }
          : {}),
        ...(i === 0 && section.notes ? { notes: section.notes } : {}),
        slideTemplate: resolveTemplateForChunk(section.slideTemplate, chunk.length),
        playIds: chunk,
      }));

      const nextSections = [...phase.sections];
      nextSections.splice(idx, 1, ...replacement);
      return { ...phase, sections: nextSections };
    }),
  };
}

export function removeSectionFromPhase(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.filter((s) => s.id !== sectionId),
          }
        : phase,
    ),
  };
}

export function reorderPhaseSections(
  plan: PlaybookPlan,
  phaseId: string,
  fromIndex: number,
  toIndex: number,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? { ...phase, sections: reorderArray(phase.sections, fromIndex, toIndex) }
        : phase,
    ),
  };
}

export function setPlaysInPlaybookSection(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
  nextPlayIds: string[],
): PlaybookPlan {
  const deduped = Array.from(new Set(nextPlayIds));
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.map((section) =>
              section.id === sectionId ? { ...section, playIds: deduped } : section,
            ),
          }
        : phase,
    ),
  };
}

export function addPlaysToPlaybookSection(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
  playIdsToAdd: string[],
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.map((section) => {
              if (section.id !== sectionId) return section;
              const seen = new Set(section.playIds);
              const next = [...section.playIds];
              for (const id of playIdsToAdd) {
                if (!seen.has(id)) {
                  seen.add(id);
                  next.push(id);
                }
              }
              return { ...section, playIds: next };
            }),
          }
        : phase,
    ),
  };
}

export function removePlayFromPlaybookSection(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
  playId: string,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.map((section) =>
              section.id === sectionId
                ? { ...section, playIds: section.playIds.filter((id) => id !== playId) }
                : section,
            ),
          }
        : phase,
    ),
  };
}

export function reorderPlaysInSection(
  plan: PlaybookPlan,
  phaseId: string,
  sectionId: string,
  fromIndex: number,
  toIndex: number,
): PlaybookPlan {
  return {
    ...plan,
    phases: plan.phases.map((phase) =>
      phase.id === phaseId
        ? {
            ...phase,
            sections: phase.sections.map((section) =>
              section.id === sectionId
                ? { ...section, playIds: reorderArray(section.playIds, fromIndex, toIndex) }
                : section,
            ),
          }
        : phase,
    ),
  };
}

export function movePlayBetweenSections(
  plan: PlaybookPlan,
  opts: {
    playId: string;
    fromPhaseId: string;
    fromSectionId: string;
    toPhaseId: string;
    toSectionId: string;
  },
): PlaybookPlan {
  if (
    opts.fromPhaseId === opts.toPhaseId &&
    opts.fromSectionId === opts.toSectionId
  ) {
    return plan;
  }
  const removed = removePlayFromPlaybookSection(
    plan,
    opts.fromPhaseId,
    opts.fromSectionId,
    opts.playId,
  );
  return addPlaysToPlaybookSection(
    removed,
    opts.toPhaseId,
    opts.toSectionId,
    [opts.playId],
  );
}

// ============================================================================
// Formation & Concept Discovery / Matching / Gathering Helpers
// ============================================================================

export function getPrimaryFormationLabel(play: PlayDocument): string {
  const m = play.metadata;
  const fromName = m.formationName?.trim();
  if (fromName) return fromName;
  const firstTag = m.formationTags?.find((t) => t.trim().length > 0)?.trim();
  if (firstTag) return firstTag;
  if (getPlayCategory(m) === 'Formation' && m.name?.trim()) {
    return m.name.trim();
  }
  return 'Unassigned';
}

export function getPlayFormationKeys(play: PlayDocument): string[] {
  const m = play.metadata;
  const candidates: string[] = [];
  if (m.formationName?.trim()) candidates.push(m.formationName.trim());
  for (const tag of m.formationTags ?? []) {
    if (tag.trim()) candidates.push(tag.trim());
  }
  if (getPlayCategory(m) === 'Formation' && m.name?.trim()) {
    candidates.push(m.name.trim());
  }
  return normalizeLabelList(candidates);
}

function matchesFormationKey(key: string, needle: string): boolean {
  const k = key.trim().toLowerCase();
  const n = needle.trim().toLowerCase();
  if (!k || !n) return false;
  if (k === n) return true;
  if (n.length >= 2 && k.startsWith(n)) {
    const nextChar = k[n.length];
    return nextChar === ' ' || nextChar === '-' || nextChar === '/' || nextChar === '(';
  }
  return false;
}

export function playMatchesFormation(play: PlayDocument, formation: string): boolean {
  const needle = formation.trim();
  if (!needle) return true;
  return getPlayFormationKeys(play).some((key) => matchesFormationKey(key, needle));
}

export function playMatchesAnyFormation(
  play: PlayDocument,
  formations: readonly string[],
): boolean {
  const cleaned = normalizeLabelList(formations);
  if (cleaned.length === 0) return true;
  return cleaned.some((f) => playMatchesFormation(play, f));
}

export function playMatchesConcept(play: PlayDocument, conceptQuery: string): boolean {
  const needle = conceptQuery.trim().toLowerCase();
  if (!needle) return false;
  const m = play.metadata;
  const category = getPlayCategory(m);
  const wordStartRegex = new RegExp(`(?:^|[\\s/\\-_(&+])${escapeRegExp(needle)}`, 'i');

  const checkField = (value?: string): boolean => {
    const trimmed = value?.trim();
    if (!trimmed) return false;
    return trimmed.toLowerCase() === needle || wordStartRegex.test(trimmed);
  };

  const conceptTags = m.conceptTags ?? [];
  if (conceptTags.some((t) => checkField(t))) return true;
  if (checkField(m.family)) return true;

  // Avoid pulling plain Formation diagrams into Run/Pass concept gathers unless explicitly tagged
  if (category === 'Formation') return false;

  if (checkField(m.name)) return true;
  if (category === 'Run') {
    if (checkField(m.runScheme)) return true;
    if (m.runOption && m.runOption !== 'None (Base Run)' && checkField(m.runOption)) {
      return true;
    }
  }
  if (category === 'Motion' && checkField(m.motionType)) return true;

  return false;
}

export interface AvailableFormationOption {
  label: string;
  playCount: number;
  diagramCount: number;
}

export function collectAvailableFormations(
  plays: PlayDocument[],
  config?: PlaybookConfig | null,
): AvailableFormationOption[] {
  const labelByKey = new Map<string, string>();
  const register = (raw?: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!labelByKey.has(key)) {
      labelByKey.set(key, trimmed);
    }
  };

  for (const tag of config?.filterOptions?.formationTags ?? []) {
    register(tag);
  }
  for (const play of plays) {
    for (const key of getPlayFormationKeys(play)) {
      register(key);
    }
  }

  const options: AvailableFormationOption[] = [];
  for (const label of labelByKey.values()) {
    let playCount = 0;
    let diagramCount = 0;
    for (const play of plays) {
      if (playMatchesFormation(play, label)) {
        playCount += 1;
        if (getPlayCategory(play.metadata) === 'Formation') {
          diagramCount += 1;
        }
      }
    }
    options.push({ label, playCount, diagramCount });
  }

  return options.sort(
    (a, b) => b.playCount - a.playCount || a.label.localeCompare(b.label),
  );
}

export interface AvailableConceptOption {
  label: string;
  matchCount: number;
  totalCount: number;
}

export function collectAvailableConcepts(
  plays: PlayDocument[],
  config?: PlaybookConfig | null,
  formations?: readonly string[],
): AvailableConceptOption[] {
  const labelByKey = new Map<string, string>();
  const register = (raw?: string) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!labelByKey.has(key)) {
      labelByKey.set(key, trimmed);
    }
  };

  for (const tag of config?.filterOptions?.conceptTags ?? []) {
    register(tag);
  }
  for (const play of plays) {
    const m = play.metadata;
    const cat = getPlayCategory(m);
    for (const tag of m.conceptTags ?? []) register(tag);
    register(m.family);
    if (cat === 'Run') {
      register(m.runScheme);
      if (m.runOption && m.runOption !== 'None (Base Run)') register(m.runOption);
    }
    if (cat === 'Motion') {
      register(m.motionType);
    }
  }

  const activeFormations = normalizeLabelList(formations);
  const filteredPlays =
    activeFormations.length > 0
      ? plays.filter((p) => playMatchesAnyFormation(p, activeFormations))
      : plays;

  const options: AvailableConceptOption[] = [];
  for (const label of labelByKey.values()) {
    let totalCount = 0;
    let matchCount = 0;
    for (const p of plays) {
      if (playMatchesConcept(p, label)) totalCount += 1;
    }
    if (activeFormations.length === 0) {
      matchCount = totalCount;
    } else {
      for (const p of filteredPlays) {
        if (playMatchesConcept(p, label)) matchCount += 1;
      }
    }
    options.push({ label, matchCount, totalCount });
  }

  return options.sort(
    (a, b) =>
      b.matchCount - a.matchCount ||
      b.totalCount - a.totalCount ||
      a.label.localeCompare(b.label),
  );
}

export function gatherConceptVariations(opts: {
  plays: PlayDocument[];
  formations: readonly string[];
  concepts: readonly string[];
}): {
  groups: Array<{ concept: string; plays: PlayDocument[] }>;
  uniquePlayIds: string[];
} {
  const formations = normalizeLabelList(opts.formations);
  const concepts = normalizeLabelList(opts.concepts);
  const scopedPlays = opts.plays.filter((p) => playMatchesAnyFormation(p, formations));

  const getFormationOrderIndex = (play: PlayDocument): number => {
    if (formations.length === 0) return 0;
    const idx = formations.findIndex((f) => playMatchesFormation(play, f));
    return idx >= 0 ? idx : formations.length;
  };

  const uniqueSet = new Set<string>();
  const uniquePlayIds: string[] = [];

  const groups = concepts.map((concept) => {
    const matched = scopedPlays
      .filter((play) => playMatchesConcept(play, concept))
      .sort((a, b) => {
        const orderDiff = getFormationOrderIndex(a) - getFormationOrderIndex(b);
        if (orderDiff !== 0) return orderDiff;
        const formDiff = getPrimaryFormationLabel(a).localeCompare(
          getPrimaryFormationLabel(b),
        );
        if (formDiff !== 0) return formDiff;
        return a.metadata.name.localeCompare(b.metadata.name);
      });

    for (const p of matched) {
      if (!uniqueSet.has(p.id)) {
        uniqueSet.add(p.id);
        uniquePlayIds.push(p.id);
      }
    }

    return { concept, plays: matched };
  });

  return { groups, uniquePlayIds };
}

// ============================================================================
// Playbook Formation & Gathering Mutations
// ============================================================================

export function setPlaybookSelectedFormations(
  plan: PlaybookPlan,
  formations: readonly string[],
): PlaybookPlan {
  return {
    ...plan,
    selectedFormations: normalizeLabelList(formations),
  };
}

export function togglePlaybookFormation(
  plan: PlaybookPlan,
  formation: string,
): PlaybookPlan {
  const trimmed = formation.trim();
  if (!trimmed) return plan;
  const current = plan.selectedFormations ?? [];
  const key = trimmed.toLowerCase();
  const exists = current.some((f) => f.toLowerCase() === key);
  const next = exists
    ? current.filter((f) => f.toLowerCase() !== key)
    : [...current, trimmed];
  return {
    ...plan,
    selectedFormations: normalizeLabelList(next),
  };
}

export function addFormationDiagramsToPlaybook(
  plan: PlaybookPlan,
  plays: PlayDocument[],
): { plan: PlaybookPlan; addedCount: number; bucketId: string | null } {
  const selectedFormations = plan.selectedFormations ?? [];
  const formationPlays = plays.filter(
    (p) =>
      getPlayCategory(p.metadata) === 'Formation' &&
      playMatchesAnyFormation(p, selectedFormations),
  );

  if (formationPlays.length === 0) {
    return { plan, addedCount: 0, bucketId: null };
  }

  let targetBucket = plan.phases.find(
    (p) =>
      p.bucketCategory === 'Formations' || p.name.toLowerCase().includes('formation'),
  );
  let phases = [...plan.phases];

  if (!targetBucket) {
    targetBucket = createConceptBucket({
      name: 'Base Formations',
      bucketCategory: 'Formations',
      groupNames: ['Formations'],
    });
    phases = [targetBucket, ...phases];
  }

  let targetSection =
    targetBucket.sections.find((s) => s.name.toLowerCase().includes('formation')) ??
    targetBucket.sections[0];
  let sections = [...targetBucket.sections];

  if (!targetSection) {
    targetSection = {
      id: crypto.randomUUID(),
      name: 'Formations',
      playIds: [],
    };
    sections = [targetSection];
  }

  const seen = new Set(targetSection.playIds);
  const nextPlayIds = [...targetSection.playIds];
  let addedCount = 0;

  for (const play of formationPlays) {
    if (!seen.has(play.id)) {
      seen.add(play.id);
      nextPlayIds.push(play.id);
      addedCount += 1;
    }
  }

  const updatedBucket: PlaybookPhase = {
    ...targetBucket,
    sections: sections.map((s) =>
      s.id === targetSection.id ? { ...s, playIds: nextPlayIds } : s,
    ),
  };

  phases = phases.map((p) => (p.id === targetBucket.id ? updatedBucket : p));

  return {
    plan: { ...plan, phases },
    addedCount,
    bucketId: targetBucket.id,
  };
}

export type ApplyGatheredConceptsOptions =
  | {
      mode: 'into-bucket-grouped';
      targetBucketId: string;
      slideTemplate?: PlaybookGroupSlideTemplate;
      autoSplitToTemplates?: boolean;
      groups: Array<{ concept: string; playIds: string[] }>;
    }
  | {
      mode: 'into-bucket-combined';
      targetBucketId: string;
      combinedGroupName: string;
      slideTemplate?: PlaybookGroupSlideTemplate;
      autoSplitToTemplates?: boolean;
      groups: Array<{ concept: string; playIds: string[] }>;
    }
  | {
      mode: 'new-combined-bucket';
      bucketName: string;
      bucketCategory?: PlaybookBucketCategory;
      targetDate?: string;
      combineIntoSingleGroup?: boolean;
      slideTemplate?: PlaybookGroupSlideTemplate;
      autoSplitToTemplates?: boolean;
      groups: Array<{ concept: string; playIds: string[] }>;
    }
  | {
      mode: 'new-buckets-per-concept';
      bucketCategory?: PlaybookBucketCategory;
      targetDate?: string;
      slideTemplate?: PlaybookGroupSlideTemplate;
      autoSplitToTemplates?: boolean;
      groups: Array<{ concept: string; playIds: string[] }>;
    };

function mergeIds(existing: string[], incoming: string[]): { next: string[]; added: number } {
  const seen = new Set(existing);
  const next = [...existing];
  let added = 0;
  for (const id of incoming) {
    if (!seen.has(id)) {
      seen.add(id);
      next.push(id);
      added += 1;
    }
  }
  return { next, added };
}

function expandGroupForTemplates(
  concept: string,
  playIds: string[],
  slideTemplate?: PlaybookGroupSlideTemplate,
  autoSplitToTemplates = true,
  rememberConceptFilter = true,
): PlaybookSection[] {
  const explicitTemplate =
    slideTemplate && slideTemplate !== 'auto' ? slideTemplate : undefined;

  if (!autoSplitToTemplates) {
    return [
      {
        id: crypto.randomUUID(),
        name: concept,
        ...(rememberConceptFilter ? { conceptFilter: concept } : {}),
        ...(explicitTemplate ? { slideTemplate: explicitTemplate } : {}),
        playIds,
      },
    ];
  }

  const meta = getSlideTemplateMeta(slideTemplate);
  const chunks = chunkPlayIdsForSlideSizes(playIds, meta?.slotCount);
  if (chunks.length <= 1) {
    const resolved = explicitTemplate ?? getDefaultTemplateForPlayCount(playIds.length);
    return [
      {
        id: crypto.randomUUID(),
        name: concept,
        ...(rememberConceptFilter ? { conceptFilter: concept } : {}),
        ...(resolved ? { slideTemplate: resolved } : {}),
        playIds,
      },
    ];
  }

  return chunks.map((chunk, idx) => ({
    id: crypto.randomUUID(),
    name: `${concept} (${idx + 1}/${chunks.length})`,
    ...(rememberConceptFilter && idx === 0 ? { conceptFilter: concept } : {}),
    slideTemplate: resolveTemplateForChunk(slideTemplate, chunk.length),
    playIds: chunk,
  }));
}

export function applyGatheredConceptsToPlaybook(
  plan: PlaybookPlan,
  opts: ApplyGatheredConceptsOptions,
): { plan: PlaybookPlan; createdBucketIds: string[]; addedPlayCount: number } {
  const nonEmptyGroups = opts.groups
    .map((g) => ({
      concept: g.concept.trim(),
      playIds: Array.from(new Set(g.playIds)),
    }))
    .filter((g) => g.concept.length > 0 && g.playIds.length > 0);

  if (nonEmptyGroups.length === 0) {
    return { plan, createdBucketIds: [], addedPlayCount: 0 };
  }

  const autoSplit = opts.autoSplitToTemplates !== false;
  let addedPlayCount = 0;
  const createdBucketIds: string[] = [];

  if (opts.mode === 'into-bucket-grouped') {
    const phases = plan.phases.map((bucket) => {
      if (bucket.id !== opts.targetBucketId) return bucket;
      const nextSections = [...bucket.sections];
      for (const group of nonEmptyGroups) {
        const key = group.concept.toLowerCase();
        const existingIdx = nextSections.findIndex(
          (s) =>
            (s.conceptFilter?.trim().toLowerCase() ?? '') === key ||
            s.name.trim().toLowerCase() === key,
        );
        if (existingIdx >= 0) {
          const existing = nextSections[existingIdx];
          const merged = mergeIds(existing.playIds, group.playIds);
          addedPlayCount += merged.added;
          const updatedTemplate =
            opts.slideTemplate && opts.slideTemplate !== 'auto'
              ? opts.slideTemplate
              : existing.slideTemplate;
          nextSections[existingIdx] = {
            ...existing,
            conceptFilter: existing.conceptFilter ?? group.concept,
            ...(updatedTemplate ? { slideTemplate: updatedTemplate } : {}),
            playIds: merged.next,
          };
        } else {
          addedPlayCount += group.playIds.length;
          nextSections.push(
            ...expandGroupForTemplates(
              group.concept,
              group.playIds,
              opts.slideTemplate,
              autoSplit,
              true,
            ),
          );
        }
      }
      return { ...bucket, sections: nextSections };
    });
    return {
      plan: { ...plan, phases },
      createdBucketIds,
      addedPlayCount,
    };
  }

  if (opts.mode === 'into-bucket-combined') {
    const groupName =
      opts.combinedGroupName.trim() ||
      nonEmptyGroups.map((g) => g.concept).join(' / ');
    const combinedIds = Array.from(new Set(nonEmptyGroups.flatMap((g) => g.playIds)));
    const phases = plan.phases.map((bucket) => {
      if (bucket.id !== opts.targetBucketId) return bucket;
      const key = groupName.toLowerCase();
      const existingIdx = bucket.sections.findIndex(
        (s) => s.name.trim().toLowerCase() === key,
      );
      if (existingIdx >= 0) {
        const nextSections = [...bucket.sections];
        const existing = nextSections[existingIdx];
        const merged = mergeIds(existing.playIds, combinedIds);
        addedPlayCount += merged.added;
        nextSections[existingIdx] = { ...existing, playIds: merged.next };
        return { ...bucket, sections: nextSections };
      }
      addedPlayCount += combinedIds.length;
      return {
        ...bucket,
        sections: [
          ...bucket.sections,
          ...expandGroupForTemplates(
            groupName,
            combinedIds,
            opts.slideTemplate,
            autoSplit,
            false,
          ),
        ],
      };
    });
    return {
      plan: { ...plan, phases },
      createdBucketIds,
      addedPlayCount,
    };
  }

  if (opts.mode === 'new-combined-bucket') {
    const bucketName =
      opts.bucketName.trim() || nonEmptyGroups.map((g) => g.concept).join(' / ');
    const sections: PlaybookSection[] = opts.combineIntoSingleGroup
      ? expandGroupForTemplates(
          bucketName,
          Array.from(new Set(nonEmptyGroups.flatMap((g) => g.playIds))),
          opts.slideTemplate,
          autoSplit,
          false,
        )
      : nonEmptyGroups.flatMap((g) =>
          expandGroupForTemplates(g.concept, g.playIds, opts.slideTemplate, autoSplit, true),
        );

    addedPlayCount = sections.reduce((sum, s) => sum + s.playIds.length, 0);
    const newBucket: PlaybookPhase = {
      id: crypto.randomUUID(),
      name: bucketName,
      bucketCategory: opts.bucketCategory ?? 'Package',
      subtitle: nonEmptyGroups.map((g) => g.concept).join(' · '),
      targetDate: opts.targetDate ?? '',
      notes: '',
      sections,
    };
    createdBucketIds.push(newBucket.id);
    return {
      plan: { ...plan, phases: [...plan.phases, newBucket] },
      createdBucketIds,
      addedPlayCount,
    };
  }

  // new-buckets-per-concept
  const newBuckets: PlaybookPhase[] = nonEmptyGroups.map((g) => {
    addedPlayCount += g.playIds.length;
    const bucket: PlaybookPhase = {
      id: crypto.randomUUID(),
      name: g.concept,
      bucketCategory: opts.bucketCategory ?? 'Package',
      subtitle: '',
      targetDate: opts.targetDate ?? '',
      notes: '',
      sections: expandGroupForTemplates(
        g.concept,
        g.playIds,
        opts.slideTemplate,
        autoSplit,
        true,
      ),
    };
    createdBucketIds.push(bucket.id);
    return bucket;
  });

  return {
    plan: { ...plan, phases: [...plan.phases, ...newBuckets] },
    createdBucketIds,
    addedPlayCount,
  };
}

export function countUnsyncedPlaysForGroup(
  section: PlaybookSection,
  plays: PlayDocument[],
  formations: readonly string[],
): number {
  const query = section.conceptFilter?.trim();
  if (!query) return 0;
  const existing = new Set(section.playIds);
  let count = 0;
  for (const play of plays) {
    if (existing.has(play.id)) continue;
    if (playMatchesAnyFormation(play, formations) && playMatchesConcept(play, query)) {
      count += 1;
    }
  }
  return count;
}

export function syncConceptGroupFromLibrary(
  plan: PlaybookPlan,
  opts: {
    bucketId: string;
    sectionId: string;
    plays: PlayDocument[];
    formations?: readonly string[];
  },
): { plan: PlaybookPlan; addedCount: number } {
  const formations = opts.formations ?? plan.selectedFormations ?? [];
  let addedCount = 0;

  const phases = plan.phases.map((bucket) => {
    if (bucket.id !== opts.bucketId) return bucket;
    return {
      ...bucket,
      sections: bucket.sections.map((section) => {
        if (section.id !== opts.sectionId) return section;
        const query = section.conceptFilter?.trim() || section.name.trim();
        if (!query) return section;
        const matched = gatherConceptVariations({
          plays: opts.plays,
          formations,
          concepts: [query],
        }).groups[0]?.plays ?? [];
        const merged = mergeIds(
          section.playIds,
          matched.map((p) => p.id),
        );
        addedCount = merged.added;
        return {
          ...section,
          conceptFilter: section.conceptFilter ?? query,
          playIds: merged.next,
        };
      }),
    };
  });

  return {
    plan: { ...plan, phases },
    addedCount,
  };
}

// ============================================================================
// Formation x Concept Matrix Helper
// ============================================================================

export interface MatrixGroupColumn {
  sectionId: string;
  sectionName: string;
  conceptFilter?: string;
  slideTemplate?: PlaybookGroupSlideTemplate;
  slidePlan: GroupSlidePlanSummary;
  playIds: string[];
}

export interface MatrixBucketColumn {
  bucketId: string;
  bucketName: string;
  bucketCategory?: PlaybookBucketCategory;
  targetDate?: string;
  totalPlays: number;
  slideCount: number;
  groups: MatrixGroupColumn[];
}

export interface FormationConceptMatrix {
  formations: string[];
  buckets: MatrixBucketColumn[];
  totalSlides: number;
  getPlaysForBucketCell: (formation: string, bucketId: string) => PlayDocument[];
  getPlaysForGroupCell: (
    formation: string,
    bucketId: string,
    sectionId: string,
  ) => PlayDocument[];
  getFormationPlayCount: (formation: string) => number;
}

export function buildFormationConceptMatrix(
  plan: PlaybookPlan,
  playsById: Record<string, PlayDocument>,
): FormationConceptMatrix {
  const formations = normalizeLabelList(plan.selectedFormations ?? []);

  const bucketPlayLookup = new Map<string, PlayDocument[]>();
  const groupPlayLookup = new Map<string, PlayDocument[]>();
  const allUniquePlays = new Map<string, PlayDocument>();

  const buckets: MatrixBucketColumn[] = plan.phases.map((phase) => {
    const bucketSeen = new Set<string>();
    const bucketPlays: PlayDocument[] = [];
    let slideCount = 0;

    const groups: MatrixGroupColumn[] = phase.sections.map((section) => {
      const validPlays = section.playIds
        .map((id) => playsById[id])
        .filter((p): p is PlayDocument => Boolean(p));

      groupPlayLookup.set(`${phase.id}::${section.id}`, validPlays);

      for (const play of validPlays) {
        allUniquePlays.set(play.id, play);
        if (!bucketSeen.has(play.id)) {
          bucketSeen.add(play.id);
          bucketPlays.push(play);
        }
        const alreadyCovered = formations.some((f) => playMatchesFormation(play, f));
        if (!alreadyCovered) {
          const label = getPrimaryFormationLabel(play);
          if (!formations.some((f) => f.toLowerCase() === label.toLowerCase())) {
            formations.push(label);
          }
        }
      }

      const slidePlan = describeGroupSlidePlan(section, validPlays.length);
      slideCount += slidePlan.slideCount;

      return {
        sectionId: section.id,
        sectionName: section.name,
        conceptFilter: section.conceptFilter,
        slideTemplate: section.slideTemplate,
        slidePlan,
        playIds: validPlays.map((p) => p.id),
      };
    });

    bucketPlayLookup.set(phase.id, bucketPlays);

    return {
      bucketId: phase.id,
      bucketName: phase.name,
      bucketCategory: phase.bucketCategory,
      targetDate: phase.targetDate,
      totalPlays: bucketPlays.length,
      slideCount,
      groups,
    };
  });

  const totalSlides = buckets.reduce((sum, b) => sum + b.slideCount, 0);
  const allUniquePlayList = Array.from(allUniquePlays.values());

  const getPlaysForBucketCell = (formation: string, bucketId: string): PlayDocument[] => {
    const list = bucketPlayLookup.get(bucketId) ?? [];
    return list.filter((play) => playMatchesFormation(play, formation));
  };

  const getPlaysForGroupCell = (
    formation: string,
    bucketId: string,
    sectionId: string,
  ): PlayDocument[] => {
    const list = groupPlayLookup.get(`${bucketId}::${sectionId}`) ?? [];
    return list.filter((play) => playMatchesFormation(play, formation));
  };

  const getFormationPlayCount = (formation: string): number =>
    allUniquePlayList.filter((play) => playMatchesFormation(play, formation)).length;

  return {
    formations,
    buckets,
    totalSlides,
    getPlaysForBucketCell,
    getPlaysForGroupCell,
    getFormationPlayCount,
  };
}

// ============================================================================
// Stats & Install Deck Generation
// ============================================================================

export interface PlaybookStats {
  totalScheduledPlays: number;
  uniquePlayCount: number;
  phaseCounts: Record<string, number>;
  playScheduleMap: Record<string, string[]>;
}

export function getPlaybookStats(
  plan: PlaybookPlan,
  playsById?: Record<string, PlayDocument>,
): PlaybookStats {
  let totalScheduledPlays = 0;
  const uniqueIds = new Set<string>();
  const phaseCounts: Record<string, number> = {};
  const playScheduleMap: Record<string, string[]> = {};

  for (const phase of plan.phases) {
    let pCount = 0;
    for (const section of phase.sections) {
      for (const playId of section.playIds) {
        if (playsById && !playsById[playId]) continue;
        pCount += 1;
        totalScheduledPlays += 1;
        uniqueIds.add(playId);
        if (!playScheduleMap[playId]) {
          playScheduleMap[playId] = [];
        }
        if (!playScheduleMap[playId].includes(phase.name)) {
          playScheduleMap[playId].push(phase.name);
        }
      }
    }
    phaseCounts[phase.id] = pCount;
  }

  return {
    totalScheduledPlays,
    uniquePlayCount: uniqueIds.size,
    phaseCounts,
    playScheduleMap,
  };
}

export function buildSlidesForPlaybookSection(opts: {
  bucket: PlaybookPhase;
  section: PlaybookSection;
  playsById: Record<string, PlayDocument>;
}): InstallSlide[] {
  const { bucket, section, playsById } = opts;
  const validIds = section.playIds.filter((id) => Boolean(playsById[id]));
  if (validIds.length === 0) return [];

  const meta = getSlideTemplateMeta(section.slideTemplate);
  const chunks = chunkPlayIdsForSlideSizes(validIds, meta?.slotCount);
  const notes = section.notes?.trim() ?? '';
  const badge = bucket.bucketCategory ?? bucket.name;

  return chunks.map((chunkIds, idx) => {
    const slideTitle =
      chunks.length > 1 ? `${section.name} (${idx + 1}/${chunks.length})` : section.name;
    const effectiveTemplate = resolveTemplateForChunk(
      section.slideTemplate,
      chunkIds.length,
    );
    const captionFor = (playId: string) => {
      const p = playsById[playId];
      return p ? getPrimaryFormationLabel(p) : '';
    };
    const badgeOverrides: Record<string, string> = {};
    for (const id of chunkIds) {
      const label = captionFor(id);
      if (label && label !== 'Unassigned') badgeOverrides[id] = label;
    }

    if (effectiveTemplate === 'play-card') {
      const card = createPlayCardSlide(chunkIds[0]);
      if (notes) {
        card.coachingPointsOverride = notes;
      }
      return card;
    }

    if (effectiveTemplate === 'diagram-notes') {
      const play = playsById[chunkIds[0]];
      const fallbackNotes = play?.metadata.coachingPoints?.trim() ?? '';
      return {
        ...createDiagramNotesSlide(chunkIds[0], slideTitle),
        subtitle: bucket.name,
        badge,
        bodyText: notes || fallbackNotes,
      };
    }

    if (effectiveTemplate === 'diagram-spotlight') {
      const play = playsById[chunkIds[0]];
      const fallbackSummary = play?.metadata.coachingPoints?.trim() ?? '';
      return {
        ...createDiagramSpotlightSlide(chunkIds[0], slideTitle),
        subtitle: bucket.name,
        badge,
        summaryText: notes || fallbackSummary,
      };
    }

    if (effectiveTemplate === 'play-comparison') {
      const leftId = chunkIds[0] ?? '';
      const rightId = chunkIds[1] ?? '';
      return {
        ...createPlayComparisonSlide(leftId, rightId, slideTitle),
        subtitle: bucket.name,
        badge,
        leftCaption: captionFor(leftId),
        leftBadgeOverride: badgeOverrides[leftId],
        rightCaption: captionFor(rightId),
        rightBadgeOverride: badgeOverrides[rightId],
        comparisonNotes: notes,
      };
    }

    if (effectiveTemplate === 'dual-diagram-notes') {
      const topId = chunkIds[0] ?? '';
      const bottomId = chunkIds[1] ?? '';
      return {
        ...createDualDiagramNotesSlide(topId, bottomId, slideTitle),
        subtitle: bucket.name,
        badge,
        topCaption: captionFor(topId),
        bottomCaption: captionFor(bottomId),
        bodyText: notes,
      };
    }

    if (effectiveTemplate === 'triple-diagram-notes') {
      const id0 = chunkIds[0] ?? '';
      const id1 = chunkIds[1] ?? '';
      const id2 = chunkIds[2] ?? '';
      const base = createTripleDiagramNotesSlide(id0, id1, id2, slideTitle);
      return {
        ...base,
        subtitle: bucket.name,
        badge,
        slots: [
          { playId: id0, caption: captionFor(id0) },
          { playId: id1, caption: captionFor(id1) },
          { playId: id2, caption: captionFor(id2) },
        ],
        bodyText: notes,
      };
    }

    const gridLayout = effectiveTemplate === 'play-grid-3x2' ? '3x2' : '2x2';
    return {
      ...createPlayGridSlide(gridLayout, slideTitle, chunkIds),
      subtitle: bucket.name,
      badge,
      cardBadgeOverrides: badgeOverrides,
      ...(notes ? { notesHeading: 'Concept Notes', notesText: notes } : {}),
    };
  });
}

export function generatePreviewSlidesForSection(opts: {
  plan: PlaybookPlan;
  bucket: PlaybookPhase;
  section: PlaybookSection;
  playsById: Record<string, PlayDocument>;
}): { manifest: InstallManifest; slides: InstallSlide[] } {
  const { plan, bucket, section, playsById } = opts;
  const now = new Date().toISOString();
  const slides = buildSlidesForPlaybookSection({ bucket, section, playsById });
  const manifest: InstallManifest = {
    schemaVersion: 1,
    id: `preview-${bucket.id}-${section.id}`,
    title: `${plan.title} — ${bucket.name}`,
    teamLevel: plan.teamLevel,
    brandId: plan.brandId,
    seasonDate: plan.season,
    slides,
    createdAt: now,
    updatedAt: now,
  };
  return { manifest, slides };
}

export function generateInstallManifestFromPhase(opts: {
  plan: PlaybookPlan;
  phase: PlaybookPhase;
  playsById: Record<string, PlayDocument>;
  existingManifest?: InstallManifest | null;
}): InstallManifest {
  const { plan, phase, playsById, existingManifest } = opts;
  const now = new Date().toISOString();
  const title = `${plan.title} — ${phase.name}`;

  const slides: InstallSlide[] = [
    createCoverSlide(
      title,
      plan.teamLevel,
      phase.subtitle?.trim() || `${plan.season}${phase.targetDate ? ` • ${phase.targetDate}` : ''}`,
    ),
  ];

  for (const section of phase.sections) {
    const validIds = section.playIds.filter((id) => Boolean(playsById[id]));
    if (validIds.length === 0) continue;

    slides.push({
      ...createSectionDividerSlide(
        section.name,
        `${phase.name} • ${validIds.length} play${validIds.length === 1 ? '' : 's'}`,
      ),
      badge: phase.name,
    });

    slides.push(...buildSlidesForPlaybookSection({ bucket: phase, section, playsById }));
  }

  return {
    schemaVersion: 1,
    id: existingManifest?.id ?? crypto.randomUUID(),
    title,
    teamLevel: plan.teamLevel,
    brandId: plan.brandId,
    teamLabels: existingManifest?.teamLabels ?? [],
    topics: existingManifest?.topics ?? [phase.name],
    seasonDate: phase.targetDate?.trim() || plan.season,
    presentationId: existingManifest?.presentationId,
    slides,
    createdAt: existingManifest?.createdAt ?? now,
    updatedAt: now,
  };
}

export const generateInstallManifestFromBucket = generateInstallManifestFromPhase;

export function generateInstallManifestFromPlaybook(opts: {
  plan: PlaybookPlan;
  playsById: Record<string, PlayDocument>;
  existingManifest?: InstallManifest | null;
}): InstallManifest {
  const { plan, playsById, existingManifest } = opts;
  const now = new Date().toISOString();

  const slides: InstallSlide[] = [
    createCoverSlide(
      plan.title,
      plan.teamLevel,
      `${plan.season} • Complete Concept Playbook`,
    ),
  ];

  for (const phase of plan.phases) {
    const nonEmptySections = phase.sections
      .map((section) => ({
        section,
        validIds: section.playIds.filter((id) => Boolean(playsById[id])),
      }))
      .filter((entry) => entry.validIds.length > 0);

    if (nonEmptySections.length === 0) continue;

    const phaseTotal = nonEmptySections.reduce((sum, e) => sum + e.validIds.length, 0);
    slides.push({
      ...createSectionDividerSlide(
        phase.name,
        phase.subtitle?.trim() ||
          `${phase.targetDate ? `${phase.targetDate} • ` : ''}${phaseTotal} play${phaseTotal === 1 ? '' : 's'}`,
      ),
      badge: phase.bucketCategory ?? 'Concept Bucket',
    });

    for (const { section, validIds } of nonEmptySections) {
      slides.push({
        ...createSectionDividerSlide(
          section.name,
          `${phase.name} • ${validIds.length} play${validIds.length === 1 ? '' : 's'}`,
        ),
        badge: phase.name,
      });

      slides.push(...buildSlidesForPlaybookSection({ bucket: phase, section, playsById }));
    }
  }

  return {
    schemaVersion: 1,
    id: existingManifest?.id ?? crypto.randomUUID(),
    title: `${plan.title} — Full Playbook`,
    teamLevel: plan.teamLevel,
    brandId: plan.brandId,
    teamLabels: existingManifest?.teamLabels ?? [],
    topics: existingManifest?.topics ?? ['Full Playbook'],
    seasonDate: plan.season,
    presentationId: existingManifest?.presentationId,
    slides,
    createdAt: existingManifest?.createdAt ?? now,
    updatedAt: now,
  };
}
