import type {
  InstallManifest,
  InstallSlide,
  PlayCategory,
  PlayDocument,
  PlaybookPhase,
  PlaybookPlan,
  PlaybookSection,
} from '../types/playbook';
import {
  createCoverSlide,
  createPlayCardSlide,
  createSectionDividerSlide,
} from './installDeck';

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
  if (n.includes('run') || n.includes('option') || n.includes('gap') || n.includes('zone')) {
    return 'Run';
  }
  if (n.includes('pass') || n.includes('quick') || n.includes('screen') || n.includes('rpo')) {
    return 'Pass';
  }
  return 'All';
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
): PlaybookPhase {
  return {
    id: crypto.randomUUID(),
    name: name.trim() || 'Install Phase',
    subtitle: '',
    targetDate: '',
    notes: '',
    sections: createDefaultPlaybookSections(sectionNames),
  };
}

export function createNewPlaybookPlan(opts: {
  title: string;
  season?: string;
  teamLevel?: string;
  brandId?: string;
  phaseCount?: number;
}): PlaybookPlan {
  const now = new Date().toISOString();
  const count = Math.max(1, Math.min(16, Math.round(opts.phaseCount ?? DEFAULT_PLAYBOOK_PHASE_COUNT)));
  const phases = Array.from({ length: count }, (_, idx) =>
    createPlaybookPhase(`Install ${idx + 1}`),
  );
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title: opts.title.trim() || 'Untitled Playbook',
    season: opts.season?.trim() || `${new Date().getFullYear()} Season`,
    teamLevel: opts.teamLevel?.trim() || 'Varsity',
    brandId: opts.brandId ?? 'default-studio',
    notes: '',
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
): PlaybookPlan {
  const nextName = name?.trim() || `Install ${plan.phases.length + 1}`;
  return {
    ...plan,
    phases: [...plan.phases, createPlaybookPhase(nextName, sectionNames)],
  };
}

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
              { id: crypto.randomUUID(), name: trimmed, playIds: [] },
            ],
          }
        : phase,
    ),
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
      ...createSectionDividerSlide(section.name, `${phase.name} • ${validIds.length} play${validIds.length === 1 ? '' : 's'}`),
      badge: phase.name,
    });

    for (const playId of validIds) {
      slides.push(createPlayCardSlide(playId));
    }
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
      `${plan.season} • Complete Phased Playbook`,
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
          `${phase.targetDate ? `${phase.targetDate} • ` : ''}${phaseTotal} scheduled play${phaseTotal === 1 ? '' : 's'}`,
      ),
      badge: 'Install Phase',
    });

    for (const { section, validIds } of nonEmptySections) {
      slides.push({
        ...createSectionDividerSlide(
          section.name,
          `${phase.name} • ${validIds.length} play${validIds.length === 1 ? '' : 's'}`,
        ),
        badge: phase.name,
      });

      for (const playId of validIds) {
        slides.push(createPlayCardSlide(playId));
      }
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
