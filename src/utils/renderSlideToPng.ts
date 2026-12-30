import type {
  BrandProfile,
  InstallManifest,
  InstallSlide,
  InstallSlideAgendaChecklist,
  InstallSlideConceptIntro,
  InstallSlideCover,
  InstallSlideDiagramNotes,
  InstallSlideDiagramSpotlight,
  InstallSlideDualDiagramNotes,
  InstallSlidePlayCard,
  InstallSlidePlayComparison,
  InstallSlidePlayGrid,
  InstallSlideSectionDivider,
  InstallSlideTable,
  InstallSlideThreeColumnCards,
  InstallSlideTripleDiagramNotes,
  InstallSlideTwoColumnNotes,
  PlayAssignments,
  PlayDocument,
  SlideListStyle,
} from '../types/playbook';
import {
  getPlayCategory,
  getShortMotionType,
  getShortRunScheme,
  isRunOptionPlay,
  resolveAssignmentRoleLabel,
} from './defaults';
import {
  computeBodyDensity,
  computeDiagramNotesLayout,
  computeDiagramSpotlightLayout,
  computeDualDiagramLayout,
  computeIntroBulletDensity,
  computePlayCardLayout,
  computePlayComparisonLayout,
  computePlayGridLayout,
  computeTableSlideLayout,
  computeTripleDiagramLayout,
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
  getSlideTextScaleMultiplier,
  parseSlideBodyBlocks,
  resolveSlideSurfacePalette,
  type SlideSurfacePalette,
} from './installDeck';

export const EXPORT_SLIDE_WIDTH = 1920;
export const EXPORT_SLIDE_HEIGHT = 1080;

const FONT_DISPLAY = '"Barlow Condensed", "Inter", sans-serif';
const FONT_SANS = '"Inter", system-ui, -apple-system, sans-serif';
const FONT_MONO = '"JetBrains Mono", ui-monospace, monospace';

const ASSIGNMENT_ROWS: Array<{ key: keyof PlayAssignments; label: string }> = [
  { key: 'OL', label: 'OL' },
  { key: 'RB', label: 'RB' },
  { key: 'W', label: 'W' },
  { key: 'Z', label: 'Z' },
  { key: 'Slot', label: 'SLOT' },
  { key: 'H', label: 'H' },
  { key: 'F', label: 'F' },
];

export interface RenderSlideOptions {
  slide: InstallSlide;
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
}

function loadImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function hexToRgba(hex: string, alpha: number): string {
  const cleaned = hex.replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(cleaned)) {
    return `rgba(255,255,255,${alpha})`;
  }
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
): void {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function strokeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  stroke: string,
  lineWidth: number,
): void {
  ctx.save();
  traceRoundedRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
  ctx.restore();
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (iw <= 0 || ih <= 0) return;
  const scale = Math.min(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
): void {
  if (maxWidth <= 0) return;
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }
  const ellipsis = '…';
  let value = text;
  while (value.length > 0 && ctx.measureText(value + ellipsis).width > maxWidth) {
    value = value.slice(0, -1);
  }
  ctx.fillText(value + ellipsis, x, y);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        current = words.slice(i).join(' ');
        break;
      }
      current = words[i];
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    return lines.slice(0, maxLines);
  }
  return lines;
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const lines = wrapTextLines(ctx, text, maxWidth, maxLines);
  for (let i = 0; i < lines.length; i += 1) {
    const lineY = y + i * lineHeight;
    if (i === lines.length - 1) {
      drawTruncatedText(ctx, lines[i], x, lineY, maxWidth);
    } else {
      ctx.fillText(lines[i], x, lineY);
    }
  }
  return lines.length * lineHeight;
}

function drawSlideBodyBlocks(
  ctx: CanvasRenderingContext2D,
  opts: {
    text: string;
    listStyle: SlideListStyle;
    x: number;
    y: number;
    maxWidth: number;
    maxHeight: number;
    baseFontSize: number;
    bulletColor: string;
    accentTextColor: string;
    palette: SlideSurfacePalette;
    maxItems?: number;
    showDividers?: boolean;
    emptyLabel?: string;
  },
): void {
  const {
    text,
    listStyle,
    x,
    y,
    maxWidth,
    maxHeight,
    baseFontSize,
    bulletColor,
    accentTextColor,
    palette,
    maxItems,
    showDividers = false,
    emptyLabel = 'Add points or notes in the Slide Inspector.',
  } = opts;

  const rawItems = parseSlideBodyBlocks(text, listStyle);
  const items =
    typeof maxItems === 'number' && Number.isFinite(maxItems)
      ? rawItems.slice(0, maxItems)
      : rawItems;
  const density = computeBodyDensity(items.length, baseFontSize);

  if (items.length === 0) {
    ctx.save();
    ctx.fillStyle = palette.placeholderText;
    ctx.font = `600 ${Math.max(18, Math.round(baseFontSize * 0.92))}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(ctx, emptyLabel, x, y, maxWidth, Math.round(baseFontSize * 1.3), 3);
    ctx.restore();
    return;
  }

  if (listStyle === 'paragraphs') {
    const lineH = Math.round(density.fontSize * 1.38);
    const gap = Math.max(8, Math.round(density.fontSize * 0.56));
    let cursorY = y;
    ctx.save();
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `500 ${density.fontSize}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (const para of items) {
      const remainingH = y + maxHeight - cursorY;
      if (remainingH < lineH) break;
      const allowedLines = Math.max(1, Math.floor(remainingH / lineH));
      const used = drawWrappedText(ctx, para, x, cursorY, maxWidth, lineH, allowedLines);
      cursorY += used + gap;
    }
    ctx.restore();
    return;
  }

  const lineH = Math.round(density.fontSize * 1.32);
  const gap = showDividers ? density.dividerGap : density.gap;
  const itemInnerGap = items.length > 9 ? 10 : 14;
  let cursorY = y;

  items.forEach((line, idx) => {
    const remainingH = y + maxHeight - cursorY;
    if (remainingH < lineH) return;
    const maxLines = Math.max(1, Math.min(8, Math.floor(remainingH / lineH)));

    ctx.save();
    if (listStyle === 'numbered') {
      const badgeSize = density.badgeSize;
      fillRoundedRect(ctx, x, cursorY + 1, badgeSize, badgeSize, 8, bulletColor);
      ctx.fillStyle = accentTextColor;
      ctx.font = `800 ${density.badgeFontSize}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1).padStart(2, '0'), x + badgeSize / 2, cursorY + badgeSize / 2 + 2);

      const textX = x + badgeSize + itemInnerGap;
      ctx.fillStyle = palette.textPrimary;
      ctx.font = `600 ${density.fontSize}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const used = drawWrappedText(ctx, line, textX, cursorY, maxWidth - (badgeSize + itemInnerGap), lineH, maxLines);
      cursorY += Math.max(badgeSize + 2, used) + gap;
    } else {
      const dotR = Math.max(3.5, density.bulletDotSize / 2);
      ctx.fillStyle = bulletColor;
      ctx.beginPath();
      ctx.arc(x + dotR, cursorY + Math.round(density.fontSize * 0.62), dotR, 0, Math.PI * 2);
      ctx.fill();

      const textX = x + dotR * 2 + itemInnerGap;
      ctx.fillStyle = palette.textPrimary;
      ctx.font = `600 ${density.fontSize}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const used = drawWrappedText(ctx, line, textX, cursorY, maxWidth - (dotR * 2 + itemInnerGap), lineH, maxLines);
      cursorY += used + gap;
    }

    if (showDividers && idx < items.length - 1 && cursorY < y + maxHeight - 6) {
      ctx.strokeStyle = palette.dividerColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, cursorY - gap / 2);
      ctx.lineTo(x + maxWidth, cursorY - gap / 2);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawBrandMonogram(
  ctx: CanvasRenderingContext2D,
  name: string,
  accentColor: string,
  x: number,
  y: number,
  size: number,
): void {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'MP';

  const radius = Math.round(size * 0.2);
  fillRoundedRect(ctx, x, y, size, size, radius, accentColor);
  strokeRoundedRect(ctx, x, y, size, size, radius, 'rgba(255,255,255,0.35)', 3);

  ctx.save();
  ctx.fillStyle = getContrastTextColor(accentColor);
  ctx.font = `800 ${Math.round(size * 0.42)}px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initials, x + size / 2, y + size / 2 + 2);
  ctx.restore();
}

function drawSlideHeaderBar(
  ctx: CanvasRenderingContext2D,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  title: string,
  subtitle: string,
  badgeText: string | undefined,
  slideNumber: number,
  totalSlides: number,
  showBadge = true,
): void {
  const headerH = 124;
  const headerText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, headerH);

  ctx.fillStyle = brand.accentColor;
  ctx.fillRect(0, headerH - 8, EXPORT_SLIDE_WIDTH, 8);

  if (logoImg) {
    fillRoundedRect(ctx, 44, 19, 78, 78, 14, 'rgba(255,255,255,0.12)');
    drawContainedImage(ctx, logoImg, 50, 25, 66, 66);
  } else {
    drawBrandMonogram(ctx, brand.name, brand.accentColor, 44, 21, 74);
  }

  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillStyle = hexToRgba(headerText, 0.9);
  ctx.font = `600 20px ${FONT_MONO}`;
  const brandRightW = ctx.measureText(brand.name).width;
  ctx.fillText(brand.name, EXPORT_SLIDE_WIDTH - 44, 34);
  ctx.fillStyle = hexToRgba(headerText, 0.72);
  ctx.font = `600 17px ${FONT_MONO}`;
  ctx.fillText(`${slideNumber} / ${totalSlides}`, EXPORT_SLIDE_WIDTH - 44, 62);
  ctx.restore();

  let badgeWidth = 0;
  if (showBadge && badgeText) {
    ctx.save();
    ctx.font = `800 25px ${FONT_DISPLAY}`;
    const upperBadge = badgeText.toUpperCase();
    const tw = ctx.measureText(upperBadge).width;
    badgeWidth = tw + 44;
    const bx = EXPORT_SLIDE_WIDTH - 44 - Math.max(brandRightW, 90) - 24 - badgeWidth;
    const by = 32;
    fillRoundedRect(ctx, bx, by, badgeWidth, 52, 10, brand.accentColor);
    ctx.fillStyle = accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(upperBadge, bx + badgeWidth / 2, by + 27);
    ctx.restore();
  }

  const titleMaxW = Math.max(
    420,
    EXPORT_SLIDE_WIDTH - 144 - 44 - Math.max(brandRightW, 90) - badgeWidth - 68,
  );

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = headerText;
  ctx.font = `800 50px ${FONT_DISPLAY}`;
  drawTruncatedText(ctx, title.toUpperCase(), 144, 20, titleMaxW);

  ctx.fillStyle = hexToRgba(headerText, 0.85);
  ctx.font = `600 21px ${FONT_SANS}`;
  drawTruncatedText(ctx, subtitle, 144, 76, titleMaxW);
  ctx.restore();
}

function drawCoverSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideCover,
  manifest: InstallManifest,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const primaryText = palette.heroText;
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.heroBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  ctx.fillStyle = brand.accentColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, 16);
  ctx.fillRect(0, 0, 24, EXPORT_SLIDE_HEIGHT);

  ctx.save();
  ctx.strokeStyle = hexToRgba(primaryText, 0.12);
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(EXPORT_SLIDE_WIDTH - 592, 100);
  ctx.lineTo(EXPORT_SLIDE_WIDTH - 592, EXPORT_SLIDE_HEIGHT - 100);
  ctx.moveTo(EXPORT_SLIDE_WIDTH - 72, 100);
  ctx.lineTo(EXPORT_SLIDE_WIDTH - 72, EXPORT_SLIDE_HEIGHT - 100);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = hexToRgba(primaryText, 0.08);
  for (let i = 0; i < 5; i += 1) {
    const ly = 100 + i * ((EXPORT_SLIDE_HEIGHT - 200) / 4);
    ctx.beginPath();
    ctx.moveTo(EXPORT_SLIDE_WIDTH - 592, ly);
    ctx.lineTo(EXPORT_SLIDE_WIDTH - 72, ly);
    ctx.stroke();
  }
  ctx.restore();

  if (logoImg) {
    fillRoundedRect(ctx, 96, 72, 140, 140, 24, hexToRgba(primaryText, 0.1));
    strokeRoundedRect(ctx, 96, 72, 140, 140, 24, hexToRgba(primaryText, 0.2), 2);
    drawContainedImage(ctx, logoImg, 110, 86, 112, 112);
  } else {
    drawBrandMonogram(ctx, brand.name, brand.accentColor, 96, 78, 128);
  }

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryText;
  ctx.font = `700 42px ${FONT_DISPLAY}`;
  ctx.fillText(brand.name.toUpperCase(), 264, 102);
  ctx.fillStyle = hexToRgba(primaryText, 0.72);
  ctx.font = `600 22px ${FONT_SANS}`;
  ctx.fillText(
    (slide.headerTagline?.trim() || 'Canadian 12-Man Football Playbook').toUpperCase(),
    264,
    156,
  );
  ctx.restore();

  const levelLabel = (slide.teamLevel || manifest.teamLevel || 'VARSITY').toUpperCase();
  ctx.save();
  ctx.font = `800 34px ${FONT_DISPLAY}`;
  const lw = Math.max(160, ctx.measureText(levelLabel).width + 68);
  const lx = EXPORT_SLIDE_WIDTH - 96 - lw;
  fillRoundedRect(ctx, lx, 104, lw, 68, 12, brand.accentColor);
  ctx.fillStyle = accentText;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(levelLabel, lx + lw / 2, 139);
  ctx.restore();

  fillRoundedRect(ctx, 96, 396, 120, 8, 4, brand.accentColor);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryText;
  const titleSize = Math.round(120 * scale);
  ctx.font = `800 ${titleSize}px ${FONT_DISPLAY}`;
  const titleHeight = drawWrappedText(
    ctx,
    (slide.title || manifest.title || 'UNTITLED INSTALL').toUpperCase(),
    96,
    436,
    1440,
    Math.round(titleSize * 0.98),
    2,
  );
  if (slide.subtitle.trim()) {
    ctx.fillStyle = hexToRgba(primaryText, 0.86);
    const subSize = Math.round(38 * scale);
    ctx.font = `500 ${subSize}px ${FONT_SANS}`;
    drawWrappedText(ctx, slide.subtitle, 96, 464 + titleHeight, 1220, Math.round(subSize * 1.35), 2);
  }
  ctx.restore();

  ctx.strokeStyle = hexToRgba(primaryText, 0.16);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, EXPORT_SLIDE_HEIGHT - 134);
  ctx.lineTo(EXPORT_SLIDE_WIDTH - 96, EXPORT_SLIDE_HEIGHT - 134);
  ctx.stroke();

  ctx.save();
  ctx.fillStyle = hexToRgba(primaryText, 0.82);
  ctx.textBaseline = 'top';
  ctx.font = `600 24px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText((slide.footerLeft?.trim() || manifest.title || '').toUpperCase(), 96, EXPORT_SLIDE_HEIGHT - 102);
  ctx.font = `600 24px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    (slide.footerRight?.trim() || manifest.seasonDate || 'SEASON INSTALL').toUpperCase(),
    EXPORT_SLIDE_WIDTH - 96,
    EXPORT_SLIDE_HEIGHT - 102,
  );
  ctx.restore();
}

function drawSectionDividerSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideSectionDivider,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = palette.heroText;
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.heroBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  ctx.fillStyle = brand.accentColor;
  ctx.fillRect(0, 0, 36, EXPORT_SLIDE_HEIGHT);
  ctx.fillRect(0, EXPORT_SLIDE_HEIGHT - 22, EXPORT_SLIDE_WIDTH, 22);

  if (logoImg) {
    drawContainedImage(ctx, logoImg, 112, 64, 64, 64);
  } else {
    drawBrandMonogram(ctx, brand.name, brand.accentColor, 112, 64, 64);
  }

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = hexToRgba(primaryText, 0.9);
  ctx.font = `700 32px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.fillText(brand.name.toUpperCase(), 196, 98);

  ctx.fillStyle = hexToRgba(primaryText, 0.72);
  ctx.font = `600 24px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`SLIDE ${slideNumber} / ${totalSlides}`, EXPORT_SLIDE_WIDTH - 96, 98);
  ctx.restore();

  if (showBadge) {
    const badgeLabel = (slide.badge?.trim() || 'Install Section').toUpperCase();
    ctx.save();
    ctx.font = `800 24px ${FONT_SANS}`;
    const bw = Math.max(220, ctx.measureText(badgeLabel).width + 52);
    fillRoundedRect(ctx, 112, 336, bw, 52, 10, brand.accentColor);
    ctx.fillStyle = accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeLabel, 112 + bw / 2, 363);
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryText;
  const titleSize = Math.round(132 * scale);
  ctx.font = `800 ${titleSize}px ${FONT_DISPLAY}`;
  const titleH = drawWrappedText(
    ctx,
    (slide.title || 'SECTION TITLE').toUpperCase(),
    112,
    420,
    1580,
    Math.round(titleSize * 0.95),
    2,
  );
  const subRuleY = 448 + titleH;
  ctx.strokeStyle = hexToRgba(primaryText, 0.22);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(112, subRuleY);
  ctx.lineTo(1320, subRuleY);
  ctx.stroke();

  ctx.fillStyle = brand.accentColor;
  ctx.beginPath();
  ctx.arc(121, subRuleY + 48, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hexToRgba(primaryText, 0.9);
  ctx.font = `600 ${Math.round(42 * scale)}px ${FONT_SANS}`;
  drawTruncatedText(
    ctx,
    slide.subtitle || 'Concept Bucket & Protection',
    148,
    subRuleY + 26,
    1260,
  );
  ctx.restore();
}

function drawConceptIntroSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideConceptIntro,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'numbered';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Concept Introduction',
    slide.subtitle || 'Install Foundation & Key Rules',
    slide.badge?.trim() || 'Concept Intro',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const padX = 48;
  const contentW = EXPORT_SLIDE_WIDTH - padX * 2;
  let cursorY = 124 + 36;

  const overviewH = 190;
  fillRoundedRect(ctx, padX, cursorY, contentW, overviewH, 18, palette.cardBg);
  strokeRoundedRect(ctx, padX, cursorY, contentW, overviewH, 18, palette.cardBorder, 2);
  fillRoundedRect(ctx, padX, cursorY, 12, overviewH, 4, brand.accentColor);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = brand.accentColor;
  ctx.font = `800 17px ${FONT_SANS}`;
  ctx.fillText((slide.overviewHeading?.trim() || 'Overview').toUpperCase(), padX + 38, cursorY + 26);
  ctx.fillStyle = palette.textPrimary;
  const ovSize = Math.round(28 * scale);
  ctx.font = `600 ${ovSize}px ${FONT_SANS}`;
  drawWrappedText(
    ctx,
    slide.overview.trim() || 'Add an overview paragraph to introduce this concept.',
    padX + 38,
    cursorY + 56,
    contentW - 76,
    Math.round(ovSize * 1.38),
    3,
  );
  ctx.restore();

  cursorY += overviewH + 26;

  const hasCallout = Boolean(slide.calloutTitle?.trim() || slide.calloutBody?.trim());
  const calloutH = hasCallout ? 96 : 0;
  const bulletsAvailH = EXPORT_SLIDE_HEIGHT - 36 - cursorY - (hasCallout ? calloutH + 26 : 0);

  const bulletsText = slide.bulletPoints.join('\n');
  const bullets = parseSlideBodyBlocks(bulletsText, listStyle);

  if (bullets.length === 0) {
    fillRoundedRect(ctx, padX, cursorY, contentW, 120, 16, palette.emptySlotBg);
    ctx.save();
    ctx.setLineDash([10, 8]);
    strokeRoundedRect(ctx, padX, cursorY, contentW, 120, 16, palette.cardBorder, 2);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = palette.placeholderText;
    ctx.font = `600 ${Math.round(24 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Add key bullet points (one per line) in the Slide Inspector.', padX + 36, cursorY + 60);
    ctx.restore();
  } else if (listStyle === 'paragraphs') {
    const boxH = Math.min(bulletsAvailH, 520);
    fillRoundedRect(ctx, padX, cursorY, contentW, boxH, 16, palette.cardBg);
    strokeRoundedRect(ctx, padX, cursorY, contentW, boxH, 16, palette.cardBorder, 2);
    drawSlideBodyBlocks(ctx, {
      text: bulletsText,
      listStyle: 'paragraphs',
      x: padX + 34,
      y: cursorY + 28,
      maxWidth: contentW - 68,
      maxHeight: boxH - 56,
      baseFontSize: Math.round(26 * scale),
      bulletColor: brand.accentColor,
      accentTextColor: accentText,
      palette,
    });
  } else {
    const useTwoCols =
      slide.bulletColumns === 2
        ? true
        : slide.bulletColumns === 1
          ? false
          : bullets.length >= 4;
    const cols = useTwoCols ? 2 : 1;
    const rows = Math.ceil(bullets.length / cols);
    const bulletDensity = computeIntroBulletDensity(rows, useTwoCols, scale);
    const gapX = bulletDensity.gap;
    const gapY = bulletDensity.gap;
    const cardW = (contentW - gapX * (cols - 1)) / cols;
    const rawCardH = (bulletsAvailH - gapY * (rows - 1)) / rows;
    const cardH = rows <= 3 ? Math.min(useTwoCols ? 156 : 132, Math.max(76, rawCardH)) : Math.max(52, rawCardH);

    bullets.forEach((point, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cardW + gapX);
      const y = cursorY + row * (cardH + gapY);

      fillRoundedRect(ctx, x, y, cardW, cardH, 16, palette.cardBg);
      strokeRoundedRect(ctx, x, y, cardW, cardH, 16, palette.cardBorder, 2);

      ctx.save();
      const badgeSz = Math.min(bulletDensity.badgeSize, Math.max(24, Math.floor(cardH - 14)));
      if (listStyle === 'numbered') {
        const bx = x + bulletDensity.padX;
        const by = rows >= 5 ? y + (cardH - badgeSz) / 2 : y + bulletDensity.padY;
        fillRoundedRect(ctx, bx, by, badgeSz, badgeSz, rows >= 5 ? 9 : 12, brand.accentColor);
        ctx.fillStyle = accentText;
        ctx.font = `800 ${bulletDensity.badgeFontSize}px ${FONT_DISPLAY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1).padStart(2, '0'), bx + badgeSz / 2, by + badgeSz / 2 + 1);
      } else {
        const dotR = rows >= 5 ? 5.5 : 7;
        ctx.fillStyle = brand.accentColor;
        ctx.beginPath();
        ctx.arc(x + bulletDensity.padX + dotR, rows >= 5 ? y + cardH / 2 : y + bulletDensity.padY + 14, dotR, 0, Math.PI * 2);
        ctx.fill();
      }

      const ptSize = bulletDensity.fontSize;
      const lineH = Math.round(ptSize * (rows >= 5 ? 1.24 : 1.32));
      const textOffsetX =
        listStyle === 'numbered'
          ? bulletDensity.padX + badgeSz + bulletDensity.innerGap
          : bulletDensity.padX + (rows >= 5 ? 11 : 14) + bulletDensity.innerGap;
      const maxLines = Math.max(1, Math.floor((cardH - bulletDensity.padY * 2) / lineH));
      ctx.fillStyle = palette.textPrimary;
      ctx.font = `600 ${ptSize}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const textTop = rows >= 5 ? y + Math.max(6, (cardH - lineH) / 2) : y + bulletDensity.padY + 2;
      drawWrappedText(
        ctx,
        point,
        x + textOffsetX,
        textTop,
        cardW - textOffsetX - bulletDensity.padX,
        lineH,
        maxLines,
      );
      ctx.restore();
    });
  }

  if (hasCallout) {
    const cy = EXPORT_SLIDE_HEIGHT - 36 - calloutH;
    fillRoundedRect(ctx, padX, cy, contentW, calloutH, 16, brand.primaryColor);

    const badgeLabel = (slide.calloutTitle?.trim() || 'KEY RULE').toUpperCase();
    ctx.save();
    ctx.font = `800 24px ${FONT_DISPLAY}`;
    const bw = Math.min(340, ctx.measureText(badgeLabel).width + 38);
    fillRoundedRect(ctx, padX + 30, cy + 23, bw, 50, 10, brand.accentColor);

    ctx.fillStyle = accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, badgeLabel, padX + 30 + bw / 2, cy + 49, bw - 18);

    ctx.fillStyle = primaryText;
    ctx.font = `600 ${Math.round(24 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    drawTruncatedText(
      ctx,
      slide.calloutBody?.trim() || '',
      padX + 52 + bw,
      cy + 48,
      contentW - bw - 82,
    );
    ctx.restore();
  }
}

function drawTwoColumnNotesSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideTwoColumnNotes,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Rules & Adjustments',
    slide.subtitle || 'Side-by-Side Breakdown',
    slide.badge?.trim() || 'Rules & Notes',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const pad = 36;
  const gap = 28;
  let topY = 124 + pad;
  const innerW = EXPORT_SLIDE_WIDTH - pad * 2;

  if (slide.introText?.trim()) {
    const introH = 74;
    fillRoundedRect(ctx, pad, topY, innerW, introH, 14, palette.cardBg);
    strokeRoundedRect(ctx, pad, topY, innerW, introH, 14, palette.cardBorder, 1.5);
    fillRoundedRect(ctx, pad, topY, 10, introH, 4, brand.accentColor);
    ctx.save();
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `600 ${Math.round(23 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, slide.introText.trim(), pad + 26, topY + introH / 2, innerW - 52);
    ctx.restore();
    topY += introH + 22;
  }

  const hasFooter = Boolean(slide.footerNote?.trim());
  const footerH = hasFooter ? 74 : 0;
  const colH = EXPORT_SLIDE_HEIGHT - topY - pad - (hasFooter ? footerH + 22 : 0);

  const availW = innerW - gap;
  const leftRatio =
    slide.columnSplit === 'left-wide' ? 1.45 / 2.45 : slide.columnSplit === 'right-wide' ? 1 / 2.45 : 0.5;
  const leftW = Math.round(availW * leftRatio);
  const rightW = availW - leftW;

  const drawCol = (
    x: number,
    w: number,
    heading: string,
    body: string,
    headerBg: string,
    headerFg: string,
    bulletColor: string,
  ) => {
    fillRoundedRect(ctx, x, topY, w, colH, 18, palette.cardBg);
    strokeRoundedRect(ctx, x, topY, w, colH, 18, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, x, topY, w, colH, 18);
    ctx.clip();
    ctx.fillStyle = headerBg;
    ctx.fillRect(x, topY, w, 82);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = headerFg;
    ctx.font = `800 38px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, (heading || 'SECTION').toUpperCase(), x + 30, topY + 42, w - 60);
    ctx.restore();

    drawSlideBodyBlocks(ctx, {
      text: body,
      listStyle,
      x: x + 30,
      y: topY + 108,
      maxWidth: w - 60,
      maxHeight: colH - 134,
      baseFontSize: Math.round(26 * scale),
      bulletColor,
      accentTextColor: getContrastTextColor(bulletColor),
      palette,
      showDividers: listStyle !== 'paragraphs',
      emptyLabel: 'Add points (one per line) in the Slide Inspector.',
    });
  };

  drawCol(pad, leftW, slide.leftHeading, slide.leftBody, brand.primaryColor, primaryText, brand.primaryColor);
  drawCol(pad + leftW + gap, rightW, slide.rightHeading, slide.rightBody, brand.accentColor, accentText, brand.accentColor);

  if (hasFooter) {
    const fy = EXPORT_SLIDE_HEIGHT - pad - footerH;
    fillRoundedRect(ctx, pad, fy, innerW, footerH, 14, palette.cardBg);
    strokeRoundedRect(ctx, pad, fy, innerW, footerH, 14, palette.cardBorder, 1.5);
    fillRoundedRect(ctx, pad, fy, 10, footerH, 4, brand.primaryColor);
    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 ${Math.round(22 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, slide.footerNote?.trim() || '', pad + 28, fy + footerH / 2, innerW - 56);
    ctx.restore();
  }
}

function drawThreeColumnCardsSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideThreeColumnCards,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Concept Pillars',
    slide.subtitle || 'Key Rules Across Every Phase',
    slide.badge?.trim() || '3-Col Cards',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const pad = 36;
  const gap = 24;
  const innerW = EXPORT_SLIDE_WIDTH - pad * 2;
  let topY = 124 + pad;

  if (slide.introText?.trim()) {
    const introH = 74;
    fillRoundedRect(ctx, pad, topY, innerW, introH, 14, palette.cardBg);
    strokeRoundedRect(ctx, pad, topY, innerW, introH, 14, palette.cardBorder, 1.5);
    fillRoundedRect(ctx, pad, topY, 10, introH, 4, brand.accentColor);
    ctx.save();
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `600 ${Math.round(23 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, slide.introText.trim(), pad + 26, topY + introH / 2, innerW - 52);
    ctx.restore();
    topY += introH + 22;
  }

  const hasFooter = Boolean(slide.footerNote?.trim());
  const footerH = hasFooter ? 74 : 0;
  const colH = EXPORT_SLIDE_HEIGHT - topY - pad - (hasFooter ? footerH + 22 : 0);
  const colW = (innerW - gap * 2) / 3;

  const headerStyles = [
    { bg: brand.primaryColor, fg: primaryText, bullet: brand.primaryColor },
    { bg: brand.accentColor, fg: accentText, bullet: brand.accentColor },
    {
      bg: palette.isDark ? '#1E3A5F' : '#1E293B',
      fg: '#FFFFFF',
      bullet: palette.isDark ? '#38BDF8' : '#1E293B',
    },
  ];

  slide.columns.forEach((col, idx) => {
    const x = pad + idx * (colW + gap);
    const st = headerStyles[idx];

    fillRoundedRect(ctx, x, topY, colW, colH, 18, palette.cardBg);
    strokeRoundedRect(ctx, x, topY, colW, colH, 18, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, x, topY, colW, colH, 18);
    ctx.clip();
    ctx.fillStyle = st.bg;
    ctx.fillRect(x, topY, colW, 78);
    ctx.restore();

    let headingX = x + 24;
    if (col.tag?.trim()) {
      ctx.save();
      ctx.font = `800 22px ${FONT_DISPLAY}`;
      const tagStr = col.tag.trim().toUpperCase();
      const tw = Math.max(48, ctx.measureText(tagStr).width + 24);
      fillRoundedRect(ctx, x + 24, topY + 20, tw, 38, 8, 'rgba(255,255,255,0.2)');
      ctx.fillStyle = st.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagStr, x + 24 + tw / 2, topY + 40);
      ctx.restore();
      headingX = x + 24 + tw + 14;
    }

    ctx.save();
    ctx.fillStyle = st.fg;
    ctx.font = `800 34px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      (col.heading || `Column ${idx + 1}`).toUpperCase(),
      headingX,
      topY + 40,
      x + colW - 22 - headingX,
    );
    ctx.restore();

    drawSlideBodyBlocks(ctx, {
      text: col.body,
      listStyle,
      x: x + 24,
      y: topY + 102,
      maxWidth: colW - 48,
      maxHeight: colH - 126,
      baseFontSize: Math.round(24 * scale),
      bulletColor: st.bullet,
      accentTextColor: getContrastTextColor(st.bullet),
      palette,
      showDividers: listStyle !== 'paragraphs',
      emptyLabel: 'Add coaching points here.',
    });
  });

  if (hasFooter) {
    const fy = EXPORT_SLIDE_HEIGHT - pad - footerH;
    fillRoundedRect(ctx, pad, fy, innerW, footerH, 14, palette.cardBg);
    strokeRoundedRect(ctx, pad, fy, innerW, footerH, 14, palette.cardBorder, 1.5);
    fillRoundedRect(ctx, pad, fy, 10, footerH, 4, brand.primaryColor);
    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 ${Math.round(22 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, slide.footerNote?.trim() || '', pad + 28, fy + footerH / 2, innerW - 56);
    ctx.restore();
  }
}

function drawAgendaChecklistSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideAgendaChecklist,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'paragraphs';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Install Agenda & Objectives',
    slide.subtitle || 'Meeting Roadmap & Key Focus',
    slide.badge?.trim() || 'Agenda',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const pad = 36;
  const gap = 28;
  const topY = 124 + pad;
  const availH = EXPORT_SLIDE_HEIGHT - topY - pad;
  const innerW = EXPORT_SLIDE_WIDTH - pad * 2 - gap;
  const leftW = Math.round(innerW * 0.4);
  const rightX = pad + leftW + gap;
  const rightW = innerW - leftW;

  const hasCallout = Boolean(slide.calloutHeading?.trim() || slide.calloutBody?.trim());
  const calloutH = hasCallout ? 176 : 0;
  const leadH = hasCallout ? availH - calloutH - 22 : availH;

  fillRoundedRect(ctx, pad, topY, leftW, leadH, 18, palette.cardBg);
  strokeRoundedRect(ctx, pad, topY, leftW, leadH, 18, palette.cardBorder, 2);
  fillRoundedRect(ctx, pad, topY, 12, leadH, 4, brand.accentColor);

  ctx.save();
  ctx.fillStyle = brand.accentColor;
  ctx.font = `800 38px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawTruncatedText(ctx, (slide.leadHeading || 'Install Objectives').toUpperCase(), pad + 34, topY + 28, leftW - 64);
  ctx.restore();

  drawSlideBodyBlocks(ctx, {
    text: slide.leadBody,
    listStyle,
    x: pad + 34,
    y: topY + 86,
    maxWidth: leftW - 64,
    maxHeight: leadH - 114,
    baseFontSize: Math.round(27 * scale),
    bulletColor: brand.accentColor,
    accentTextColor: accentText,
    palette,
    emptyLabel: 'Summarize objectives for this install.',
  });

  if (hasCallout) {
    const cy = topY + leadH + 22;
    fillRoundedRect(ctx, pad, cy, leftW, calloutH, 18, brand.primaryColor);
    ctx.save();
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 17px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((slide.calloutHeading?.trim() || 'Non-Negotiable').toUpperCase(), pad + 30, cy + 26);
    ctx.fillStyle = primaryText;
    ctx.font = `600 ${Math.round(24 * scale)}px ${FONT_SANS}`;
    drawWrappedText(
      ctx,
      slide.calloutBody?.trim() || '',
      pad + 30,
      cy + 56,
      leftW - 60,
      Math.round(24 * scale * 1.35),
      3,
    );
    ctx.restore();
  }

  fillRoundedRect(ctx, rightX, topY, rightW, availH, 18, palette.cardBg);
  strokeRoundedRect(ctx, rightX, topY, rightW, availH, 18, palette.cardBorder, 2);
  ctx.save();
  traceRoundedRect(ctx, rightX, topY, rightW, availH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(rightX, topY, rightW, 82);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `800 38px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawTruncatedText(ctx, (slide.stepsHeading || 'Teaching Sequence').toUpperCase(), rightX + 30, topY + 42, rightW - 60);
  ctx.restore();

  const steps = slide.steps;
  if (steps.length === 0) {
    ctx.save();
    ctx.fillStyle = palette.placeholderText;
    ctx.font = `600 24px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Add steps in the Slide Inspector.', rightX + 30, topY + 114);
    ctx.restore();
    return;
  }

  const stepDensity =
    steps.length >= 10
      ? { padY: 7, gap: 7, badge: 34, badgeFont: 17, titleFont: 19, detailFont: 15, innerGap: 12 }
      : steps.length >= 7
        ? { padY: 10, gap: 9, badge: 40, badgeFont: 20, titleFont: 22, detailFont: 17, innerGap: 15 }
        : steps.length >= 5
          ? { padY: 14, gap: 12, badge: 48, badgeFont: 24, titleFont: 26, detailFont: 20, innerGap: 18 }
          : { padY: 18, gap: 14, badge: 58, badgeFont: 28, titleFont: 30, detailFont: 22, innerGap: 20 };

  const listTop = topY + (steps.length >= 7 ? 96 : 106);
  const listH = availH - (steps.length >= 7 ? 112 : 130);
  const stepGap = stepDensity.gap;
  const cardH = Math.min(168, (listH - stepGap * (steps.length - 1)) / steps.length);

  steps.forEach((step, idx) => {
    const sy = listTop + idx * (cardH + stepGap);
    fillRoundedRect(ctx, rightX + 28, sy, rightW - 56, cardH, 14, palette.cardSubBg);
    strokeRoundedRect(ctx, rightX + 28, sy, rightW - 56, cardH, 14, palette.dividerColor, 1.5);

    const badgeSz = Math.min(stepDensity.badge, Math.max(26, Math.floor(cardH - 10)));
    fillRoundedRect(ctx, rightX + 44, sy + Math.max(6, (cardH - badgeSz) / 2), badgeSz, badgeSz, 10, brand.accentColor);
    ctx.save();
    ctx.fillStyle = accentText;
    ctx.font = `800 ${stepDensity.badgeFont}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1).padStart(2, '0'), rightX + 44 + badgeSz / 2, sy + cardH / 2 + 1);

    const tx = rightX + 44 + badgeSz + stepDensity.innerGap;
    const tw = rightW - 56 - stepDensity.innerGap - badgeSz - 32;
    const titleSz = Math.round(stepDensity.titleFont * scale);
    const detSz = Math.round(stepDensity.detailFont * scale);
    const detLineH = Math.round(detSz * (steps.length >= 7 ? 1.2 : 1.3));
    const titleY = sy + Math.max(6, stepDensity.padY);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `800 ${titleSz}px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, (step.title || `Step ${idx + 1}`).toUpperCase(), tx, titleY, tw);

    if (step.detail) {
      const detY = titleY + titleSz + (steps.length >= 7 ? 2 : 5);
      const detAvailH = sy + cardH - 6 - detY;
      if (detAvailH >= detLineH * 0.9) {
        ctx.fillStyle = palette.textSecondary;
        ctx.font = `500 ${detSz}px ${FONT_SANS}`;
        drawWrappedText(ctx, step.detail, tx, detY, tw, detLineH, Math.max(1, Math.floor(detAvailH / detLineH)));
      }
    }
    ctx.restore();
  });
}

function drawDiagramNotesSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideDiagramNotes,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  play: PlayDocument | undefined,
  diagramImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const category = play ? getPlayCategory(play.metadata) : undefined;
  const headerTitle = slide.title.trim() || play?.metadata.name || 'Concept Diagram & Notes';
  const headerSubtitle =
    slide.subtitle.trim() ||
    (play
      ? [play.metadata.formationName, category, play.metadata.personnel].filter(Boolean).join('  •  ')
      : 'Assign a diagram in the Slide Inspector');

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    headerTitle,
    headerSubtitle,
    slide.badge?.trim() || category || 'Teaching Notes',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const layout = computeDiagramNotesLayout(slide.splitRatio);
  const { pad, gap, availH, diagW, notesW, diagCardPad, diagCardH, bottomGap, bottomBoxH } = layout;
  const topY = 124 + pad;
  const diagramPos = slide.diagramPosition ?? 'left';
  const diagX = diagramPos === 'right' ? pad + notesW + gap : pad;
  const notesX = diagramPos === 'right' ? pad : pad + diagW + gap;
  const hasHighlight = Boolean(slide.highlightBox?.trim());
  const diagY = hasHighlight ? topY : topY + Math.round((availH - diagCardH) / 2);

  fillRoundedRect(ctx, diagX, diagY, diagW, diagCardH, 18, palette.cardBg);
  strokeRoundedRect(ctx, diagX, diagY, diagW, diagCardH, 18, palette.cardBorder, 2);

  if (diagramImg) {
    drawContainedImage(
      ctx,
      diagramImg,
      diagX + diagCardPad,
      diagY + diagCardPad,
      diagW - diagCardPad * 2,
      diagCardH - diagCardPad * 2,
    );
  } else {
    ctx.save();
    ctx.fillStyle = palette.placeholderText;
    ctx.font = `600 26px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      play ? 'No diagram PNG rendered yet — save play in Editor' : 'Select a diagram in the Slide Inspector',
      diagX + diagW / 2,
      diagY + diagCardH / 2,
    );
    ctx.restore();
  }

  if (hasHighlight) {
    const hy = topY + diagCardH + bottomGap;
    fillRoundedRect(ctx, diagX, hy, diagW, bottomBoxH, 16, palette.cardBg);
    strokeRoundedRect(ctx, diagX, hy, diagW, bottomBoxH, 16, palette.cardBorder, 2);
    fillRoundedRect(ctx, diagX, hy, 10, bottomBoxH, 4, brand.accentColor);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 16px ${FONT_SANS}`;
    ctx.fillText((slide.highlightHeading?.trim() || 'Coaching Emphasis').toUpperCase(), diagX + 26, hy + 18);
    ctx.restore();

    drawSlideBodyBlocks(ctx, {
      text: slide.highlightBox ?? '',
      listStyle,
      x: diagX + 26,
      y: hy + 48,
      maxWidth: diagW - 50,
      maxHeight: bottomBoxH - 64,
      baseFontSize: Math.round(22 * scale),
      bulletColor: brand.accentColor,
      accentTextColor: accentText,
      palette,
    });
  }

  fillRoundedRect(ctx, notesX, topY, notesW, availH, 18, palette.cardBg);
  strokeRoundedRect(ctx, notesX, topY, notesW, availH, 18, palette.cardBorder, 2);

  ctx.save();
  traceRoundedRect(ctx, notesX, topY, notesW, availH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(notesX, topY, notesW, 74);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawTruncatedText(
    ctx,
    (slide.notesHeading.trim() || 'TEACHING POINTS').toUpperCase(),
    notesX + 26,
    topY + 38,
    notesW - 52,
  );
  ctx.restore();

  let bodyY = topY + 98;
  if (slide.introText?.trim()) {
    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    const iSz = Math.round(22 * scale);
    ctx.font = `500 ${iSz}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const used = drawWrappedText(ctx, slide.introText.trim(), notesX + 28, bodyY, notesW - 56, Math.round(iSz * 1.36), 3);
    bodyY += used + 12;
    ctx.strokeStyle = palette.dividerColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(notesX + 28, bodyY);
    ctx.lineTo(notesX + notesW - 28, bodyY);
    ctx.stroke();
    bodyY += 16;
    ctx.restore();
  }

  drawSlideBodyBlocks(ctx, {
    text: slide.bodyText,
    listStyle,
    x: notesX + 28,
    y: bodyY,
    maxWidth: notesW - 56,
    maxHeight: topY + availH - bodyY - 22,
    baseFontSize: Math.round(24 * scale),
    bulletColor: brand.accentColor,
    accentTextColor: accentText,
    palette,
    emptyLabel: 'Enter coaching points (one per line) in the Slide Inspector to walk players through this diagram.',
  });
}

function drawDiagramSpotlightSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideDiagramSpotlight,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  play: PlayDocument | undefined,
  diagramImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const accentText = getContrastTextColor(brand.accentColor);
  const category = play ? getPlayCategory(play.metadata) : undefined;
  const headerTitle = slide.title.trim() || play?.metadata.name || 'Diagram Spotlight';
  const headerSubtitle =
    slide.subtitle.trim() ||
    (play
      ? [play.metadata.formationName, category, play.metadata.personnel].filter(Boolean).join('  •  ')
      : 'Assign a diagram in the Slide Inspector');

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    headerTitle,
    headerSubtitle,
    slide.badge?.trim() || category || 'Spotlight',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const geo = computeDiagramSpotlightLayout(slide.diagramSize);
  const { pad, gap, availW, heroH, diagCardPad, diagW, summaryW, bottomH } = geo;
  const topY = 124 + pad;
  const diagPos = slide.diagramPosition ?? 'top';
  const heroY = diagPos === 'bottom' ? topY + bottomH + gap : topY;
  const bottomY = diagPos === 'bottom' ? topY : topY + heroH + gap;

  const drawInfoCard = (opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    heading: string;
    body: string;
    color: string;
    style: SlideListStyle;
    empty: string;
  }) => {
    fillRoundedRect(ctx, opts.x, opts.y, opts.w, opts.h, 16, palette.cardBg);
    strokeRoundedRect(ctx, opts.x, opts.y, opts.w, opts.h, 16, palette.cardBorder, 2);
    fillRoundedRect(ctx, opts.x, opts.y, 10, opts.h, 4, opts.color);

    ctx.save();
    ctx.fillStyle = opts.color;
    ctx.font = `800 28px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawTruncatedText(ctx, opts.heading.toUpperCase(), opts.x + 26, opts.y + 20, opts.w - 48);
    ctx.restore();

    drawSlideBodyBlocks(ctx, {
      text: opts.body,
      listStyle: opts.style,
      x: opts.x + 26,
      y: opts.y + 60,
      maxWidth: opts.w - 50,
      maxHeight: opts.h - 78,
      baseFontSize: Math.round(22 * scale),
      bulletColor: opts.color,
      accentTextColor: accentText,
      palette,
      emptyLabel: opts.empty,
    });
  };

  // Hero Row: aspect-locked diagram on left + Concept Overview card on right
  fillRoundedRect(ctx, pad, heroY, diagW, heroH, 18, palette.cardBg);
  strokeRoundedRect(ctx, pad, heroY, diagW, heroH, 18, palette.cardBorder, 2);
  if (diagramImg) {
    drawContainedImage(
      ctx,
      diagramImg,
      pad + diagCardPad,
      heroY + diagCardPad,
      diagW - diagCardPad * 2,
      heroH - diagCardPad * 2,
    );
  } else {
    ctx.save();
    ctx.fillStyle = palette.placeholderText;
    ctx.font = `600 24px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      play ? 'No diagram PNG rendered yet — save play in Editor' : 'Select a diagram in the Slide Inspector',
      pad + diagW / 2,
      heroY + heroH / 2,
    );
    ctx.restore();
  }

  drawInfoCard({
    x: pad + diagW + gap,
    y: heroY,
    w: summaryW,
    h: heroH,
    heading: slide.summaryHeading.trim() || 'Concept Overview',
    body: slide.summaryText,
    color: brand.primaryColor,
    style: 'paragraphs',
    empty: 'Explain the big picture and defensive problem this solves.',
  });

  // Bottom Row: Landmarks & Rules + optional Alerts & Checks
  const showAlert = Boolean(slide.alertText?.trim() || slide.alertHeading?.trim());
  const bottomCards = [
    {
      heading: slide.keysHeading.trim() || 'Landmarks & Rules',
      body: slide.keysText,
      color: brand.accentColor,
      style: listStyle,
      empty: 'Add key landmarks, depths, or assignment bullets.',
    },
  ];
  if (showAlert) {
    bottomCards.push({
      heading: slide.alertHeading?.trim() || 'Alerts & Checks',
      body: slide.alertText ?? '',
      color: palette.isDark ? '#38BDF8' : '#0F766E',
      style: listStyle,
      empty: 'Add blitz checks, motion answers, or coach tips.',
    });
  }
  const cardW = (availW - gap * (bottomCards.length - 1)) / bottomCards.length;
  bottomCards.forEach((card, idx) => {
    drawInfoCard({
      x: pad + idx * (cardW + gap),
      y: bottomY,
      w: cardW,
      h: bottomH,
      ...card,
    });
  });
}

function drawDualDiagramNotesSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideDualDiagramNotes,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  playsById: Record<string, PlayDocument>,
  topImg: HTMLImageElement | null,
  bottomImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Dual Diagram Breakdown',
    slide.subtitle || 'Look vs. Adjustment',
    slide.badge?.trim() || '2 Diag + Notes',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const geo = computeDualDiagramLayout(slide.splitRatio);
  const { pad, gap, slotGap, availH, slotH, titleH, captionH, imgPad, diagW, notesW } = geo;
  const topY = 124 + pad;
  const diagramsSide = slide.diagramsSide ?? 'left';
  const diagX = diagramsSide === 'right' ? pad + notesW + gap : pad;
  const notesX = diagramsSide === 'right' ? pad : pad + diagW + gap;
  const stackH = slotH * 2 + slotGap;
  const stackTopY = topY + Math.round((availH - stackH) / 2);

  const drawSlot = (
    y: number,
    playId: string,
    titleOverride: string | undefined,
    caption: string,
    fallbackLabel: string,
    img: HTMLImageElement | null,
  ) => {
    const play = playId ? playsById[playId] : undefined;
    const displayedTitle = titleOverride?.trim() || play?.metadata.name || fallbackLabel;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel].filter(Boolean).join('  •  ')
      : '';

    fillRoundedRect(ctx, diagX, y, diagW, slotH, 16, palette.cardBg);
    strokeRoundedRect(ctx, diagX, y, diagW, slotH, 16, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, diagX, y, diagW, slotH, 16);
    ctx.clip();
    ctx.fillStyle = palette.cardSubBg;
    ctx.fillRect(diagX, y, diagW, titleH);
    ctx.fillRect(diagX, y + slotH - captionH, diagW, captionH);
    ctx.restore();

    ctx.strokeStyle = palette.dividerColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(diagX, y + titleH);
    ctx.lineTo(diagX + diagW, y + titleH);
    ctx.moveTo(diagX, y + slotH - captionH);
    ctx.lineTo(diagX + diagW, y + slotH - captionH);
    ctx.stroke();

    ctx.save();
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `800 ${titleH <= 36 ? 22 : 25}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, displayedTitle, diagX + 14, y + titleH / 2 + 1, diagW - 28);
    ctx.restore();

    if (img) {
      drawContainedImage(
        ctx,
        img,
        diagX + imgPad,
        y + titleH + imgPad,
        diagW - imgPad * 2,
        slotH - titleH - captionH - imgPad * 2,
      );
    } else {
      ctx.save();
      ctx.fillStyle = palette.placeholderText;
      ctx.font = `600 18px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        play ? 'No PNG Preview' : `Select ${fallbackLabel} in Inspector`,
        diagX + diagW / 2,
        y + titleH + (slotH - titleH - captionH) / 2,
      );
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 ${captionH <= 28 ? 15 : 17}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      caption.trim() || defaultCaption || '—',
      diagX + 14,
      y + slotH - captionH / 2,
      diagW - 28,
    );
    ctx.restore();
  };

  drawSlot(stackTopY, slide.topPlayId, slide.topTitleOverride, slide.topCaption, 'Top Diagram', topImg);
  drawSlot(stackTopY + slotH + slotGap, slide.bottomPlayId, slide.bottomTitleOverride, slide.bottomCaption, 'Bottom Diagram', bottomImg);

  const hasHighlight = Boolean(slide.highlightBox?.trim());
  const highlightH = hasHighlight ? 140 : 0;
  const notesH = hasHighlight ? availH - highlightH - 20 : availH;

  fillRoundedRect(ctx, notesX, topY, notesW, notesH, 18, palette.cardBg);
  strokeRoundedRect(ctx, notesX, topY, notesW, notesH, 18, palette.cardBorder, 2);

  ctx.save();
  traceRoundedRect(ctx, notesX, topY, notesW, notesH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(notesX, topY, notesW, 74);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawTruncatedText(
    ctx,
    (slide.notesHeading.trim() || 'CONCEPT BREAKDOWN').toUpperCase(),
    notesX + 26,
    topY + 38,
    notesW - 52,
  );
  ctx.restore();

  let bodyY = topY + 98;
  if (slide.introText?.trim()) {
    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    const iSz = Math.round(22 * scale);
    ctx.font = `500 ${iSz}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const used = drawWrappedText(ctx, slide.introText.trim(), notesX + 28, bodyY, notesW - 56, Math.round(iSz * 1.36), 3);
    bodyY += used + 12;
    ctx.strokeStyle = palette.dividerColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(notesX + 28, bodyY);
    ctx.lineTo(notesX + notesW - 28, bodyY);
    ctx.stroke();
    bodyY += 16;
    ctx.restore();
  }

  drawSlideBodyBlocks(ctx, {
    text: slide.bodyText,
    listStyle,
    x: notesX + 28,
    y: bodyY,
    maxWidth: notesW - 56,
    maxHeight: topY + notesH - bodyY - 22,
    baseFontSize: Math.round(24 * scale),
    bulletColor: brand.accentColor,
    accentTextColor: accentText,
    palette,
    emptyLabel: 'Explain how the two looks relate and what stays constant.',
  });

  if (hasHighlight) {
    const hy = topY + notesH + 20;
    fillRoundedRect(ctx, notesX, hy, notesW, highlightH, 16, palette.cardBg);
    strokeRoundedRect(ctx, notesX, hy, notesW, highlightH, 16, palette.cardBorder, 2);
    fillRoundedRect(ctx, notesX, hy, 10, highlightH, 4, brand.accentColor);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillText((slide.highlightHeading?.trim() || 'Coaching Emphasis').toUpperCase(), notesX + 26, hy + 20);
    ctx.fillStyle = palette.textPrimary;
    const hSz = Math.round(22 * scale);
    ctx.font = `600 ${hSz}px ${FONT_SANS}`;
    drawWrappedText(ctx, slide.highlightBox?.trim() || '', notesX + 26, hy + 46, notesW - 52, Math.round(hSz * 1.35), 3);
    ctx.restore();
  }
}

function drawTripleDiagramNotesSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideTripleDiagramNotes,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  playsById: Record<string, PlayDocument>,
  slotImages: [HTMLImageElement | null, HTMLImageElement | null, HTMLImageElement | null],
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const layoutMode = slide.layout ?? 'top-row';
  const geo = computeTripleDiagramLayout(layoutMode);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || '3-Diagram Concept Progression',
    slide.subtitle || 'Base, Variation & Adjustment',
    slide.badge?.trim() || '3 Diag + Notes',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const topY = 124 + geo.pad;
  const hasHighlight = Boolean(slide.highlightBox?.trim());

  const drawSlotCard = (
    idx: 0 | 1 | 2,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    const slot = slide.slots[idx];
    const play = slot.playId ? playsById[slot.playId] : undefined;
    const img = slotImages[idx];
    const displayedTitle = slot.titleOverride?.trim() || play?.metadata.name || `Diagram ${idx + 1}`;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel].filter(Boolean).join(' • ')
      : '';
    const compact = geo.mode === 'stack';

    fillRoundedRect(ctx, x, y, w, h, compact ? 14 : 16, palette.cardBg);
    strokeRoundedRect(ctx, x, y, w, h, compact ? 14 : 16, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, compact ? 14 : 16);
    ctx.clip();
    ctx.fillStyle = palette.cardSubBg;
    ctx.fillRect(x, y, w, geo.titleH);
    ctx.fillRect(x, y + h - geo.captionH, w, geo.captionH);
    ctx.restore();

    ctx.strokeStyle = palette.dividerColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + geo.titleH);
    ctx.lineTo(x + w, y + geo.titleH);
    ctx.moveTo(x, y + h - geo.captionH);
    ctx.lineTo(x + w, y + h - geo.captionH);
    ctx.stroke();

    const badgeW = compact ? 30 : 36;
    const badgeH = compact ? 22 : 26;
    const bx = x + (compact ? 10 : 14);
    fillRoundedRect(ctx, bx, y + (geo.titleH - badgeH) / 2, badgeW, badgeH, 6, brand.accentColor);
    ctx.save();
    ctx.fillStyle = accentText;
    ctx.font = `800 ${compact ? 15 : 18}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(idx + 1).padStart(2, '0'), bx + badgeW / 2, y + geo.titleH / 2 + 1);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = `800 ${compact ? 20 : 24}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    drawTruncatedText(ctx, displayedTitle, bx + badgeW + (compact ? 8 : 10), y + geo.titleH / 2 + 1, w - badgeW - 34);
    ctx.restore();

    if (img) {
      drawContainedImage(
        ctx,
        img,
        x + geo.imgPad,
        y + geo.titleH + geo.imgPad,
        w - geo.imgPad * 2,
        h - geo.titleH - geo.captionH - geo.imgPad * 2,
      );
    } else {
      ctx.save();
      ctx.fillStyle = palette.placeholderText;
      ctx.font = `600 ${compact ? 15 : 18}px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        play ? 'No PNG Preview' : `Select Diagram ${idx + 1}`,
        x + w / 2,
        y + geo.titleH + (h - geo.titleH - geo.captionH) / 2,
      );
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 ${compact ? 13 : 16}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      slot.caption.trim() || defaultCaption || '—',
      x + (compact ? 10 : 14),
      y + h - geo.captionH / 2,
      w - (compact ? 20 : 28),
    );
    ctx.restore();
  };

  const drawNotesCard = (x: number, y: number, w: number, h: number) => {
    fillRoundedRect(ctx, x, y, w, h, 18, palette.cardBg);
    strokeRoundedRect(ctx, x, y, w, h, 18, palette.cardBorder, 2);
    ctx.save();
    traceRoundedRect(ctx, x, y, w, h, 18);
    ctx.clip();
    ctx.fillStyle = brand.primaryColor;
    ctx.fillRect(x, y, w, 68);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = primaryText;
    ctx.font = `800 30px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      (slide.notesHeading.trim() || 'CONCEPT PROGRESSION & KEYS').toUpperCase(),
      x + 24,
      y + 35,
      w - 48,
    );
    ctx.restore();

    let bodyY = y + 88;
    if (slide.introText?.trim()) {
      ctx.save();
      ctx.fillStyle = palette.textSecondary;
      const iSz = Math.round(22 * scale);
      ctx.font = `500 ${iSz}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const used = drawWrappedText(ctx, slide.introText.trim(), x + 26, bodyY, w - 52, Math.round(iSz * 1.35), 2);
      bodyY += used + 10;
      ctx.strokeStyle = palette.dividerColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 26, bodyY);
      ctx.lineTo(x + w - 26, bodyY);
      ctx.stroke();
      bodyY += 14;
      ctx.restore();
    }

    drawSlideBodyBlocks(ctx, {
      text: slide.bodyText,
      listStyle,
      x: x + 26,
      y: bodyY,
      maxWidth: w - 52,
      maxHeight: y + h - bodyY - 20,
      baseFontSize: Math.round((geo.mode === 'stack' ? 24 : 23) * scale),
      bulletColor: brand.accentColor,
      accentTextColor: accentText,
      palette,
      emptyLabel: 'Enter coaching notes (one per line) linking the 3 diagrams...',
    });
  };

  const drawHighlightCard = (x: number, y: number, w: number, h: number) => {
    fillRoundedRect(ctx, x, y, w, h, 16, palette.cardBg);
    strokeRoundedRect(ctx, x, y, w, h, 16, palette.cardBorder, 2);
    fillRoundedRect(ctx, x, y, 10, h, 4, brand.accentColor);
    ctx.save();
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 16px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText((slide.highlightHeading?.trim() || 'Coach Tip & Emphasis').toUpperCase(), x + 24, y + 18);
    ctx.restore();
    drawSlideBodyBlocks(ctx, {
      text: slide.highlightBox ?? '',
      listStyle,
      x: x + 24,
      y: y + 48,
      maxWidth: w - 48,
      maxHeight: h - 66,
      baseFontSize: Math.round(22 * scale),
      bulletColor: brand.accentColor,
      accentTextColor: accentText,
      palette,
    });
  };

  if (geo.mode === 'row') {
    const diagY = layoutMode === 'bottom-row' ? topY + geo.notesRowH + geo.gap : topY;
    const notesY = layoutMode === 'bottom-row' ? topY : topY + geo.diagRowH + geo.gap;
    ([0, 1, 2] as const).forEach((idx) => {
      drawSlotCard(idx, geo.pad + idx * (geo.cardW + geo.gap), diagY, geo.cardW, geo.diagRowH);
    });
    if (hasHighlight) {
      const notesW = Math.round(((geo.availW - geo.gap) * 1.45) / 2.45);
      const tipW = geo.availW - geo.gap - notesW;
      drawNotesCard(geo.pad, notesY, notesW, geo.notesRowH);
      drawHighlightCard(geo.pad + notesW + geo.gap, notesY, tipW, geo.notesRowH);
    } else {
      drawNotesCard(geo.pad, notesY, geo.availW, geo.notesRowH);
    }
    return;
  }

  const diagX = layoutMode === 'right-stack' ? geo.pad + geo.notesColW + geo.colGap : geo.pad;
  const notesX = layoutMode === 'right-stack' ? geo.pad : geo.pad + geo.diagColW + geo.colGap;
  ([0, 1, 2] as const).forEach((idx) => {
    drawSlotCard(idx, diagX, topY + idx * (geo.slotH + geo.slotGap), geo.diagColW, geo.slotH);
  });
  if (hasHighlight) {
    const tipH = 210;
    const notesH = geo.availH - tipH - 18;
    drawNotesCard(notesX, topY, geo.notesColW, notesH);
    drawHighlightCard(notesX, topY + notesH + 18, geo.notesColW, tipH);
  } else {
    drawNotesCard(notesX, topY, geo.notesColW, geo.availH);
  }
}

function drawPlayCardSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlidePlayCard,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  play: PlayDocument | undefined,
  diagramImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const showBadge = slide.style?.showBadge !== false;
  const displayTitle = getPlayCardTitle(slide, play);
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  if (!play) {
    drawSlideHeaderBar(
      ctx,
      brand,
      logoImg,
      displayTitle,
      'Play reference not found in /plays/',
      'Missing Play',
      slideNumber,
      totalSlides,
      showBadge,
    );
    fillRoundedRect(ctx, 260, 400, 1400, 260, 20, palette.cardBg);
    ctx.save();
    ctx.setLineDash([12, 8]);
    strokeRoundedRect(ctx, 260, 400, 1400, 260, 20, palette.cardBorder, 3);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 28px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `Play ID "${slide.playId}" is no longer in the Master Library.`,
      EXPORT_SLIDE_WIDTH / 2,
      530,
    );
    ctx.restore();
    return;
  }

  const category = getPlayCategory(play.metadata);
  const isRun = category === 'Run';
  const hasOption = isRunOptionPlay(play.metadata.runOption);
  const runDetails = play.metadata.runDetails;
  const formationDetails = play.metadata.formationDetails;
  const motionDetails = play.metadata.motionDetails;
  const protectionDetails = play.metadata.protectionDetails;

  const metaLine = (
    category === 'Run'
      ? [
          play.metadata.formationName,
          play.metadata.personnel,
          play.metadata.runScheme || 'Run',
          hasOption ? play.metadata.runOption : null,
          play.metadata.direction,
        ]
      : category === 'Formation'
        ? [
            'Formation',
            play.metadata.formationTags?.join(', ') || play.metadata.formationName || 'Formation',
            play.metadata.routeStructure,
            play.metadata.personnel,
            play.metadata.direction,
          ]
        : category === 'Motion'
          ? [
              'Motion',
              play.metadata.motionType || 'Motion',
              play.metadata.formationName,
              play.metadata.personnel,
              play.metadata.direction,
            ]
          : category === 'Pass Protection'
            ? [
                'Pass Protection',
                play.metadata.protection,
                play.metadata.protectionCall || null,
                play.metadata.personnel,
                play.metadata.direction,
              ]
            : [
                play.metadata.formationName,
                play.metadata.personnel,
                play.metadata.routeStructure,
                play.metadata.tempoBucket,
                play.metadata.direction,
              ]
  )
    .filter(Boolean)
    .join('  •  ');

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    displayTitle,
    slide.subtitleOverride?.trim() || metaLine,
    slide.badgeOverride?.trim() || `${category} · ${play.metadata.personnel}`,
    slideNumber,
    totalSlides,
    showBadge,
  );

  const pcGeo = computePlayCardLayout();
  const { pad, gap, availH, leftW, rightW, diagPad, diagH, notesGap, notesH } = pcGeo;
  const topY = 124 + pad;
  const rightX = pad + leftW + gap;

  const coachingText =
    slide.coachingPointsOverride !== undefined &&
    slide.coachingPointsOverride.trim() !== ''
      ? slide.coachingPointsOverride
      : play.metadata.coachingPoints;
  const hasNotes = coachingText.trim().length > 0;
  const diagY = hasNotes ? topY : topY + Math.round((availH - diagH) / 2);

  fillRoundedRect(ctx, pad, diagY, leftW, diagH, 18, palette.cardBg);
  strokeRoundedRect(ctx, pad, diagY, leftW, diagH, 18, palette.cardBorder, 2);

  if (diagramImg) {
    drawContainedImage(ctx, diagramImg, pad + diagPad, diagY + diagPad, leftW - diagPad * 2, diagH - diagPad * 2);
  } else {
    ctx.save();
    ctx.fillStyle = palette.placeholderText;
    ctx.font = `600 28px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'No diagram PNG rendered yet — save play in Editor',
      pad + leftW / 2,
      diagY + diagH / 2,
    );
    ctx.restore();
  }

  if (hasNotes) {
    const ny = topY + diagH + notesGap;
    fillRoundedRect(ctx, pad, ny, leftW, notesH, 16, palette.cardBg);
    strokeRoundedRect(ctx, pad, ny, leftW, notesH, 16, palette.cardBorder, 2);
    fillRoundedRect(ctx, pad, ny, 10, notesH, 4, brand.accentColor);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 16px ${FONT_SANS}`;
    ctx.fillText((slide.coachingPointsHeading?.trim() || 'Coaching Points').toUpperCase(), pad + 26, ny + 18);
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `500 22px ${FONT_SANS}`;
    drawWrappedText(ctx, coachingText, pad + 26, ny + 48, leftW - 50, 30, 6);
    ctx.restore();
  }

  const infoCardH = 384;
  fillRoundedRect(ctx, rightX, topY, rightW, infoCardH, 18, palette.cardBg);
  strokeRoundedRect(ctx, rightX, topY, rightW, infoCardH, 18, palette.cardBorder, 2);

  ctx.save();
  traceRoundedRect(ctx, rightX, topY, rightW, infoCardH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(rightX, topY, rightW, 56);
  ctx.restore();

  const isTaggedLayout = category !== 'Pass';
  const defaultCardTitle =
    category === 'Run'
      ? 'RUN SCHEME & OPTION KEYS'
      : category === 'Formation'
        ? 'FORMATION ALIGNMENT & RULES'
        : category === 'Motion'
          ? 'MOTION MECHANICS & INDICATORS'
          : category === 'Pass Protection'
            ? 'PROTECTION RULES & ADJUSTMENTS'
            : 'PROTECTION & A.C.T.S. EYE-FIX';
  const cardTitle = (slide.panelTitleOverride?.trim() || defaultCardTitle).toUpperCase();
  const defaultCardBadge =
    category === 'Run'
      ? [getShortRunScheme(play.metadata.runScheme), play.metadata.protectionCall.trim() || null]
          .filter(Boolean)
          .join(' · ')
      : category === 'Formation'
        ? [
            play.metadata.formationTags?.[0] || play.metadata.formationName || 'Formation',
            play.metadata.routeStructure,
          ]
            .filter(Boolean)
            .join(' · ')
        : category === 'Motion'
          ? getShortMotionType(play.metadata.motionType)
          : play.metadata.protectionCall.trim() || play.metadata.protection;
  const cardBadge = slide.panelBadgeOverride?.trim() || defaultCardBadge;

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `700 24px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawTruncatedText(ctx, cardTitle, rightX + 20, topY + 29, rightW - 220);

  ctx.font = `700 16px ${FONT_SANS}`;
  const cbw = Math.min(260, ctx.measureText(cardBadge).width + 24);
  const cbx = rightX + rightW - 18 - cbw;
  fillRoundedRect(ctx, cbx, topY + 12, cbw, 32, 8, brand.accentColor);
  ctx.fillStyle = accentText;
  ctx.textAlign = 'center';
  drawTruncatedText(ctx, cardBadge, cbx + cbw / 2, topY + 28, cbw - 14);
  ctx.restore();

  const subLeft =
    category === 'Run'
      ? `Scheme: ${play.metadata.runScheme ?? 'Run'}`
      : category === 'Formation'
        ? `Tags: ${play.metadata.formationTags?.join(', ') || '—'}`
        : category === 'Motion'
          ? `Motion: ${play.metadata.motionType ?? 'Motion'}`
          : category === 'Pass Protection'
            ? `Scheme: ${play.metadata.protection}`
            : `Protection: ${play.metadata.protection}`;
  const subRight =
    category === 'Run'
      ? `Option: ${play.metadata.runOption ?? 'None (Base Run)'}`
      : category === 'Formation'
        ? `Structure: ${play.metadata.routeStructure}`
        : category === 'Motion'
          ? `Call: ${play.metadata.protectionCall.trim() || '—'}`
          : category === 'Pass Protection'
            ? `Call: ${play.metadata.protectionCall.trim() || '—'}`
            : `Read: ${play.metadata.readFilter}`;

  ctx.save();
  ctx.fillStyle = palette.textSecondary;
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  drawTruncatedText(ctx, subLeft, rightX + 20, topY + 80, rightW / 2 - 28);
  ctx.textAlign = 'right';
  drawTruncatedText(ctx, subRight, rightX + rightW - 20, topY + 80, rightW / 2 - 28);
  ctx.strokeStyle = palette.dividerColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rightX + 20, topY + 102);
  ctx.lineTo(rightX + rightW - 20, topY + 102);
  ctx.stroke();
  ctx.restore();

  const rows =
    category === 'Run'
      ? [
          { tag: 'AIM', label: 'Aiming Point', value: runDetails?.aimingPoint ?? '', teal: false },
          { tag: 'OL', label: 'Blocking Rule', value: runDetails?.blockingRule ?? '', teal: false },
          { tag: 'RB', label: 'RB Track', value: runDetails?.rbTrack ?? '', teal: false },
          { tag: 'KEY', label: 'Option / Read', value: runDetails?.readKey ?? '', teal: hasOption },
        ]
      : category === 'Formation'
        ? [
            { tag: 'STR', label: 'Strength Call', value: formationDetails?.strengthCall ?? '', teal: false },
            { tag: 'ALN', label: 'Alignment', value: formationDetails?.alignmentRules ?? '', teal: false },
            { tag: 'HSH', label: 'Hash Adjust', value: formationDetails?.hashAdjustments ?? '', teal: false },
            { tag: 'KEY', label: 'Stress / Key', value: formationDetails?.stressPoints ?? '', teal: false },
          ]
        : category === 'Motion'
          ? [
              { tag: 'WHO', label: 'Motion Player', value: motionDetails?.motionPlayer ?? '', teal: false },
              { tag: 'TIM', label: 'Timing Cue', value: motionDetails?.timingCue ?? '', teal: false },
              { tag: 'IND', label: 'Man / Zone', value: motionDetails?.manZoneTell ?? '', teal: false },
              { tag: 'GOAL', label: 'Leverage Goal', value: motionDetails?.leverageGoal ?? '', teal: false },
            ]
          : category === 'Pass Protection'
            ? [
                { tag: 'SLD', label: 'Slide Rule', value: protectionDetails?.slideDirection ?? '', teal: false },
                { tag: 'MAN', label: 'Man Side / RB', value: protectionDetails?.manSideRules ?? '', teal: false },
                { tag: 'HOT', label: 'Hot / Sight', value: protectionDetails?.hotSightRules ?? '', teal: false },
                { tag: 'ADJ', label: 'Blitz Adjust', value: protectionDetails?.blitzAdjustments ?? '', teal: false },
              ]
            : [
                { tag: 'A', label: 'Advantage', value: play.metadata.acts.advantage, teal: false },
                { tag: 'C', label: 'Concept', value: play.metadata.acts.concept, teal: false },
                { tag: 'T', label: '3rd Fix', value: play.metadata.acts.thirdFix, teal: false },
                { tag: 'S', label: 'Scramble', value: play.metadata.acts.scramble, teal: false },
              ];

  rows.forEach((row, i) => {
    const ry = topY + 116 + i * 64;
    fillRoundedRect(ctx, rightX + 18, ry, rightW - 36, 54, 10, palette.cardSubBg);
    strokeRoundedRect(ctx, rightX + 18, ry, rightW - 36, 54, 10, palette.dividerColor, 1);

    const tagW = isTaggedLayout ? 58 : 36;
    fillRoundedRect(
      ctx,
      rightX + 28,
      ry + 10,
      tagW,
      34,
      8,
      isRun && row.teal ? '#0F766E' : brand.accentColor,
    );
    ctx.save();
    ctx.fillStyle = isRun && row.teal ? '#FFFFFF' : accentText;
    ctx.font = `800 ${isTaggedLayout ? 18 : 22}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.tag, rightX + 28 + tagW / 2, ry + 28);

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `700 15px ${FONT_SANS}`;
    const labelX = rightX + 40 + tagW;
    ctx.fillText(row.label.toUpperCase(), labelX, ry + 27);

    const valX = labelX + (isTaggedLayout ? 132 : 114);
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `600 19px ${FONT_SANS}`;
    drawTruncatedText(ctx, row.value.trim() || '—', valX, ry + 27, rightX + rightW - 32 - valX);
    ctx.restore();
  });

  const assignY = topY + infoCardH + 20;
  const assignH = availH - infoCardH - 20;
  fillRoundedRect(ctx, rightX, assignY, rightW, assignH, 18, palette.cardBg);
  strokeRoundedRect(ctx, rightX, assignY, rightW, assignH, 18, palette.cardBorder, 2);

  ctx.save();
  traceRoundedRect(ctx, rightX, assignY, rightW, assignH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(rightX, assignY, rightW, 54);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `700 24px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText((slide.assignmentsHeading?.trim() || 'Positional Assignments').toUpperCase(), rightX + 20, assignY + 28);
  ctx.restore();

  const rowStep = (assignH - 68) / ASSIGNMENT_ROWS.length;
  ASSIGNMENT_ROWS.forEach((row, idx) => {
    const ry = assignY + 60 + idx * rowStep;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `700 19px ${FONT_MONO}`;
    drawTruncatedText(
      ctx,
      resolveAssignmentRoleLabel(row.key, play.canvas.offense, row.label, { uppercase: true }),
      rightX + 24,
      ry + rowStep / 2,
      82,
    );

    ctx.fillStyle = palette.textPrimary;
    ctx.font = `600 20px ${FONT_SANS}`;
    drawTruncatedText(
      ctx,
      play.metadata.assignments[row.key].trim() || '—',
      rightX + 114,
      ry + rowStep / 2,
      rightW - 136,
    );

    if (idx < ASSIGNMENT_ROWS.length - 1) {
      ctx.strokeStyle = palette.dividerColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rightX + 20, ry + rowStep);
      ctx.lineTo(rightX + rightW - 20, ry + rowStep);
      ctx.stroke();
    }
    ctx.restore();
  });
}

function drawPlayComparisonSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlidePlayComparison,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  playsById: Record<string, PlayDocument>,
  leftImg: HTMLImageElement | null,
  rightImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const accentText = getContrastTextColor(brand.accentColor);
  const cmpGeo = computePlayComparisonLayout();
  const { pad, gap, availW, availH, cardW, headerH, footerH, imgPad, cardH, notesGap, notesH } = cmpGeo;

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Concept Comparison',
    slide.subtitle || 'Base vs. Adjustment',
    slide.badge?.trim() || 'Comparison',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const hasNotes = Boolean(slide.comparisonNotes.trim());
  const hasCoachTip = Boolean(slide.coachTip?.trim() || slide.coachTipHeading?.trim());
  const showBottomZone = hasNotes || hasCoachTip;
  const topY = 124 + pad;
  const cardsY = showBottomZone ? topY : topY + Math.round((availH - cardH) / 2);

  const drawSlot = (
    x: number,
    playId: string,
    caption: string,
    slotLabel: string,
    img: HTMLImageElement | null,
    titleOverride?: string,
    badgeOverride?: string,
  ) => {
    const play = playId ? playsById[playId] : undefined;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const slotTitle = titleOverride?.trim() || play?.metadata.name || slotLabel;
    const slotBadge = badgeOverride?.trim() || cat;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel].filter(Boolean).join('  •  ')
      : '';

    fillRoundedRect(ctx, x, cardsY, cardW, cardH, 18, palette.cardBg);
    strokeRoundedRect(ctx, x, cardsY, cardW, cardH, 18, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, x, cardsY, cardW, cardH, 18);
    ctx.clip();
    ctx.fillStyle = palette.cardSubBg;
    ctx.fillRect(x, cardsY, cardW, headerH);
    ctx.fillRect(x, cardsY + cardH - footerH, cardW, footerH);
    ctx.restore();

    ctx.strokeStyle = palette.dividerColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, cardsY + headerH);
    ctx.lineTo(x + cardW, cardsY + headerH);
    ctx.moveTo(x, cardsY + cardH - footerH);
    ctx.lineTo(x + cardW, cardsY + cardH - footerH);
    ctx.stroke();

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `800 30px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, slotTitle, x + 20, cardsY + headerH / 2 + 1, cardW - 190);
    ctx.restore();

    if (slotBadge) {
      ctx.save();
      ctx.font = `800 15px ${FONT_SANS}`;
      const bw = Math.min(165, ctx.measureText(slotBadge.toUpperCase()).width + 28);
      fillRoundedRect(ctx, x + cardW - 20 - bw, cardsY + (headerH - 32) / 2, bw, 32, 8, brand.accentColor);
      ctx.fillStyle = accentText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, slotBadge.toUpperCase(), x + cardW - 20 - bw / 2, cardsY + headerH / 2, bw - 12);
      ctx.restore();
    }

    if (img) {
      drawContainedImage(
        ctx,
        img,
        x + imgPad,
        cardsY + headerH + imgPad,
        cardW - imgPad * 2,
        cardH - headerH - footerH - imgPad * 2,
      );
    } else {
      ctx.save();
      ctx.fillStyle = palette.placeholderText;
      ctx.font = `600 22px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        play ? 'No PNG Preview' : `Select ${slotLabel} in Inspector`,
        x + cardW / 2,
        cardsY + headerH + (cardH - headerH - footerH) / 2,
      );
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 ${Math.round(19 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      caption.trim() || defaultCaption || '—',
      x + 20,
      cardsY + cardH - footerH / 2,
      cardW - 40,
    );
    ctx.restore();
  };

  drawSlot(pad, slide.leftPlayId, slide.leftCaption, 'Left Diagram', leftImg, slide.leftTitleOverride, slide.leftBadgeOverride);
  drawSlot(pad + cardW + gap, slide.rightPlayId, slide.rightCaption, 'Right Diagram', rightImg, slide.rightTitleOverride, slide.rightBadgeOverride);

  if (showBottomZone) {
    const ny = topY + cardH + notesGap;
    const drawBottomCard = (opts: {
      x: number;
      w: number;
      heading: string;
      body: string;
      accent: string;
      empty: string;
    }) => {
      fillRoundedRect(ctx, opts.x, ny, opts.w, notesH, 16, palette.cardBg);
      strokeRoundedRect(ctx, opts.x, ny, opts.w, notesH, 16, palette.cardBorder, 2);
      fillRoundedRect(ctx, opts.x, ny, 10, notesH, 4, opts.accent);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = opts.accent;
      ctx.font = `800 16px ${FONT_SANS}`;
      ctx.fillText(opts.heading.toUpperCase(), opts.x + 24, ny + 18);
      ctx.restore();

      drawSlideBodyBlocks(ctx, {
        text: opts.body,
        listStyle,
        x: opts.x + 24,
        y: ny + 48,
        maxWidth: opts.w - 48,
        maxHeight: notesH - 64,
        baseFontSize: Math.round(21 * scale),
        bulletColor: opts.accent,
        accentTextColor: getContrastTextColor(opts.accent),
        palette,
        emptyLabel: opts.empty,
      });
    };

    if (hasCoachTip) {
      const halfW = Math.floor((availW - gap) / 2);
      drawBottomCard({
        x: pad,
        w: halfW,
        heading: slide.notesHeading?.trim() || 'Key Differences & Coaching Notes',
        body: slide.comparisonNotes,
        accent: brand.accentColor,
        empty: 'Compare what changes between these two plays...',
      });
      drawBottomCard({
        x: pad + halfW + gap,
        w: availW - halfW - gap,
        heading: slide.coachTipHeading?.trim() || 'Coach Tip & Alerts',
        body: slide.coachTip ?? '',
        accent: brand.primaryColor,
        empty: 'Add coach tip, read key, or blitz alert...',
      });
    } else {
      drawBottomCard({
        x: pad,
        w: availW,
        heading: slide.notesHeading?.trim() || 'Key Differences & Coaching Notes',
        body: slide.comparisonNotes,
        accent: brand.accentColor,
        empty: 'Compare what changes between these two plays...',
      });
    }
  }
}

function drawPlayGridSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlidePlayGrid,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  playsById: Record<string, PlayDocument>,
  diagramImages: Record<string, HTMLImageElement | null>,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const accentText = getContrastTextColor(brand.accentColor);
  const primaryText = getContrastTextColor(brand.primaryColor);
  const gridGeo = computePlayGridLayout(slide.gridLayout);
  const hasNotes = Boolean(slide.notesText?.trim());

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Concept Overview',
    slide.subtitle?.trim() || `${slide.gridLayout === '3x2' ? '3×2' : '2×2'} Multi-Play Install Summary`,
    slide.badge?.trim() || (slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid'),
    slideNumber,
    totalSlides,
    showBadge,
  );

  const cols = slide.gridLayout === '3x2' ? 3 : 2;
  const capacity = getGridSlotCapacity(slide.gridLayout);
  const { pad, gap, cellW, cellH, headerH, imgPad } = gridGeo;
  const topY = 124 + pad;
  const gridOriginX =
    gridGeo.gridLayout === '2x2' && !hasNotes
      ? pad + Math.round((gridGeo.availW - gridGeo.gridW) / 2)
      : pad;
  const gridOriginY =
    gridGeo.gridLayout === '3x2' && !hasNotes
      ? topY + Math.round((gridGeo.availH - gridGeo.gridH) / 2)
      : topY;

  for (let i = 0; i < capacity; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gridOriginX + col * (cellW + gap);
    const y = gridOriginY + row * (cellH + gap);
    const playId = slide.playIds[i];
    const play = playId ? playsById[playId] : undefined;

    if (!play) {
      fillRoundedRect(ctx, x, y, cellW, cellH, 16, palette.emptySlotBg);
      ctx.save();
      ctx.setLineDash([10, 8]);
      strokeRoundedRect(ctx, x, y, cellW, cellH, 16, palette.cardBorder, 2);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = palette.placeholderText;
      ctx.font = `600 22px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Empty Slot #${i + 1}`, x + cellW / 2, y + cellH / 2);
      ctx.restore();
      continue;
    }

    fillRoundedRect(ctx, x, y, cellW, cellH, 16, palette.cardBg);
    strokeRoundedRect(ctx, x, y, cellW, cellH, 16, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, x, y, cellW, cellH, 16);
    ctx.clip();
    ctx.fillStyle = palette.cardSubBg;
    ctx.fillRect(x, y, cellW, headerH);
    ctx.restore();

    ctx.strokeStyle = palette.dividerColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + headerH);
    ctx.lineTo(x + cellW, y + headerH);
    ctx.stroke();

    const badgeStr = (slide.cardBadgeOverrides?.[play.id]?.trim() || play.metadata.personnel).toUpperCase();
    ctx.save();
    ctx.font = `800 13px ${FONT_SANS}`;
    const bw = Math.min(140, Math.max(76, ctx.measureText(badgeStr).width + 24));
    fillRoundedRect(ctx, x + cellW - 16 - bw, y + (headerH - 28) / 2, bw, 28, 8, brand.accentColor);
    ctx.fillStyle = accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, badgeStr, x + cellW - 16 - bw / 2, y + headerH / 2, bw - 12);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `800 ${headerH <= 54 ? 24 : 26}px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, play.metadata.name, x + 16, y + 6, cellW - bw - 42);

    const cat = getPlayCategory(play.metadata);
    const sub =
      cat === 'Run'
        ? `${play.metadata.formationName} · ${getShortRunScheme(play.metadata.runScheme)}${isRunOptionPlay(play.metadata.runOption) ? ` · ${play.metadata.runOption}` : ''}`
        : cat === 'Formation'
          ? `Formation · ${play.metadata.formationTags?.slice(0, 2).join(', ') || play.metadata.formationName} · ${play.metadata.routeStructure}`
          : cat === 'Motion'
            ? `Motion · ${getShortMotionType(play.metadata.motionType)}`
            : cat === 'Pass Protection'
              ? `Protection · ${play.metadata.protection}${play.metadata.protectionCall ? ` · ${play.metadata.protectionCall}` : ''}`
              : `${play.metadata.formationName} · ${play.metadata.tempoBucket} · ${play.metadata.protection}`;

    ctx.fillStyle = palette.textMuted;
    ctx.font = `600 13px ${FONT_SANS}`;
    drawTruncatedText(ctx, sub, x + 16, y + 32, cellW - bw - 42);
    ctx.restore();

    const img = diagramImages[play.id];
    if (img) {
      drawContainedImage(
        ctx,
        img,
        x + imgPad,
        y + headerH + imgPad,
        cellW - imgPad * 2,
        cellH - headerH - imgPad * 2,
      );
    } else {
      ctx.save();
      ctx.fillStyle = palette.placeholderText;
      ctx.font = `600 18px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No PNG Preview', x + cellW / 2, y + headerH + (cellH - headerH) / 2);
      ctx.restore();
    }
  }

  if (gridGeo.gridLayout === '2x2' && hasNotes) {
    const nx = pad + gridGeo.gridW + gridGeo.notesGap;
    const nw = gridGeo.notesW;
    const nh = gridGeo.availH;
    fillRoundedRect(ctx, nx, topY, nw, nh, 18, palette.cardBg);
    strokeRoundedRect(ctx, nx, topY, nw, nh, 18, palette.cardBorder, 2);

    ctx.save();
    traceRoundedRect(ctx, nx, topY, nw, nh, 18);
    ctx.clip();
    ctx.fillStyle = brand.primaryColor;
    ctx.fillRect(nx, topY, nw, 68);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = primaryText;
    ctx.font = `800 28px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      (slide.notesHeading?.trim() || 'Coaching Notes & Tips').toUpperCase(),
      nx + 22,
      topY + 35,
      nw - 44,
    );
    ctx.restore();

    drawSlideBodyBlocks(ctx, {
      text: slide.notesText ?? '',
      listStyle,
      x: nx + 22,
      y: topY + 90,
      maxWidth: nw - 44,
      maxHeight: nh - 110,
      baseFontSize: Math.round(22 * scale),
      bulletColor: brand.accentColor,
      accentTextColor: accentText,
      palette,
    });
  } else if (gridGeo.gridLayout === '3x2' && hasNotes) {
    const fy = topY + gridGeo.gridH + gridGeo.footerGap;
    const fh = gridGeo.footerH;
    fillRoundedRect(ctx, pad, fy, gridGeo.availW, fh, 14, palette.cardBg);
    strokeRoundedRect(ctx, pad, fy, gridGeo.availW, fh, 14, palette.cardBorder, 2);
    fillRoundedRect(ctx, pad, fy, 10, fh, 4, brand.accentColor);

    const label = (slide.notesHeading?.trim() || 'Coach Tip').toUpperCase();
    ctx.save();
    ctx.font = `800 20px ${FONT_DISPLAY}`;
    const lw = Math.min(240, ctx.measureText(label).width + 32);
    fillRoundedRect(ctx, pad + 24, fy + (fh - 38) / 2, lw, 38, 8, brand.accentColor);
    ctx.fillStyle = accentText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, label, pad + 24 + lw / 2, fy + fh / 2 + 1, lw - 16);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = `600 ${Math.round(21 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    drawTruncatedText(
      ctx,
      slide.notesText?.trim() || '',
      pad + 44 + lw,
      fy + fh / 2,
      gridGeo.availW - lw - 68,
    );
    ctx.restore();
  }
}

function drawTableSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideTable,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const colCount = Math.max(1, slide.headers.length);
  const rowCount = Math.max(1, slide.rows.length);
  const hasIntro = Boolean(slide.introText?.trim());
  const hasFooter = Boolean(slide.footerNote?.trim());
  const highlightFirst = slide.highlightFirstColumn !== false;
  const layout = computeTableSlideLayout({
    colCount,
    rowCount: slide.rows.length,
    hasIntro,
    hasFooter,
    scale,
  });

  ctx.fillStyle = palette.slideBg;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Rules Table',
    slide.subtitle || 'Assignments & Adjustments',
    slide.badge?.trim() || 'Rules Table',
    slideNumber,
    totalSlides,
    showBadge,
  );

  const tableX = layout.padX;
  const tableW = layout.contentW;
  const headerBarH = 120;

  if (hasIntro && slide.introText) {
    const iy = headerBarH + layout.padTop;
    fillRoundedRect(ctx, tableX, iy, tableW, layout.introH, 12, palette.cardBg);
    strokeRoundedRect(ctx, tableX, iy, tableW, layout.introH, 12, palette.cardBorder, 1.5);
    fillRoundedRect(ctx, tableX, iy, 8, layout.introH, 4, brand.accentColor);
    ctx.save();
    ctx.fillStyle = palette.textPrimary;
    ctx.font = `600 ${Math.round(22 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, slide.introText.trim(), tableX + 26, iy + layout.introH / 2, tableW - 52);
    ctx.restore();
  }

  const colW = tableW / colCount;
  const zebraBg = palette.isDark ? 'rgba(255,255,255,0.035)' : '#F8FAFC';
  const firstColBg = palette.isDark ? 'rgba(255,255,255,0.065)' : '#F1F5F9';
  const headerDivider =
    primaryText === '#0F172A' ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.18)';

  ctx.save();
  traceRoundedRect(ctx, tableX, layout.tableTop, tableW, layout.tableH, 16);
  ctx.clip();

  // Header row
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(tableX, layout.tableTop, tableW, layout.headerRowH);
  ctx.fillStyle = brand.accentColor;
  ctx.fillRect(tableX, layout.tableTop + layout.headerRowH - 4, tableW, 4);

  const headerLineH = Math.round(layout.headerFontSize * 1.15);
  slide.headers.forEach((header, c) => {
    const cx = tableX + c * colW;
    if (c > 0) {
      ctx.strokeStyle = headerDivider;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, layout.tableTop);
      ctx.lineTo(cx, layout.tableTop + layout.headerRowH - 4);
      ctx.stroke();
    }
    const label = (header.trim() || `Column ${c + 1}`).toUpperCase();
    ctx.fillStyle = primaryText;
    ctx.font = `800 ${layout.headerFontSize}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const maxHeaderLines = Math.max(1, Math.floor((layout.headerRowH - 12) / headerLineH));
    if (maxHeaderLines >= 2 && ctx.measureText(label).width > colW - layout.cellPadX * 2) {
      ctx.textBaseline = 'top';
      const topY = layout.tableTop + Math.max(6, (layout.headerRowH - 4 - headerLineH * 2) / 2);
      drawWrappedText(ctx, label, cx + layout.cellPadX, topY, colW - layout.cellPadX * 2, headerLineH, 2);
    } else {
      drawTruncatedText(
        ctx,
        label,
        cx + layout.cellPadX,
        layout.tableTop + (layout.headerRowH - 4) / 2 + 1,
        colW - layout.cellPadX * 2,
      );
    }
  });

  // Body rows
  const bodyTop = layout.tableTop + layout.headerRowH;
  const bodyTotalH = layout.tableH - layout.headerRowH;
  const rowH = bodyTotalH / rowCount;
  const bodyLineH = Math.round(layout.bodyFontSize * 1.25);

  slide.rows.forEach((row, r) => {
    const ry = bodyTop + r * rowH;
    ctx.fillStyle = r % 2 === 0 ? palette.cardBg : zebraBg;
    ctx.fillRect(tableX, ry, tableW, rowH);

    for (let c = 0; c < colCount; c += 1) {
      const cx = tableX + c * colW;
      const isFirstHighlighted = highlightFirst && c === 0;
      if (isFirstHighlighted) {
        ctx.fillStyle = firstColBg;
        ctx.fillRect(cx, ry, colW, rowH);
        ctx.fillStyle = brand.accentColor;
        ctx.fillRect(cx, ry, 5, rowH);
      } else if (c > 0) {
        ctx.strokeStyle = palette.dividerColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, ry);
        ctx.lineTo(cx, ry + rowH);
        ctx.stroke();
      }

      const cellText = row[c] ?? '';
      if (cellText.trim()) {
        ctx.fillStyle = palette.textPrimary;
        ctx.font = `${isFirstHighlighted ? 800 : 500} ${layout.bodyFontSize}px ${FONT_SANS}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const availW = colW - layout.cellPadX * 2 - (isFirstHighlighted ? 3 : 0);
        const maxLines = Math.max(1, Math.floor((rowH - layout.cellPadY * 2) / bodyLineH));
        const textLines = wrapTextLines(ctx, cellText, availW, maxLines);
        const blockH = textLines.length * bodyLineH;
        const startY = ry + Math.max(layout.cellPadY, (rowH - blockH) / 2);
        textLines.forEach((line, li) => {
          ctx.fillText(line, cx + layout.cellPadX + (isFirstHighlighted ? 3 : 0), startY + li * bodyLineH);
        });
      }
    }

    if (r < slide.rows.length - 1) {
      ctx.strokeStyle = palette.dividerColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tableX, ry + rowH);
      ctx.lineTo(tableX + tableW, ry + rowH);
      ctx.stroke();
    }
  });

  ctx.restore();
  strokeRoundedRect(ctx, tableX, layout.tableTop, tableW, layout.tableH, 16, palette.cardBorder, 2);

  if (hasFooter && slide.footerNote) {
    const fy = layout.tableTop + layout.tableH + layout.footerGap;
    fillRoundedRect(ctx, tableX, fy, tableW, layout.footerH, 10, palette.cardSubBg);
    strokeRoundedRect(ctx, tableX, fy, tableW, layout.footerH, 10, palette.cardBorder, 1.5);
    ctx.save();
    ctx.fillStyle = palette.textSecondary;
    ctx.font = `600 ${Math.round(19 * scale)}px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, slide.footerNote.trim(), tableX + 24, fy + layout.footerH / 2, tableW - 48);
    ctx.restore();
  }
}

