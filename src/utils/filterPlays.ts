import type { FilterState, PlayDocument } from '../types/playbook';
import { getPlayCategory } from './defaults';

export function createEmptyFilterState(): FilterState {
  return {
    search: '',
    favoritesOnly: false,
    playCategory: [],
    runScheme: [],
    runOption: [],
    formationTags: [],
    conceptTags: [],
    motionType: [],
    tempoBucket: [],
    personnel: [],
    routeStructure: [],
    protection: [],
    readFilter: [],
    direction: [],
  };
}

export function countActiveFilters(filters: FilterState): number {
  let count = 0;
  if (filters.search.trim().length > 0) count += 1;
  if (filters.favoritesOnly) count += 1;
  count += filters.playCategory.length;
  count += filters.runScheme.length;
  count += filters.runOption.length;
  count += filters.formationTags.length;
  count += filters.conceptTags.length;
  count += filters.motionType.length;
  count += filters.tempoBucket.length;
  count += filters.personnel.length;
  count += filters.routeStructure.length;
  count += filters.protection.length;
  count += filters.readFilter.length;
  count += filters.direction.length;
  return count;
}

export function toggleFilterValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function mergeUniqueOptions(
  configured: readonly string[],
  used: readonly string[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...configured, ...used]) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function collectUsedTags(plays: PlayDocument[]): {
  formationTags: string[];
  conceptTags: string[];
} {
  const formSet = new Set<string>();
  const formOut: string[] = [];
  const conceptSet = new Set<string>();
  const conceptOut: string[] = [];

  for (const play of plays) {
    for (const tag of play.metadata.formationTags ?? []) {
      const trimmed = tag.trim();
      const key = trimmed.toLowerCase();
      if (trimmed && !formSet.has(key)) {
        formSet.add(key);
        formOut.push(trimmed);
      }
    }
    for (const tag of play.metadata.conceptTags ?? []) {
      const trimmed = tag.trim();
      const key = trimmed.toLowerCase();
      if (trimmed && !conceptSet.has(key)) {
        conceptSet.add(key);
        conceptOut.push(trimmed);
      }
    }
  }

  return {
    formationTags: formOut.sort((a, b) => a.localeCompare(b)),
    conceptTags: conceptOut.sort((a, b) => a.localeCompare(b)),
  };
}

export function collectUsedCategoryValues(plays: PlayDocument[]) {
  const pick = (getter: (p: PlayDocument) => string | undefined): string[] => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const p of plays) {
      const val = getter(p)?.trim();
      if (!val || val === 'None (Base Run)') continue;
      const key = val.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(val);
      }
    }
    return out;
  };

  return {
    runSchemes: pick((p) =>
      getPlayCategory(p.metadata) === 'Run' ? p.metadata.runScheme : undefined,
    ),
    runOptions: pick((p) =>
      getPlayCategory(p.metadata) === 'Run' ? p.metadata.runOption : undefined,
    ),
    motionTypes: pick((p) =>
      getPlayCategory(p.metadata) === 'Motion' ? p.metadata.motionType : undefined,
    ),
    passTempos: pick((p) =>
      getPlayCategory(p.metadata) === 'Pass' && p.metadata.tempoBucket !== 'Run'
        ? p.metadata.tempoBucket
        : undefined,
    ),
    readFilters: pick((p) =>
      getPlayCategory(p.metadata) === 'Pass' ? p.metadata.readFilter : undefined,
    ),
    routeStructures: pick((p) => {
      const cat = getPlayCategory(p.metadata);
      return cat === 'Pass' || cat === 'Formation' || cat === 'Run'
        ? p.metadata.routeStructure
        : undefined;
    }),
    protections: pick((p) => {
      const cat = getPlayCategory(p.metadata);
      return cat === 'Pass' || cat === 'Pass Protection'
        ? p.metadata.protection
        : undefined;
    }),
    personnel: pick((p) => p.metadata.personnel),
    directions: pick((p) => p.metadata.direction),
  };
}

