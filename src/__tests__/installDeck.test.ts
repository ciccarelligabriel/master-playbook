import { describe, expect, it } from 'vitest';
import { createDefaultConfig, createNewPlay } from '../utils/defaults';
import {
  createBrandProfile,
  createCoverSlide,
  createNewInstallManifest,
  createPlayCardSlide,
  createPlayGridSlide,
  createSectionDividerSlide,
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
  reorderSlides,
  resolveBrandForInstall,
  sanitizeBrandLogoFileName,
} from '../utils/installDeck';

describe('installDeck utilities', () => {
  it('creates all 4 slide layouts and install manifests cleanly', () => {
    const cover = createCoverSlide('Week 1 Install', 'Varsity', 'Base Offense');
    const divider = createSectionDividerSlide('Quick Game', 'Half-Slide');
    const card = createPlayCardSlide('play-1', '64 Stick (Alert)');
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
    expect(card.type).toBe('play-card');
    expect(card.titleOverride).toBe('64 Stick (Alert)');
    expect(grid.type).toBe('play-grid');
    expect(grid.playIds).toHaveLength(6);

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
});