/**
 * Renders any InstallSlide onto an offscreen 1920x1080 HTML5 Canvas (2x standard 960x540 slide resolution).
 */
export async function renderSlideToCanvas(
  opts: RenderSlideOptions,
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const canvas = document.createElement('canvas');
  canvas.width = EXPORT_SLIDE_WIDTH;
  canvas.height = EXPORT_SLIDE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for slide export.');
  }

  const logoImg = await loadImage(opts.brandLogoUrl);

  switch (opts.slide.type) {
    case 'cover':
      drawCoverSlide(ctx, opts.slide, opts.manifest, opts.brand, logoImg);
      break;
    case 'section-divider':
      drawSectionDividerSlide(ctx, opts.slide, opts.brand, logoImg, opts.slideNumber, opts.totalSlides);
      break;
    case 'concept-intro':
      drawConceptIntroSlide(ctx, opts.slide, opts.brand, logoImg, opts.slideNumber, opts.totalSlides);
      break;
    case 'two-column-notes':
      drawTwoColumnNotesSlide(ctx, opts.slide, opts.brand, logoImg, opts.slideNumber, opts.totalSlides);
      break;
    case 'three-column-cards':
      drawThreeColumnCardsSlide(ctx, opts.slide, opts.brand, logoImg, opts.slideNumber, opts.totalSlides);
      break;
    case 'agenda-checklist':
      drawAgendaChecklistSlide(ctx, opts.slide, opts.brand, logoImg, opts.slideNumber, opts.totalSlides);
      break;
    case 'diagram-notes': {
      const play = opts.playsById[opts.slide.playId];
      const diagramImg = play ? await loadImage(opts.thumbnails[play.id]) : null;
      drawDiagramNotesSlide(ctx, opts.slide, opts.brand, logoImg, play, diagramImg, opts.slideNumber, opts.totalSlides);
      break;
    }
    case 'diagram-spotlight': {
      const play = opts.playsById[opts.slide.playId];
      const diagramImg = play ? await loadImage(opts.thumbnails[play.id]) : null;
      drawDiagramSpotlightSlide(ctx, opts.slide, opts.brand, logoImg, play, diagramImg, opts.slideNumber, opts.totalSlides);
      break;
    }
    case 'dual-diagram-notes': {
      const topPlay = opts.playsById[opts.slide.topPlayId];
      const bottomPlay = opts.playsById[opts.slide.bottomPlayId];
      const [topImg, bottomImg] = await Promise.all([
        topPlay ? loadImage(opts.thumbnails[topPlay.id]) : Promise.resolve(null),
        bottomPlay ? loadImage(opts.thumbnails[bottomPlay.id]) : Promise.resolve(null),
      ]);
      drawDualDiagramNotesSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.playsById,
        topImg,
        bottomImg,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    }
    case 'triple-diagram-notes': {
      const [img0, img1, img2] = await Promise.all(
        opts.slide.slots.map((slot) => {
          const p = slot.playId ? opts.playsById[slot.playId] : undefined;
          return p ? loadImage(opts.thumbnails[p.id]) : Promise.resolve(null);
        }),
      );
      drawTripleDiagramNotesSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.playsById,
        [img0, img1, img2],
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    }
    case 'play-card': {
      const play = opts.playsById[opts.slide.playId];
      const diagramImg = play ? await loadImage(opts.thumbnails[play.id]) : null;
      drawPlayCardSlide(ctx, opts.slide, opts.brand, logoImg, play, diagramImg, opts.slideNumber, opts.totalSlides);
      break;
    }
    case 'play-comparison': {
      const leftPlay = opts.playsById[opts.slide.leftPlayId];
      const rightPlay = opts.playsById[opts.slide.rightPlayId];
      const [leftImg, rightImg] = await Promise.all([
        leftPlay ? loadImage(opts.thumbnails[leftPlay.id]) : Promise.resolve(null),
        rightPlay ? loadImage(opts.thumbnails[rightPlay.id]) : Promise.resolve(null),
      ]);
      drawPlayComparisonSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.playsById,
        leftImg,
        rightImg,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    }
    case 'play-grid': {
      const diagramImages: Record<string, HTMLImageElement | null> = {};
      await Promise.all(
        opts.slide.playIds.map(async (id) => {
          diagramImages[id] = await loadImage(opts.thumbnails[id]);
        }),
      );
      drawPlayGridSlide(ctx, opts.slide, opts.brand, logoImg, opts.playsById, diagramImages, opts.slideNumber, opts.totalSlides);
      break;
    }
    case 'table':
      drawTableSlide(ctx, opts.slide, opts.brand, logoImg, opts.slideNumber, opts.totalSlides);
      break;
  }

  return canvas;
}

export async function renderSlideToDataUrl(opts: RenderSlideOptions): Promise<string> {
  const canvas = await renderSlideToCanvas(opts);
  return canvas.toDataURL('image/png');
}

export async function renderSlideToPngBlob(opts: RenderSlideOptions): Promise<Blob> {
  const canvas = await renderSlideToCanvas(opts);
  const blob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } else {
      resolve(null);
    }
  });
  if (blob) return blob;

  const dataUrl = canvas.toDataURL('image/png');
  const [, base64] = dataUrl.split(',');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/png' });
}
