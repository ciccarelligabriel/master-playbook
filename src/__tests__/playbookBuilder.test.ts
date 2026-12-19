import { describe, expect, it } from 'vitest';
import { createNewPlay } from '../utils/defaults';
import {
  addPhaseToPlaybook,
  addPlaysToPlaybookSection,
  addSectionToPhase,
  createNewPlaybookPlan,
  generateInstallManifestFromPhase,
  generateInstallManifestFromPlaybook,
  getPlaybookStats,
  inferCategoryForSectionName,
  movePlayBetweenSections,
  reorderPlaybookPhases,
  reorderPlaysInSection,
} from '../utils/playbookBuilder';

describe('playbookBuilder', () => {
  it('creates a default 4-phase playbook with 5 sections per phase', () => {
    const plan = createNewPlaybookPlan({
      title: '2026 Offense',
      season: '2026 Fall',
      teamLevel: 'Varsity',
      brandId: 'brand-1',
    });
    expect(plan.phases).toHaveLength(4);
    expect(plan.phases.map((p) => p.name)).toEqual([
      'Install 1',
      'Install 2',
      'Install 3',
      'Install 4',
    ]);
    expect(plan.phases[0].sections.map((s) => s.name)).toEqual([
      'Formations',
      'Motion',
      'Run',
      'Pass',
      'Protection',
    ]);
  });

  it('infers picker categories from section names', () => {
    expect(inferCategoryForSectionName('Formations')).toBe('Formation');
    expect(inferCategoryForSectionName('Motion & Shifts')).toBe('Motion');
    expect(inferCategoryForSectionName('Run Game')).toBe('Run');
    expect(inferCategoryForSectionName('Pass Concepts')).toBe('Pass');
    expect(inferCategoryForSectionName('Pass Protection')).toBe('Pass Protection');
    expect(inferCategoryForSectionName('Red Zone Specials')).toBe('All');
  });

  it('supports adding/reordering phases, sections, and moving/reordering plays', () => {
    let plan = createNewPlaybookPlan({ title: 'Base' });
    plan = addPhaseToPlaybook(plan, 'Install 5');
    expect(plan.phases).toHaveLength(5);

    plan = reorderPlaybookPhases(plan, 4, 0);
    expect(plan.phases[0].name).toBe('Install 5');

    const p1 = plan.phases[1];
    plan = addSectionToPhase(plan, p1.id, 'Screens');
    expect(plan.phases[1].sections.at(-1)?.name).toBe('Screens');

    const runSec = p1.sections.find((s) => s.name === 'Run')!;
    const passSec = p1.sections.find((s) => s.name === 'Pass')!;
    plan = addPlaysToPlaybookSection(plan, p1.id, runSec.id, ['p1', 'p2', 'p1']);
    expect(plan.phases[1].sections.find((s) => s.id === runSec.id)?.playIds).toEqual([
      'p1',
      'p2',
    ]);

    plan = reorderPlaysInSection(plan, p1.id, runSec.id, 1, 0);
    expect(plan.phases[1].sections.find((s) => s.id === runSec.id)?.playIds).toEqual([
      'p2',
      'p1',
    ]);

    plan = movePlayBetweenSections(plan, {
      playId: 'p1',
      fromPhaseId: p1.id,
      fromSectionId: runSec.id,
      toPhaseId: p1.id,
      toSectionId: passSec.id,
    });
    expect(plan.phases[1].sections.find((s) => s.id === runSec.id)?.playIds).toEqual(['p2']);
    expect(plan.phases[1].sections.find((s) => s.id === passSec.id)?.playIds).toEqual(['p1']);
  });

  it('computes stats and generates synced phase and full-playbook install manifests', () => {
    const play1 = createNewPlay();
    play1.id = 'play-1';
    play1.metadata.name = '3x2 Spread';
    const play2 = createNewPlay();
    play2.id = 'play-2';
    play2.metadata.name = 'Inside Zone';
    const playsById = { [play1.id]: play1, [play2.id]: play2 };

    let plan = createNewPlaybookPlan({ title: 'Varsity Playbook', phaseCount: 2 });
    const phase1 = plan.phases[0];
    const phase2 = plan.phases[1];
    plan = addPlaysToPlaybookSection(
      plan,
      phase1.id,
      phase1.sections.find((s) => s.name === 'Formations')!.id,
      ['play-1'],
    );
    plan = addPlaysToPlaybookSection(
      plan,
      phase2.id,
      phase2.sections.find((s) => s.name === 'Run')!.id,
      ['play-2', 'missing-play'],
    );

    const stats = getPlaybookStats(plan, playsById);
    expect(stats.totalScheduledPlays).toBe(2);
    expect(stats.uniquePlayCount).toBe(2);
    expect(stats.playScheduleMap['play-1']).toEqual(['Install 1']);
    expect(stats.playScheduleMap['play-2']).toEqual(['Install 2']);

    const phaseManifest = generateInstallManifestFromPhase({
      plan,
      phase: plan.phases[0],
      playsById,
    });
    // Cover + 1 section divider + 1 play card
    expect(phaseManifest.slides.map((s) => s.type)).toEqual([
      'cover',
      'section-divider',
      'play-card',
    ]);

    const synced = generateInstallManifestFromPhase({
      plan,
      phase: plan.phases[0],
      playsById,
      existingManifest: { ...phaseManifest, presentationId: 'slides-123' },
    });
    expect(synced.id).toBe(phaseManifest.id);
    expect(synced.presentationId).toBe('slides-123');

    const fullManifest = generateInstallManifestFromPlaybook({ plan, playsById });
    // Cover + Phase1 Divider + Formations Divider + play-1 + Phase2 Divider + Run Divider + play-2
    expect(fullManifest.slides).toHaveLength(7);
  });
});
