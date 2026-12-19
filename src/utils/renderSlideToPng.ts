import type {
  BrandProfile,
  InstallManifest,
  InstallSlide,
  InstallSlideConceptIntro,
  InstallSlideCover,
  InstallSlideDiagramNotes,
  InstallSlidePlayCard,
  InstallSlidePlayComparison,
  InstallSlidePlayGrid,
  InstallSlideSectionDivider,
  InstallSlideTwoColumnNotes,
  PlayAssignments,
  PlayDocument,
} from '../types/playbook';
import {
  getPlayCategory,
  getShortMotionType,
  getShortRunScheme,
  isRunOptionPlay,
  resolveAssignmentRoleLabel,
} from './defaults';
import {
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
  parseSlideTextLines,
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
    metaLine,
    `${category} · ${play.metadata.personnel}`,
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

  const isTaggedLayout = category !== 'Pass';
  const cardTitle =
    category === 'Run'
      ? 'RUN SCHEME & OPTION KEYS'
      : category === 'Formation'
        ? 'FORMATION ALIGNMENT & RULES'
        : category === 'Motion'
          ? 'MOTION MECHANICS & INDICATORS'
          : category === 'Pass Protection'
            ? 'PROTECTION RULES & ADJUSTMENTS'
            : 'PROTECTION & A.C.T.S. EYE-FIX';
  const cardBadge =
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

  // Sub-row metadata
  ctx.save();
  ctx.fillStyle = '#334155';
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  drawTruncatedText(ctx, subLeft, rightX + 20, topY + 80, rightW / 2 - 28);
  ctx.textAlign = 'right';
  drawTruncatedText(ctx, subRight, rightX + rightW - 20, topY + 80, rightW / 2 - 28);
  ctx.strokeStyle = '#E2E8F0';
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
          {
            tag: 'KEY',
            label: 'Option / Read',
            value: runDetails?.readKey ?? '',
            teal: hasOption,
          },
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
    fillRoundedRect(ctx, rightX + 18, ry, rightW - 36, 54, 10, '#F8FAFC');
    strokeRoundedRect(ctx, rightX + 18, ry, rightW - 36, 54, 10, '#E2E8F0', 1);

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
    ctx.fillStyle = '#334155';
    ctx.font = `700 15px ${FONT_SANS}`;
    const labelX = rightX + 40 + tagW;
    ctx.fillText(row.label.toUpperCase(), labelX, ry + 27);

    const valX = labelX + (isTaggedLayout ? 132 : 114);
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
    drawTruncatedText(
      ctx,
      resolveAssignmentRoleLabel(row.key, play.canvas.offense, row.label, {
        uppercase: true,
      }),
      rightX + 24,
      ry + rowStep / 2,
      82,
    );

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

    fillRoundedRect(
      ctx,
      x + cellW - 96,
      y + 18,
      78,
      30,
      8,
      brand.accentColor,
    );
    ctx.save();
    ctx.fillStyle = accentText;
    ctx.font = `800 14px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(play.metadata.personnel.toUpperCase(), x + cellW - 57, y + 33);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 26px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, play.metadata.name, x + 18, y + 10, cellW - 128);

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

function drawConceptIntroSlide(
  ctx: CanvasRenderingContext2D,
  slide: InstallSlideConceptIntro,
  brand: BrandProfile,
  logoImg: HTMLImageElement | null,
  slideNumber: number,
  totalSlides: number,
): void {
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.slideBgColor;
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
  );

  const padX = 48;
  const contentW = EXPORT_SLIDE_WIDTH - padX * 2;
  let cursorY = 124 + 38;

  // Overview card
  const overviewH = 190;
  fillRoundedRect(ctx, padX, cursorY, contentW, overviewH, 18, '#FFFFFF');
  strokeRoundedRect(ctx, padX, cursorY, contentW, overviewH, 18, '#CBD5E1', 2);
  fillRoundedRect(ctx, padX, cursorY, 12, overviewH, 4, brand.accentColor);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = brand.accentColor;
  ctx.font = `800 17px ${FONT_SANS}`;
  ctx.fillText('OVERVIEW', padX + 38, cursorY + 28);
  ctx.fillStyle = '#0F172A';
  ctx.font = `600 28px ${FONT_SANS}`;
  drawWrappedText(
    ctx,
    slide.overview.trim() ||
      'Add an overview paragraph in the Slide Inspector to introduce this concept.',
    padX + 38,
    cursorY + 60,
    contentW - 76,
    39,
    3,
  );
  ctx.restore();

  cursorY += overviewH + 28;

  const hasCallout = Boolean(slide.calloutTitle?.trim() || slide.calloutBody?.trim());
  const calloutH = hasCallout ? 96 : 0;
  const bulletsAvailH = EXPORT_SLIDE_HEIGHT - 38 - cursorY - (hasCallout ? calloutH + 28 : 0);

  const bullets = slide.bulletPoints
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 6);

  if (bullets.length === 0) {
    fillRoundedRect(ctx, padX, cursorY, contentW, 120, 16, 'rgba(255,255,255,0.7)');
    ctx.save();
    ctx.setLineDash([10, 8]);
    strokeRoundedRect(ctx, padX, cursorY, contentW, 120, 16, '#CBD5E1', 2);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#64748B';
    ctx.font = `600 24px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Add key bullet points (one per line) in the Slide Inspector.',
      padX + 36,
      cursorY + 60,
    );
    ctx.restore();
  } else {
    const useTwoCols = bullets.length >= 4;
    const cols = useTwoCols ? 2 : 1;
    const rows = Math.ceil(bullets.length / cols);
    const gapX = 20;
    const gapY = 18;
    const cardW = (contentW - gapX * (cols - 1)) / cols;
    const cardH = Math.min(
      useTwoCols ? 136 : 124,
      Math.max(92, (bulletsAvailH - gapY * (rows - 1)) / rows),
    );

    bullets.forEach((point, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = padX + col * (cardW + gapX);
      const y = cursorY + row * (cardH + gapY);

      fillRoundedRect(ctx, x, y, cardW, cardH, 16, '#FFFFFF');
      strokeRoundedRect(ctx, x, y, cardW, cardH, 16, '#E2E8F0', 2);
      fillRoundedRect(ctx, x + 26, y + 22, 50, 50, 12, brand.accentColor);

      ctx.save();
      ctx.fillStyle = accentText;
      ctx.font = `800 26px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1).padStart(2, '0'), x + 51, y + 48);

      ctx.fillStyle = '#1E293B';
      ctx.font = `600 ${useTwoCols ? 23 : 27}px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawWrappedText(ctx, point, x + 96, y + 24, cardW - 122, useTwoCols ? 31 : 36, 2);
      ctx.restore();
    });
  }

  if (hasCallout) {
    const cy = EXPORT_SLIDE_HEIGHT - 38 - calloutH;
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
    ctx.font = `600 24px ${FONT_SANS}`;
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
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.slideBgColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Rules & Adjustments',
    slide.subtitle || 'Side-by-Side Breakdown',
    'Rules & Notes',
    slideNumber,
    totalSlides,
  );

  const pad = 36;
  const gap = 28;
  const topY = 124 + pad;
  const hasFooter = Boolean(slide.footerNote?.trim());
  const footerH = hasFooter ? 74 : 0;
  const colH = EXPORT_SLIDE_HEIGHT - topY - pad - (hasFooter ? footerH + 24 : 0);
  const colW = (EXPORT_SLIDE_WIDTH - pad * 2 - gap) / 2;

  const drawCol = (
    x: number,
    heading: string,
    body: string,
    headerBg: string,
    headerFg: string,
    bulletColor: string,
  ) => {
    fillRoundedRect(ctx, x, topY, colW, colH, 18, '#FFFFFF');
    strokeRoundedRect(ctx, x, topY, colW, colH, 18, '#CBD5E1', 2);

    ctx.save();
    traceRoundedRect(ctx, x, topY, colW, colH, 18);
    ctx.clip();
    ctx.fillStyle = headerBg;
    ctx.fillRect(x, topY, colW, 84);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = headerFg;
    ctx.font = `800 38px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, (heading || 'SECTION').toUpperCase(), x + 30, topY + 43, colW - 60);
    ctx.restore();

    const lines = parseSlideTextLines(body).slice(0, 8);
    if (lines.length === 0) {
      ctx.save();
      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 24px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('Add points (one per line) in the Slide Inspector.', x + 32, topY + 114);
      ctx.restore();
      return;
    }

    const bodyAvailH = colH - 120;
    const stepY = Math.min(92, bodyAvailH / Math.max(lines.length, 1));
    lines.forEach((line, idx) => {
      const ly = topY + 112 + idx * stepY;
      ctx.save();
      ctx.fillStyle = bulletColor;
      ctx.beginPath();
      ctx.arc(x + 39, ly + 17, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 25px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawWrappedText(ctx, line, x + 62, ly, colW - 94, 33, 2);

      if (idx < lines.length - 1) {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 32, ly + stepY - 10);
        ctx.lineTo(x + colW - 32, ly + stepY - 10);
        ctx.stroke();
      }
      ctx.restore();
    });
  };

  drawCol(pad, slide.leftHeading, slide.leftBody, brand.primaryColor, primaryText, brand.primaryColor);
  drawCol(
    pad + colW + gap,
    slide.rightHeading,
    slide.rightBody,
    brand.accentColor,
    accentText,
    brand.accentColor,
  );

  if (hasFooter) {
    const fy = EXPORT_SLIDE_HEIGHT - pad - footerH;
    fillRoundedRect(ctx, pad, fy, EXPORT_SLIDE_WIDTH - pad * 2, footerH, 14, '#FFFFFF');
    strokeRoundedRect(ctx, pad, fy, EXPORT_SLIDE_WIDTH - pad * 2, footerH, 14, '#CBD5E1', 1.5);
    fillRoundedRect(ctx, pad, fy, 10, footerH, 4, brand.primaryColor);
    ctx.save();
    ctx.fillStyle = '#1E293B';
    ctx.font = `600 22px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      slide.footerNote?.trim() || '',
      pad + 28,
      fy + footerH / 2,
      EXPORT_SLIDE_WIDTH - pad * 2 - 56,
    );
    ctx.restore();
  }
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
  const primaryText = getContrastTextColor(brand.primaryColor);
  const category = play ? getPlayCategory(play.metadata) : undefined;
  const headerTitle =
    slide.title.trim() || play?.metadata.name || 'Concept Diagram & Notes';
  const headerSubtitle =
    slide.subtitle.trim() ||
    (play
      ? [play.metadata.formationName, category, play.metadata.personnel]
          .filter(Boolean)
          .join('  •  ')
      : 'Assign a diagram in the Slide Inspector');

  ctx.fillStyle = brand.slideBgColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    headerTitle,
    headerSubtitle,
    category || 'Teaching Notes',
    slideNumber,
    totalSlides,
  );

  const pad = 34;
  const gap = 28;
  const topY = 124 + pad;
  const availH = EXPORT_SLIDE_HEIGHT - topY - pad;
  const leftW = 1060;
  const rightX = pad + leftW + gap;
  const rightW = EXPORT_SLIDE_WIDTH - pad - rightX;

  fillRoundedRect(ctx, pad, topY, leftW, availH, 18, '#FFFFFF');
  strokeRoundedRect(ctx, pad, topY, leftW, availH, 18, '#CBD5E1', 2);

  if (diagramImg) {
    drawContainedImage(ctx, diagramImg, pad + 18, topY + 18, leftW - 36, availH - 36);
  } else {
    ctx.save();
    ctx.fillStyle = '#64748B';
    ctx.font = `600 26px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      play
        ? 'No diagram PNG rendered yet — save play in Editor'
        : 'Select a diagram in the Slide Inspector',
      pad + leftW / 2,
      topY + availH / 2,
    );
    ctx.restore();
  }

  const hasHighlight = Boolean(slide.highlightBox?.trim());
  const highlightH = hasHighlight ? 140 : 0;
  const notesH = hasHighlight ? availH - highlightH - 20 : availH;

  fillRoundedRect(ctx, rightX, topY, rightW, notesH, 18, '#FFFFFF');
  strokeRoundedRect(ctx, rightX, topY, rightW, notesH, 18, '#CBD5E1', 2);

  ctx.save();
  traceRoundedRect(ctx, rightX, topY, rightW, notesH, 18);
  ctx.clip();
  ctx.fillStyle = brand.primaryColor;
  ctx.fillRect(rightX, topY, rightW, 74);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = primaryText;
  ctx.font = `800 32px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawTruncatedText(
    ctx,
    (slide.notesHeading.trim() || 'TEACHING POINTS').toUpperCase(),
    rightX + 26,
    topY + 38,
    rightW - 52,
  );
  ctx.restore();

  const noteLines = parseSlideTextLines(slide.bodyText).slice(0, 9);
  if (noteLines.length === 0) {
    ctx.save();
    ctx.fillStyle = '#94A3B8';
    ctx.font = `600 23px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(
      ctx,
      'Enter coaching points (one per line) in the Slide Inspector to walk players through this diagram.',
      rightX + 28,
      topY + 102,
      rightW - 56,
      32,
      3,
    );
    ctx.restore();
  } else {
    const stepY = Math.min(76, (notesH - 110) / Math.max(noteLines.length, 1));
    noteLines.forEach((line, idx) => {
      const ly = topY + 100 + idx * stepY;
      ctx.save();
      ctx.fillStyle = brand.accentColor;
      ctx.beginPath();
      ctx.arc(rightX + 34, ly + 15, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.font = `600 24px ${FONT_SANS}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      drawWrappedText(ctx, line, rightX + 54, ly, rightW - 82, 32, 2);
      ctx.restore();
    });
  }

  if (hasHighlight) {
    const hy = topY + notesH + 20;
    fillRoundedRect(ctx, rightX, hy, rightW, highlightH, 16, '#FFFFFF');
    strokeRoundedRect(ctx, rightX, hy, rightW, highlightH, 16, '#CBD5E1', 2);
    fillRoundedRect(ctx, rightX, hy, 10, highlightH, 4, brand.accentColor);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillText('COACHING EMPHASIS', rightX + 26, hy + 20);
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 22px ${FONT_SANS}`;
    drawWrappedText(ctx, slide.highlightBox?.trim() || '', rightX + 26, hy + 46, rightW - 52, 30, 3);
    ctx.restore();
  }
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
  const accentText = getContrastTextColor(brand.accentColor);

  ctx.fillStyle = brand.slideBgColor;
  ctx.fillRect(0, 0, EXPORT_SLIDE_WIDTH, EXPORT_SLIDE_HEIGHT);

  drawSlideHeaderBar(
    ctx,
    brand,
    logoImg,
    slide.title || 'Concept Comparison',
    slide.subtitle || 'Base vs. Adjustment',
    'Comparison',
    slideNumber,
    totalSlides,
  );

  const pad = 32;
  const gap = 26;
  const topY = 124 + pad;
  const hasNotes = Boolean(slide.comparisonNotes.trim());
  const notesH = hasNotes ? 120 : 0;
  const cardH = EXPORT_SLIDE_HEIGHT - topY - pad - (hasNotes ? notesH + 22 : 0);
  const cardW = (EXPORT_SLIDE_WIDTH - pad * 2 - gap) / 2;

  const drawSlot = (
    x: number,
    playId: string,
    caption: string,
    slotLabel: string,
    img: HTMLImageElement | null,
  ) => {
    const play = playId ? playsById[playId] : undefined;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel]
          .filter(Boolean)
          .join('  •  ')
      : '';

    fillRoundedRect(ctx, x, topY, cardW, cardH, 18, '#FFFFFF');
    strokeRoundedRect(ctx, x, topY, cardW, cardH, 18, '#CBD5E1', 2);

    ctx.save();
    traceRoundedRect(ctx, x, topY, cardW, cardH, 18);
    ctx.clip();
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(x, topY, cardW, 68);
    ctx.fillRect(x, topY + cardH - 58, cardW, 58);
    ctx.restore();

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, topY + 68);
    ctx.lineTo(x + cardW, topY + 68);
    ctx.moveTo(x, topY + cardH - 58);
    ctx.lineTo(x + cardW, topY + cardH - 58);
    ctx.stroke();

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 32px ${FONT_DISPLAY}`;
    drawTruncatedText(ctx, play?.metadata.name ?? slotLabel, x + 22, topY + 35, cardW - 190);
    ctx.restore();

    if (cat) {
      ctx.save();
      ctx.font = `800 15px ${FONT_SANS}`;
      const bw = Math.min(165, ctx.measureText(cat.toUpperCase()).width + 28);
      fillRoundedRect(ctx, x + cardW - 22 - bw, topY + 18, bw, 32, 8, brand.accentColor);
      ctx.fillStyle = accentText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      drawTruncatedText(ctx, cat.toUpperCase(), x + cardW - 22 - bw / 2, topY + 34, bw - 12);
      ctx.restore();
    }

    if (img) {
      drawContainedImage(ctx, img, x + 16, topY + 84, cardW - 32, cardH - 158);
    } else {
      ctx.save();
      ctx.fillStyle = '#94A3B8';
      ctx.font = `600 22px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        play ? 'No PNG Preview' : `Select ${slotLabel} in Inspector`,
        x + cardW / 2,
        topY + 68 + (cardH - 126) / 2,
      );
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = '#1E293B';
    ctx.font = `600 20px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      caption.trim() || defaultCaption || '—',
      x + 22,
      topY + cardH - 29,
      cardW - 44,
    );
    ctx.restore();
  };

  drawSlot(pad, slide.leftPlayId, slide.leftCaption, 'Left Diagram', leftImg);
  drawSlot(pad + cardW + gap, slide.rightPlayId, slide.rightCaption, 'Right Diagram', rightImg);

  if (hasNotes) {
    const ny = topY + cardH + 22;
    fillRoundedRect(ctx, pad, ny, EXPORT_SLIDE_WIDTH - pad * 2, notesH, 16, '#FFFFFF');
    strokeRoundedRect(ctx, pad, ny, EXPORT_SLIDE_WIDTH - pad * 2, notesH, 16, '#CBD5E1', 2);
    fillRoundedRect(ctx, pad, ny, 10, notesH, 4, brand.accentColor);

    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = brand.accentColor;
    ctx.font = `800 15px ${FONT_SANS}`;
    ctx.fillText('KEY DIFFERENCES & COACHING NOTES', pad + 26, ny + 18);
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 22px ${FONT_SANS}`;
    drawWrappedText(
      ctx,
      slide.comparisonNotes,
      pad + 26,
      ny + 44,
      EXPORT_SLIDE_WIDTH - pad * 2 - 52,
      30,
      2,
    );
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
      drawSectionDividerSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    case 'concept-intro':
      drawConceptIntroSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    case 'two-column-notes':
      drawTwoColumnNotesSlide(
        ctx,
        opts.slide,
        opts.brand,
        logoImg,
        opts.slideNumber,
        opts.totalSlides,
      );
      break;
    case 'diagram-notes': {
      const play = opts.playsById[opts.slide.playId];
      const diagramImg = play ? await loadImage(opts.thumbnails[play.id]) : null;
      drawDiagramNotesSlide(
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
