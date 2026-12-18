import type { FilterState, PlayDocument } from '../types/playbook';

export function createEmptyFilterState(): FilterState {
  return {
    search: '',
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

    if (query.length > 0) {
      const searchable = [
        m.name,
        m.family,
        m.formationName,
        m.coachingPoints,
        m.protectionCall,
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
    if (filters.tempoBucket.length > 0 && !filters.tempoBucket.includes(m.tempoBucket)) {
      return false;
    }
    if (filters.tier.length > 0 && !filters.tier.includes(m.tier)) {
      return false;
    }
    if (filters.personnel.length > 0 && !filters.personnel.includes(m.personnel)) {
      return false;
    }
    if (
      filters.routeStructure.length > 0 &&
      !filters.routeStructure.includes(m.routeStructure)
    ) {
      return false;
    }
    if (filters.protection.length > 0 && !filters.protection.includes(m.protection)) {
      return false;
    }
    if (filters.readFilter.length > 0 && !filters.readFilter.includes(m.readFilter)) {
      return false;
    }
    if (filters.direction.length > 0 && !filters.direction.includes(m.direction)) {
      return false;
    }

    return true;
  });
}
