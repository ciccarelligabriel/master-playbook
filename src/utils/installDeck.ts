import type {
  BrandProfile,
  InstallManifest,
  InstallSlide,
  InstallSlideCover,
  InstallSlidePlayCard,
  InstallSlidePlayGrid,
  InstallSlideSectionDivider,
  PlayDocument,
  PlayGridLayout,
  PlaybookConfig,
} from '../types/playbook';

export const DEFAULT_BRAND_COLORS = {
  primaryColor: '#0F223D',
  accentColor: '#B91C1C',
  slideBgColor: '#F3F4F6',
} as const;

const ALLOWED_LOGO_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'svg']);

/**
 * Creates a new BrandProfile initialized with the default dark navy studio palette.
 */
export function createBrandProfile(name = 'New Team Profile'): BrandProfile {
  return {
    id: `brand-${crypto.randomUUID().slice(0, 8)}`,
    name,
    primaryColor: DEFAULT_BRAND_COLORS.primaryColor,
    accentColor: DEFAULT_BRAND_COLORS.accentColor,
    slideBgColor: DEFAULT_BRAND_COLORS.slideBgColor,
  };
}

/**
 * Produces a deterministic, filesystem-safe filename for a brand logo in `/brands/`.
 */
export function sanitizeBrandLogoFileName(
  brandId: string,
  originalName: string,
  timestamp = Date.now(),
): string {
  const safeBrand = brandId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'brand';
  const rawExt = originalName.split('.').pop()?.toLowerCase() ?? 'png';
  const ext = ALLOWED_LOGO_EXTENSIONS.has(rawExt) ? rawExt : 'png';
  return `${safeBrand}-${timestamp}.${ext}`;
}

/**
 * Creates a branded Cover slide for an install deck.
 */
export function createCoverSlide(
  title: string,
  teamLevel: string,
  subtitle = 'Canadian 12-Man Install Deck',
): InstallSlideCover {
  return {
    id: crypto.randomUUID(),
    type: 'cover',
    title: title.trim() || 'Untitled Install',
    teamLevel: teamLevel.trim() || 'Varsity',
    subtitle,
  };
}

/**
 * Creates a Section Divider banner slide.
 */
export function createSectionDividerSlide(
  title = 'Quick Game',
  subtitle = 'Half-Slide Protection',
): InstallSlideSectionDivider {
  return {
    id: crypto.randomUUID(),
    type: 'section-divider',
    title,
    subtitle,
  };
}

/**
 * Creates a 1-Play Install Card slide referencing a master play.
 */
export function createPlayCardSlide(
  playId: string,
  titleOverride?: string,
): InstallSlidePlayCard {
  const trimmed = titleOverride?.trim();
  return {
    id: crypto.randomUUID(),
    type: 'play-card',
    playId,
    ...(trimmed ? { titleOverride: trimmed } : {}),
  };
}

/**
 * Creates a Multi-Play Grid slide (`2x2` or `3x2`).
 */
export function createPlayGridSlide(
  gridLayout: PlayGridLayout = '2x2',
  title = 'Concept Overview',
  playIds: string[] = [],
): InstallSlidePlayGrid {
  const capacity = getGridSlotCapacity(gridLayout);
  return {
    id: crypto.randomUUID(),
    type: 'play-grid',
    title,
    subtitle: '',
    gridLayout,
    playIds: playIds.slice(0, capacity),
  };
}

/**
 * Creates a new InstallManifest optionally pre-populated with a Cover slide and play cards.
 */
export function createNewInstallManifest(opts: {
  title: string;
  teamLevel: string;
  brandId: string;
  playIds?: string[];
  includeCover?: boolean;
}): InstallManifest {
  const now = new Date().toISOString();
  const title = opts.title.trim() || 'Untitled Install';
  const teamLevel = opts.teamLevel.trim() || 'Varsity';
  const slides: InstallSlide[] = [];

  if (opts.includeCover) {
    slides.push(createCoverSlide(title, teamLevel));
  }

  for (const playId of opts.playIds ?? []) {
    slides.push(createPlayCardSlide(playId));
  }

  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title,
    teamLevel,
    brandId: opts.brandId || 'default-studio',
    seasonDate: now.slice(0, 10),
    slides,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Returns a new array with the item at `fromIndex` moved to `toIndex`.
 */
export function reorderSlides<T>(slides: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slides.length ||
    toIndex >= slides.length
  ) {
    return [...slides];
  }
  const next = [...slides];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Resolves the display title for a 1-play install card without mutating the master play.
 */
export function getPlayCardTitle(slide: InstallSlidePlayCard, play?: PlayDocument): string {
  const override = slide.titleOverride?.trim();
  if (override) return override;
  return play?.metadata.name ?? 'Missing Play';
}

/**
 * Returns maximum number of plays displayed by a grid layout.
 */
export function getGridSlotCapacity(layout: PlayGridLayout): number {
  return layout === '3x2' ? 6 : 4;
}

/**
 * Resolves the BrandProfile for an install deck, falling back to activeBrand or defaults.
 */
export function resolveBrandForInstall(
  config: PlaybookConfig | null,
  brandId?: string,
): BrandProfile {
  const brands = config?.brands ?? [];
  if (brandId) {
    const byId = brands.find((b) => b.id === brandId);
    if (byId) return byId;
  }
  if (config?.activeBrandId) {
    const active = brands.find((b) => b.id === config.activeBrandId);
    if (active) return active;
  }
  if (brands[0]) return brands[0];
  return {
    id: 'default-studio',
    name: 'Default Studio',
    ...DEFAULT_BRAND_COLORS,
  };
}

/**
 * Returns a human-readable label for a slide type.
 */
export function getSlideTypeLabel(slide: InstallSlide): string {
  switch (slide.type) {
    case 'cover':
      return 'Cover';
    case 'section-divider':
      return 'Divider';
    case 'play-card':
      return '1-Play Card';
    case 'play-grid':
      return slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid';
  }
}

/**
 * Computes legible foreground text color ('#FFFFFF' or '#0F172A') for any 6-digit hex background.
 */
export function getContrastTextColor(hexColor: string): '#FFFFFF' | '#0F172A' {
  const cleaned = hexColor.replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) return '#FFFFFF';
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}
