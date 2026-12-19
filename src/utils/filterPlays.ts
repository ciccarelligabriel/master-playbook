import type { ActiveRunOptionFilter, FilterState, PlayDocument } from '../types/playbook';
import { getPlayCategory } from './defaults';

export function createEmptyFilterState(): FilterState {
  return {
    search: '',
    playCategory: [],
    runScheme: [],
    runOption: [],
    formationFamily: [],
    motionType: [],
    tempoBucket: [],
    tier: [],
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
  count += filters.playCategory.length;
  count += filters.runScheme.length;
  count += filters.runOption.length;
  count += filters.formationFamily.length;
  count += filters.motionType.length;
  count += filters.tempoBucket.length;
  count += filters.tier.length;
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

export function filterPlays(plays: PlayDocument[], filters: FilterState): PlayDocument[] {
  const query = filters.search.trim().toLowerCase();

  return plays.filter((play) => {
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
        m.formationFamily ?? '',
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
        !filters.runOption.includes(m.runOption as ActiveRunOptionFilter)
      ) {
        return false;
      }
    }
    if (filters.formationFamily.length > 0) {
      if (
        category !== 'Formation' ||
        !m.formationFamily ||
        !filters.formationFamily.includes(m.formationFamily)
      ) {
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
    if (filters.tier.length > 0 && !filters.tier.includes(m.tier)) {
      return false;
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
