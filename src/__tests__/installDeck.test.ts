import { describe, expect, it } from 'vitest';
import {
  createDefaultConfig,
  createNewPlay,
  resolveAssignmentRoleLabel,
} from '../utils/defaults';
import {
  createBrandProfile,
  createConceptIntroSlide,
  createCoverSlide,
  createDiagramNotesSlide,
  createNewInstallManifest,
  createPlayCardSlide,
  createPlayComparisonSlide,
  createPlayGridSlide,
  createSectionDividerSlide,
  createTwoColumnNotesSlide,
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
  getSlideTypeLabel,
  parseSlideTextLines,
  reorderSlides,
  resolveBrandForInstall,
  sanitizeBrandLogoFileName,
} from '../utils/installDeck';

describe('installDeck utilities', () => {
  it('creates all 8 slide layouts and install manifests cleanly', () => {
    const cover = createCoverSlide('Week 1 Install', 'Varsity', 'Base Offense');
    const divider = createSectionDividerSlide('Quick Game', 'Half-Slide');
    const intro = createConceptIntroSlide('Formations Intro', 'Base Alignments', 'Formations');
    const twoCol = createTwoColumnNotesSlide('Base vs Flip', 'Rules');
    const diagNotes = createDiagramNotesSlide('play-1', '3x2 Spread Breakdown');
    const card = createPlayCardSlide('play-1', '64 Stick (Alert)');
    const compare = createPlayComparisonSlide('play-1', 'play-2', 'Base vs Adjustment');
    const grid = createPlayGridSlide('3x2', 'Pass Concepts', [
      'p1',
      'p2',
      'p3',
      'p4',
      'p5',
      'p6',
      'p7',
    ]);

    expect(cover.type).toBe('cover');
    expect(divider.type).toBe('section-divider');
    expect(intro.type).toBe('concept-intro');
    expect(intro.badge).toBe('Formations');
    expect(twoCol.type).toBe('two-column-notes');
    expect(diagNotes.type).toBe('diagram-notes');
    expect(diagNotes.playId).toBe('play-1');
    expect(card.type).toBe('play-card');
    expect(card.titleOverride).toBe('64 Stick (Alert)');
    expect(compare.type).toBe('play-comparison');
    expect(compare.leftPlayId).toBe('play-1');
    expect(compare.rightPlayId).toBe('play-2');
    expect(grid.type).toBe('play-grid');
    expect(grid.playIds).toHaveLength(6);

    expect(getSlideTypeLabel(cover)).toBe('Cover');
    expect(getSlideTypeLabel(divider)).toBe('Divider');
    expect(getSlideTypeLabel(intro)).toBe('Concept Intro');
    expect(getSlideTypeLabel(twoCol)).toBe('2-Col Notes');
    expect(getSlideTypeLabel(diagNotes)).toBe('Diagram + Notes');
    expect(getSlideTypeLabel(card)).toBe('1-Play Card');
    expect(getSlideTypeLabel(compare)).toBe('2-Play Compare');
    expect(getSlideTypeLabel(grid)).toBe('3×2 Grid');
    expect(getSlideTypeLabel(createPlayGridSlide('2x2'))).toBe('2×2 Grid');

    const manifest = createNewInstallManifest({
      title: 'Week 2',
      teamLevel: 'Bantam',
      brandId: 'brand-bantam',
      playIds: ['p1', 'p2'],
      includeCover: true,
    });
    expect(manifest.slides).toHaveLength(3);
    expect(manifest.slides[0].type).toBe('cover');
    expect(manifest.slides[1].type).toBe('play-card');
    expect(manifest.brandId).toBe('brand-bantam');
  });

  it('parses multi-line slide notes by stripping bullet and number markers', () => {
    const raw = `
      - First rule
      * Second rule
      • Third rule

      1. Fourth rule
      2) Fifth rule
      Plain line
    `;
    expect(parseSlideTextLines(raw)).toEqual([
      'First rule',
      'Second rule',
      'Third rule',
      'Fourth rule',
      'Fifth rule',
      'Plain line',
    ]);
    expect(parseSlideTextLines('   \n\n  ')).toEqual([]);
  });

  it('reorders slides immutably without losing elements', () => {
    const input = ['a', 'b', 'c', 'd'];
    expect(reorderSlides(input, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(reorderSlides(input, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(reorderSlides(input, -1, 2)).toEqual(['a', 'b', 'c', 'd']);
    expect(input).toEqual(['a', 'b', 'c', 'd']);
  });

  it('applies per-install titleOverride without mutating the master play', () => {
    const play = createNewPlay();
    play.metadata.name = '64 Stick';
    const slideWithOverride = createPlayCardSlide(play.id, '64 Stick (Boundary)');
    const slideDefault = createPlayCardSlide(play.id);

    expect(getPlayCardTitle(slideWithOverride, play)).toBe('64 Stick (Boundary)');
    expect(getPlayCardTitle(slideDefault, play)).toBe('64 Stick');
    expect(play.metadata.name).toBe('64 Stick');
    expect(getPlayCardTitle(slideDefault, undefined)).toBe('Missing Play');
  });

  it('computes grid capacity, logo filenames, brand resolution, and contrast text', () => {
    expect(getGridSlotCapacity('2x2')).toBe(4);
    expect(getGridSlotCapacity('3x2')).toBe(6);

    expect(sanitizeBrandLogoFileName('barons varsity!', 'crest.svg', 1000)).toBe(
      'baronsvarsity-1000.svg',
    );
    expect(sanitizeBrandLogoFileName('team1', 'bad.exe', 2000)).toBe('team1-2000.png');

    const config = createDefaultConfig();
    const bantam = createBrandProfile('Barons Bantam');
    config.brands.push(bantam);
    config.activeBrandId = bantam.id;

    expect(resolveBrandForInstall(config, 'default-studio').id).toBe('default-studio');
    expect(resolveBrandForInstall(config, 'missing-id').id).toBe(bantam.id);
    expect(resolveBrandForInstall(null).primaryColor).toBe('#0F223D');

    expect(getContrastTextColor('#0F223D')).toBe('#FFFFFF');
    expect(getContrastTextColor('#F3F4F6')).toBe('#0F172A');
  });

  it('resolves custom canvas player labels for roles and install slides', () => {
    const play = createNewPlay();
    // Simulate coach renaming W -> X, F -> W, RB -> B, H -> S, Slot -> Y
    play.canvas.offense = play.canvas.offense.map((p) => {
      if (p.roleKey === 'W') return { ...p, label: 'X' };
      if (p.roleKey === 'F') return { ...p, label: 'W' };
      if (p.roleKey === 'RB') return { ...p, label: 'B' };
      if (p.roleKey === 'H') return { ...p, label: 'S' };
      if (p.roleKey === 'Slot') return { ...p, label: 'y' };
      return p;
    });

    expect(
      resolveAssignmentRoleLabel('OL', play.canvas.offense, 'OL (5)', {
        preferCustomOnly: true,
      }),
    ).toBe('OL (5)');
    expect(
      resolveAssignmentRoleLabel('W', play.canvas.offense, 'W (Weak WR)', {
        preferCustomOnly: true,
      }),
    ).toBe('X');
    expect(
      resolveAssignmentRoleLabel('F', play.canvas.offense, 'F (FB / Weak Slot)', {
        preferCustomOnly: true,
      }),
    ).toBe('W');
    expect(
      resolveAssignmentRoleLabel('RB', play.canvas.offense, 'RB', {
        preferCustomOnly: true,
      }),
    ).toBe('B');
    // Unchanged roleKey keeps default descriptive label in MetadataDrawer
    expect(
      resolveAssignmentRoleLabel('Z', play.canvas.offense, 'Z (Strong WR)', {
        preferCustomOnly: true,
      }),
    ).toBe('Z (Strong WR)');
    // Uppercase formatting for 1-Play Install Cards
    expect(
      resolveAssignmentRoleLabel('Slot', play.canvas.offense, 'SLOT', {
        uppercase: true,
      }),
    ).toBe('Y');
    // Missing offense falls back to default label
    expect(
      resolveAssignmentRoleLabel('W', undefined, 'W (Weak WR)', {
        preferCustomOnly: true,
      }),
    ).toBe('W (Weak WR)');
  });
});
