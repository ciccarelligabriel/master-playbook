import type {
  BrandProfile,
  InstallManifest,
  InstallSlide,
  InstallSlideCover,
  InstallSlidePlayCard,
  InstallSlidePlayGrid,
  InstallSlideSectionDivider,
  PlayAssignments,
  PlayDocument,
} from '../types/playbook';
import {
  getPlayCategory,
  getShortRunScheme,
  isRunOptionPlay,
} from './defaults';
import {
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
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

  // Right-side brand/slide counter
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
  if (badgeText) {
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
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  // Top and Left Accent Bars
  ctx.fillStyle = brand.accentColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, 16);
  ctx.fillRect(0, 0, 24, EXPORT_SLIDE_HEIGHT);

  // Subtle Yard-Line Grid Motif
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

  // Top Row: Logo + Brand Name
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
  ctx.fillText('CANADIAN 12-MAN FOOTBALL PLAYBOOK', 264, 156);
  ctx.restore();

  // Level Badge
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

  // Center Hero Title
  fillRoundedRect(ctx, 96, 396, 120, 8, 4, brand.accentColor);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryText;
  ctx.font = `800 120px ${FONT_DISPLAY}`;
  const titleHeight = drawWrappedText(
    ctx,
    (slide.title || manifest.title || 'UNTITLED INSTALL').toUpperCase(),
    96,
    436,
    1440,
    118,
    2,
  );
  if (slide.subtitle.trim()) {
    ctx.fillStyle = hexToRgba(primaryText, 0.86);
    ctx.font = `500 38px ${FONT_SANS}`;
    drawWrappedText(ctx, slide.subtitle, 96, 464 + titleHeight, 1220, 52, 2);
  }
  ctx.restore();

  // Bottom Footer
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
  ctx.fillText((manifest.title || '').toUpperCase(), 96, EXPORT_SLIDE_HEIGHT - 102);
  ctx.font = `600 24px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(
    manifest.seasonDate || 'SEASON INSTALL',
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
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  ctx.fillStyle = brand.accentColor;
  ctx.fillRect(0, 0, 36, EXPORT_SLIDE_HEIGHT);
  ctx.fillRect(0, EXPORT_SLIDE_HEIGHT - 22, EXPORT_SLIDE_WIDTH, 22);

  // Top Metadata Strip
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

  // Center Banner
  fillRoundedRect(ctx, 112, 336, 260, 52, 10, brand.accentColor);
  ctx.save();
  ctx.fillStyle = accentText;
  ctx.font = `800 24px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('INSTALL SECTION', 242, 363);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryText;
  ctx.font = `800 132px ${FONT_DISPLAY}`;
  const titleH = drawWrappedText(
    ctx,
    (slide.title || 'SECTION TITLE').toUpperCase(),
    112,
    420,
    1580,
    126,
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
  ctx.font = `600 42px ${FONT_SANS}`;
  drawTruncatedText(
    ctx,
    slide.subtitle || 'Concept Bucket & Protection',
    148,
    subRuleY + 26,
    1260,
  );
  ctx.restore();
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
  const displayTitle = getPlayCardTitle(slide, play);
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.slideBgColor;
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
    );
    fillRoundedRect(ctx, 260, 400, 1400, 260, 20, '#FFFFFF');
    ctx.save();
    ctx.setLineDash([12, 8]);
    strokeRoundedRect(ctx, 260, 400, 1400, 260, 20, '#CBD5E1', 3);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#475569';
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

  const isRun = getPlayCategory(play.metadata) === 'Run';
  const hasOption = isRunOptionPlay(play.metadata.runOption);
  const runDetails = play.metadata.runDetails;

  const metaLine = (
    isRun
      ? [
          play.metadata.formationName,
          play.metadata.personnel,
          play.metadata.runScheme || 'Run',
          hasOption ? play.metadata.runOption : null,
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
    metaLine,
    play.metadata.tier,
    slideNumber,
    totalSlides,
  );

  const pad = 32;
  const topY = 124 + pad;
  const gap = 28;
  const availW = EXPORT_SLIDE_WIDTH - pad * 2 - gap;
  const leftW = Math.round(availW * 0.618);
  const rightX = pad + leftW + gap;
  const rightW = availW - leftW;
  const availH = EXPORT_SLIDE_HEIGHT - topY - pad;

  // Left: Diagram Card + optional Coaching Points strip
  const hasNotes = play.metadata.coachingPoints.trim().length > 0;
  const notesH = hasNotes ? 124 : 0;
  const diagramH = hasNotes ? availH - notesH - 20 : availH;

  fillRoundedRect(ctx, pad, topY, leftW, diagramH, 18, '#FFFFFF');
  strokeRoundedRect(ctx, pad, topY, leftW, diagramH, 18, '#CBD5E1', 2);

  if (diagramImg) {
    drawContainedImage(ctx, diagramImg, pad + 18, topY + 18, leftW - 36, diagramH - 36);
  } else {
    ctx.save();
    ctx.fillStyle = '#64748B';
    ctx.font = `600 28px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'No diagram PNG rendered yet — save play in Editor',
      pad + leftW / 2,
      topY + diagramH / 2,
    );
    ctx.restore();
  }

  if (hasNotes) {
    const ny = topY + diagramH + 20;
    fillRoundedRect(ctx, pad, ny, leftW, notesH, 14, '#FFFFFF');
    strokeRoundedRect(ctx, pad, ny, leftW, notesH, 14, '#CBD5E1', 1.5);
    fillRoundedRect(ctx, pad, ny, 10, notesH, 4, brand.accentColor);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 16px ${FONT_SANS}`;
    ctx.fillText('COACHING POINTS', pad + 26, ny + 18);
    ctx.fillStyle = '#1E293B';
    ctx.font = `500 21px ${FONT_SANS}`;
    drawWrappedText(ctx, play.metadata.coachingPoints, pad + 26, ny + 44, leftW - 50, 29, 2);
    ctx.restore();
  }

  // Right Top: Run Scheme & Option Keys OR Protection & A.C.T.S. Eye-Fix
  const infoCardH = 384;
  fillRoundedRect(ctx, rightX, topY, rightW, infoCardH, 18, '#FFFFFF');
  strokeRoundedRect(ctx, rightX, topY, rightW, infoCardH, 18, '#CBD5E1', 2);

  // Clip rounded top header bar
  ctx.save();
  traceRoundedRect(ctx, rightX, topY, rightW, infoCardH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(rightX, topY, rightW, 56);
  ctx.restore();

  const cardTitle = isRun ? 'RUN SCHEME & OPTION KEYS' : 'PROTECTION & A.C.T.S. EYE-FIX';
  const cardBadge = isRun
    ? [getShortRunScheme(play.metadata.runScheme), play.metadata.protectionCall.trim() || null]
        .filter(Boolean)
        .join(' · ')
    : play.metadata.protectionCall.trim() || play.metadata.protection;

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `700 24px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(cardTitle, rightX + 20, topY + 29);

  ctx.font = `700 16px ${FONT_SANS}`;
  const cbw = Math.min(260, ctx.measureText(cardBadge).width + 24);
  const cbx = rightX + rightW - 18 - cbw;
  fillRoundedRect(ctx, cbx, topY + 12, cbw, 32, 8, brand.accentColor);
  ctx.fillStyle = accentText;
  ctx.textAlign = 'center';
  drawTruncatedText(ctx, cardBadge, cbx + cbw / 2, topY + 28, cbw - 14);
  ctx.restore();

  // Sub-row metadata
  ctx.save();
  ctx.fillStyle = '#334155';
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    isRun
      ? `Scheme: ${play.metadata.runScheme ?? 'Run'}`
      : `Protection: ${play.metadata.protection}`,
    rightX + 20,
    topY + 80,
  );
  ctx.textAlign = 'right';
  ctx.fillText(
    isRun
      ? `Option: ${play.metadata.runOption ?? 'None (Base Run)'}`
      : `Read: ${play.metadata.readFilter}`,
    rightX + rightW - 20,
    topY + 80,
  );
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(rightX + 20, topY + 102);
  ctx.lineTo(rightX + rightW - 20, topY + 102);
  ctx.stroke();
  ctx.restore();

  const rows = isRun
    ? [
        { tag: 'AIM', label: 'Aiming Point', value: runDetails?.aimingPoint ?? '', teal: false },
        { tag: 'OL', label: 'Blocking Rule', value: runDetails?.blockingRule ?? '', teal: false },
        { tag: 'RB', label: 'RB Track', value: runDetails?.rbTrack ?? '', teal: false },
        {
          tag: 'KEY',
          label: 'Option / Read',
          value: runDetails?.readKey ?? '',
          teal: hasOption,
        },
      ]
    : [
        { tag: 'A', label: 'Advantage', value: play.metadata.acts.advantage, teal: false },
        { tag: 'C', label: 'Concept', value: play.metadata.acts.concept, teal: false },
        { tag: 'T', label: '3rd Fix', value: play.metadata.acts.thirdFix, teal: false },
        { tag: 'S', label: 'Scramble', value: play.metadata.acts.scramble, teal: false },
      ];

  rows.forEach((row, i) => {
    const ry = topY + 116 + i * 64;
    fillRoundedRect(ctx, rightX + 18, ry, rightW - 36, 54, 10, '#F8FAFC');
    strokeRoundedRect(ctx, rightX + 18, ry, rightW - 36, 54, 10, '#E2E8F0', 1);

    const tagW = isRun ? 58 : 36;
    fillRoundedRect(
      ctx,
      rightX + 28,
      ry + 10,
      tagW,
      34,
      8,
      row.teal ? '#0F766E' : brand.accentColor,
    );
    ctx.save();
    ctx.fillStyle = row.teal ? '#FFFFFF' : accentText;
    ctx.font = `800 ${isRun ? 18 : 22}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.tag, rightX + 28 + tagW / 2, ry + 28);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#334155';
    ctx.font = `700 15px ${FONT_SANS}`;
    const labelX = rightX + 40 + tagW;
    ctx.fillText(row.label.toUpperCase(), labelX, ry + 27);

    const valX = labelX + (isRun ? 132 : 114);
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 19px ${FONT_SANS}`;
    drawTruncatedText(
      ctx,
      row.value.trim() || '—',
      valX,
      ry + 27,
      rightX + rightW - 32 - valX,
    );
    ctx.restore();
  });

  // Right Bottom: Positional Assignments Table
  const assignY = topY + infoCardH + 20;
  const assignH = availH - infoCardH - 20;
  fillRoundedRect(ctx, rightX, assignY, rightW, assignH, 18, '#FFFFFF');
  strokeRoundedRect(ctx, rightX, assignY, rightW, assignH, 18, '#CBD5E1', 2);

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
  ctx.fillText('POSITIONAL ASSIGNMENTS', rightX + 20, assignY + 28);
  ctx.restore();

  const rowStep = (assignH - 68) / ASSIGNMENT_ROWS.length;
  ASSIGNMENT_ROWS.forEach((row, idx) => {
    const ry = assignY + 60 + idx * rowStep;
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `700 19px ${FONT_MONO}`;
    ctx.fillText(row.label, rightX + 24, ry + rowStep / 2);

    ctx.fillStyle = '#0F172A';
    ctx.font = `600 20px ${FONT_SANS}`;
    drawTruncatedText(
      ctx,
      play.metadata.assignments[row.key].trim() || '—',
      rightX + 114,
      ry + rowStep / 2,
      rightW - 136,
    );

    if (idx < ASSIGNMENT_ROWS.length - 1) {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rightX + 20, ry + rowStep);
      ctx.lineTo(rightX + rightW - 20, ry + rowStep);
      ctx.stroke();
    }
    ctx.restore();
  });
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
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.slideBgColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Concept Overview',
    slide.subtitle?.trim() ||
      `${slide.gridLayout === '3x2' ? '3×2' : '2×2'} Multi-Play Install Summary`,
    slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid',
    slideNumber,
    totalSlides,
  );

  const cols = slide.gridLayout === '3x2' ? 3 : 2;
  const rows = 2;
  const capacity = getGridSlotCapacity(slide.gridLayout);
  const pad = 28;
  const gap = 24;
  const topY = 124 + pad;
  const cellW = (EXPORT_SLIDE_WIDTH - pad * 2 - gap * (cols - 1)) / cols;
  const cellH = (EXPORT_SLIDE_HEIGHT - topY - pad - gap * (rows - 1)) / rows;

  for (let i = 0; i < capacity; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = pad + col * (cellW + gap);
    const y = topY + row * (cellH + gap);
    const playId = slide.playIds[i];
    const play = playId ? playsById[playId] : undefined;

    if (!play) {
      fillRoundedRect(ctx, x, y, cellW, cellH, 16, 'rgba(255,255,255,0.65)');
      ctx.save();
      ctx.setLineDash([10, 8]);
      strokeRoundedRect(ctx, x, y, cellW, cellH, 16, '#CBD5E1', 2);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#64748B';
      ctx.font = `600 22px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`Empty Slot #${i + 1}`, x + cellW / 2, y + cellH / 2);
      ctx.restore();
      continue;
    }

    fillRoundedRect(ctx, x, y, cellW, cellH, 16, '#FFFFFF');
    strokeRoundedRect(ctx, x, y, cellW, cellH, 16, '#CBD5E1', 2);

    ctx.save();
    traceRoundedRect(ctx, x, y, cellW, cellH, 16);
    ctx.clip();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(x, y, cellW, 66);
    ctx.restore();

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 66);
    ctx.lineTo(x + cellW, y + 66);
    ctx.stroke();

    const isTier1 = play.metadata.tier.startsWith('Tier 1');
    fillRoundedRect(
      ctx,
      x + cellW - 96,
      y + 18,
      78,
      30,
      8,
      isTier1 ? brand.accentColor : '#334155',
    );
    ctx.save();
    ctx.fillStyle = isTier1 ? accentText : '#FFFFFF';
    ctx.font = `800 14px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isTier1 ? 'TIER 1' : 'TIER 2', x + cellW - 57, y + 33);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 26px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, play.metadata.name, x + 18, y + 10, cellW - 128);

    const sub =
      getPlayCategory(play.metadata) === 'Run'
        ? `${play.metadata.formationName} · ${getShortRunScheme(play.metadata.runScheme)}${isRunOptionPlay(play.metadata.runOption) ? ` · ${play.metadata.runOption}` : ''}`
        : `${play.metadata.formationName} · ${play.metadata.tempoBucket} · ${play.metadata.protection}`;

    ctx.fillStyle = '#475569';
    ctx.font = `600 14px ${FONT_SANS}`;
    drawTruncatedText(ctx, sub, x + 18, y + 40, cellW - 128);
    ctx.restore();

    const img = diagramImages[play.id];
    if (img) {
      drawContainedImage(ctx, img, x + 12, y + 78, cellW - 24, cellH - 90);
    } else {
      ctx.save();
      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 18px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No PNG Preview', x + cellW / 2, y + 66 + (cellH - 66) / 2);
      ctx.restore();
    }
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
      drawSectionDividerSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    case 'play-card': {
      const play = opts.playsById[opts.slide.playId];
      const diagramImg = play ? await loadImage(opts.thumbnails[play.id]) : null;
      drawPlayCardSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        play,
        diagramImg,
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
      drawPlayGridSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.playsById,
        diagramImages,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    }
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