export function filterPlays(
  plays: PlayDocument[],
  filters: FilterState,
  favoritePlayIds?: ReadonlySet<string> | readonly string[],
): PlayDocument[] {
  const query = filters.search.trim().toLowerCase();
  const favSet = favoritePlayIds
    ? favoritePlayIds instanceof Set
      ? favoritePlayIds
      : new Set(favoritePlayIds)
    : null;

  return plays.filter((play) => {
    if (filters.favoritesOnly && (!favSet || !favSet.has(play.id))) {
      return false;
    }
    const m = play.metadata;
    const category = getPlayCategory(m);

    if (query.length > 0) {
      const searchable = [
        category,
        m.name,
        m.family,
        m.formationName,
        m.coachingPoints,
        m.protectionCall,
        m.runScheme ?? '',
        m.runOption ?? '',
        ...(m.formationTags ?? []),
        ...(m.conceptTags ?? []),
        m.motionType ?? '',
        m.runDetails?.aimingPoint ?? '',
        m.runDetails?.blockingRule ?? '',
        m.runDetails?.rbTrack ?? '',
        m.runDetails?.readKey ?? '',
        m.formationDetails?.strengthCall ?? '',
        m.formationDetails?.alignmentRules ?? '',
        m.formationDetails?.hashAdjustments ?? '',
        m.formationDetails?.stressPoints ?? '',
        m.motionDetails?.motionPlayer ?? '',
        m.motionDetails?.timingCue ?? '',
        m.motionDetails?.manZoneTell ?? '',
        m.motionDetails?.leverageGoal ?? '',
        m.protectionDetails?.slideDirection ?? '',
        m.protectionDetails?.manSideRules ?? '',
        m.protectionDetails?.hotSightRules ?? '',
        m.protectionDetails?.blitzAdjustments ?? '',
        m.acts.advantage,
        m.acts.concept,
        m.acts.thirdFix,
        m.acts.scramble,
        m.assignments.OL,
        m.assignments.RB,
        m.assignments.W,
        m.assignments.Z,
        m.assignments.Slot,
        m.assignments.H,
        m.assignments.F,
      ]
        .join(' ')
        .toLowerCase();

      if (!searchable.includes(query)) {
        return false;
      }
    }

    // AND across categories, OR within each category
    if (filters.playCategory.length > 0 && !filters.playCategory.includes(category)) {
      return false;
    }
    if (filters.runScheme.length > 0) {
      if (category !== 'Run' || !m.runScheme || !filters.runScheme.includes(m.runScheme)) {
        return false;
      }
    }
    if (filters.runOption.length > 0) {
      if (
        category !== 'Run' ||
        !m.runOption ||
        m.runOption === 'None (Base Run)' ||
        !filters.runOption.includes(m.runOption)
      ) {
        return false;
      }
    }
    if (filters.formationTags.length > 0) {
      const playTags = (m.formationTags ?? []).map((t) => t.trim().toLowerCase());
      const hasMatch = filters.formationTags.some((t) =>
        playTags.includes(t.trim().toLowerCase()),
      );
      if (!hasMatch) {
        return false;
      }
    }
    if (filters.conceptTags.length > 0) {
      const playTags = (m.conceptTags ?? []).map((t) => t.trim().toLowerCase());
      const legacyFamily = m.family.trim().toLowerCase();
      const hasMatch = filters.conceptTags.some((t) => {
        const key = t.trim().toLowerCase();
        return playTags.includes(key) || (legacyFamily.length > 0 && legacyFamily === key);
      });
      if (!hasMatch) {
        return false;
      }
    }
    if (filters.motionType.length > 0) {
      if (
        category !== 'Motion' ||
        !m.motionType ||
        !filters.motionType.includes(m.motionType)
      ) {
        return false;
      }
    }
    if (filters.tempoBucket.length > 0) {
      const matchesRunTempo = category === 'Run' && filters.tempoBucket.includes('Run');
      const matchesPassTempo =
        category === 'Pass' && filters.tempoBucket.includes(m.tempoBucket);
      if (!matchesRunTempo && !matchesPassTempo) {
        return false;
      }
    }
    if (filters.personnel.length > 0 && !filters.personnel.includes(m.personnel)) {
      return false;
    }
    if (filters.routeStructure.length > 0) {
      if (
        category === 'Motion' ||
        category === 'Pass Protection' ||
        !filters.routeStructure.includes(m.routeStructure)
      ) {
        return false;
      }
    }
    if (filters.protection.length > 0) {
      if (
        (category !== 'Pass' && category !== 'Pass Protection') ||
        !filters.protection.includes(m.protection)
      ) {
        return false;
      }
    }
    if (filters.readFilter.length > 0) {
      if (category !== 'Pass' || !filters.readFilter.includes(m.readFilter)) {
        return false;
      }
    }
    if (filters.direction.length > 0 && !filters.direction.includes(m.direction)) {
      return false;
    }

    return true;
  });
}
