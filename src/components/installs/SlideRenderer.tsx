import { useState, type CSSProperties } from 'react';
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
  InstallSlideThreeColumnCards,
  InstallSlideTwoColumnNotes,
  PlayAssignments,
  PlayDocument,
  SlideListStyle,
  SlideSplitRatio,
} from '../../types/playbook';
import {
  getPlayCategory,
  getShortMotionType,
  getShortRunScheme,
  isRunOptionPlay,
  resolveAssignmentRoleLabel,
} from '../../utils/defaults';
import {
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
  getSlideTextScaleMultiplier,
  parseSlideBodyBlocks,
  resolveSlideSurfacePalette,
  type SlideSurfacePalette,
} from '../../utils/installDeck';
import { EditableSlideText } from './EditableSlideText';

export const LOGICAL_SLIDE_WIDTH = 1920;
export const LOGICAL_SLIDE_HEIGHT = 1080;

export interface SlideRendererProps {
  slide: InstallSlide;
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
  interactive?: boolean;
  onUpdateSlide?: (updated: InstallSlide) => void;
}

interface InlineEditContext {
  interactive: boolean;
  activeFieldKey: string | null;
  onActivateField: (fieldKey: string | null) => void;
}

const ASSIGNMENT_ROWS: Array<{ key: keyof PlayAssignments; label: string }> = [
  { key: 'OL', label: 'OL' },
  { key: 'RB', label: 'RB' },
  { key: 'W', label: 'W' },
  { key: 'Z', label: 'Z' },
  { key: 'Slot', label: 'SLOT' },
  { key: 'H', label: 'H' },
  { key: 'F', label: 'F' },
];

function splitColumnsForRatio(
  ratio: SlideSplitRatio | undefined,
  diagramsSide: 'left' | 'right',
): string {
  const pair: [string, string] =
    ratio === 'diagram-wide'
      ? ['1.4fr', '1fr']
      : ratio === 'notes-wide'
        ? ['0.78fr', '1fr']
        : ['1.05fr', '1fr'];
  return diagramsSide === 'right' ? `${pair[1]} ${pair[0]}` : `${pair[0]} ${pair[1]}`;
}

function BrandShieldMonogram({
  name,
  accentColor,
  size = 96,
}: {
  name: string;
  accentColor: string;
  size?: number;
}) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'MP';

  const accentText = getContrastTextColor(accentColor);

  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: accentColor,
        color: accentText,
        borderRadius: Math.round(size * 0.2),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'var(--font-display)',
        fontWeight: 800,
        fontSize: Math.round(size * 0.42),
        letterSpacing: '0.04em',
        boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
        border: '3px solid rgba(255,255,255,0.35)',
        flexShrink: 0,
      }}
    >
      {initials}
    </div>
  );
}

function SlideBodyContent({
  text,
  listStyle = 'bullets',
  bulletColor,
  accentTextColor,
  palette,
  baseFontSize,
  maxItems = 8,
  showDividers = false,
  emptyLabel = 'Click to add points or notes...',
}: {
  text: string;
  listStyle?: SlideListStyle;
  bulletColor: string;
  accentTextColor: string;
  palette: SlideSurfacePalette;
  baseFontSize: number;
  maxItems?: number;
  showDividers?: boolean;
  emptyLabel?: string;
}) {
  const items = parseSlideBodyBlocks(text, listStyle).slice(0, maxItems);

  if (items.length === 0) {
    return (
      <div
        style={{
          color: palette.placeholderText,
          fontSize: Math.max(18, Math.round(baseFontSize * 0.92)),
          fontWeight: 600,
          lineHeight: 1.35,
        }}
      >
        {emptyLabel}
      </div>
    );
  }

  if (listStyle === 'paragraphs') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: Math.max(12, Math.round(baseFontSize * 0.65)),
        }}
      >
        {items.map((para, idx) => (
          <p
            key={`${idx}-${para.slice(0, 14)}`}
            style={{
              margin: 0,
              fontSize: baseFontSize,
              lineHeight: 1.4,
              fontWeight: 500,
              color: palette.textPrimary,
              whiteSpace: 'pre-wrap',
            }}
          >
            {para}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: showDividers ? Math.max(12, Math.round(baseFontSize * 0.62)) : Math.max(10, Math.round(baseFontSize * 0.56)),
      }}
    >
      {items.map((line, idx) => (
        <div
          key={`${idx}-${line.slice(0, 14)}`}
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: listStyle === 'numbered' ? 14 : 14,
            paddingBottom:
              showDividers && idx < items.length - 1
                ? Math.max(10, Math.round(baseFontSize * 0.52))
                : 0,
            borderBottom:
              showDividers && idx < items.length - 1
                ? `1px solid ${palette.dividerColor}`
                : 'none',
          }}
        >
          {listStyle === 'numbered' ? (
            <span
              style={{
                flexShrink: 0,
                minWidth: Math.max(30, Math.round(baseFontSize * 1.42)),
                height: Math.max(30, Math.round(baseFontSize * 1.42)),
                borderRadius: 8,
                backgroundColor: bulletColor,
                color: accentTextColor,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'var(--font-display)',
                fontSize: Math.max(16, Math.round(baseFontSize * 0.78)),
                fontWeight: 800,
                marginTop: 2,
              }}
            >
              {String(idx + 1).padStart(2, '0')}
            </span>
          ) : (
            <span
              style={{
                width: Math.max(10, Math.round(baseFontSize * 0.48)),
                height: Math.max(10, Math.round(baseFontSize * 0.48)),
                borderRadius: 999,
                backgroundColor: bulletColor,
                marginTop: Math.max(7, Math.round(baseFontSize * 0.44)),
                flexShrink: 0,
              }}
            />
          )}
          <span
            style={{
              fontSize: baseFontSize,
              lineHeight: 1.35,
              fontWeight: 600,
              color: palette.textPrimary,
            }}
          >
            {line}
          </span>
        </div>
      ))}
    </div>
  );
}

function SlideHeaderBar({
  brand,
  brandLogoUrl,
  title,
  titleValue,
  subtitle,
  subtitleValue,
  badgeText,
  badgeValue,
  showBadge = true,
  slideNumber,
  totalSlides,
  editCtx,
  onChangeTitle,
  onChangeSubtitle,
  onChangeBadge,
}: {
  brand: BrandProfile;
  brandLogoUrl?: string;
  title: string;
  titleValue?: string;
  subtitle: string;
  subtitleValue?: string;
  badgeText?: string;
  badgeValue?: string;
  showBadge?: boolean;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onChangeTitle?: (next: string) => void;
  onChangeSubtitle?: (next: string) => void;
  onChangeBadge?: (next: string) => void;
}) {
  const headerText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const isDarkHeader = headerText !== '#0F172A';

  return (
    <header
      style={{
        height: 124,
        backgroundColor: brand.primaryColor,
        color: headerText,
        borderBottom: `8px solid ${brand.accentColor}`,
        padding: '0 44px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 20,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, minWidth: 0, flex: 1 }}>
        {brandLogoUrl ? (
          <div
            style={{
              width: 78,
              height: 78,
              borderRadius: 14,
              backgroundColor: 'rgba(255,255,255,0.1)',
              padding: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <img
              src={brandLogoUrl}
              alt={brand.name}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </div>
        ) : (
          <BrandShieldMonogram
            name={brand.name}
            accentColor={brand.accentColor}
            size={74}
          />
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <EditableSlideText
            fieldKey="header-title"
            label="Slide Title"
            value={titleValue ?? title}
            interactive={editCtx.interactive && Boolean(onChangeTitle)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onChangeTitle}
            darkSurface={isDarkHeader}
            style={{ maxWidth: 1120 }}
            inputStyle={{
              fontFamily: 'var(--font-display)',
              fontSize: 44,
              fontWeight: 800,
              lineHeight: 1.05,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 52,
                fontWeight: 800,
                lineHeight: 1,
                letterSpacing: '0.02em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </div>
          </EditableSlideText>

          <EditableSlideText
            fieldKey="header-subtitle"
            label="Slide Subtitle"
            value={subtitleValue ?? subtitle}
            interactive={editCtx.interactive && Boolean(onChangeSubtitle)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onChangeSubtitle}
            darkSurface={isDarkHeader}
            style={{ maxWidth: 1120, marginTop: 4 }}
            inputStyle={{
              fontSize: 21,
              fontWeight: 600,
              lineHeight: 1.2,
            }}
          >
            <div
              style={{
                fontSize: 22,
                fontWeight: 600,
                opacity: 0.85,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {subtitle}
            </div>
          </EditableSlideText>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexShrink: 0 }}>
        {showBadge && badgeText && (
          <EditableSlideText
            fieldKey="header-badge"
            label="Header Badge"
            value={badgeValue ?? badgeText}
            interactive={editCtx.interactive && Boolean(onChangeBadge)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onChangeBadge}
            darkSurface={accentText !== '#0F172A'}
            inputStyle={{
              fontFamily: 'var(--font-display)',
              fontSize: 24,
              fontWeight: 800,
              minWidth: 160,
            }}
          >
            <span
              style={{
                display: 'inline-block',
                backgroundColor: brand.accentColor,
                color: accentText,
                padding: '10px 22px',
                borderRadius: 10,
                fontFamily: 'var(--font-display)',
                fontSize: 26,
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              {badgeText}
            </span>
          </EditableSlideText>
        )}
        <div
          style={{
            textAlign: 'right',
            fontFamily: 'var(--font-mono)',
            fontSize: 20,
            fontWeight: 600,
            opacity: 0.82,
          }}
        >
          <div>{brand.name}</div>
          <div style={{ fontSize: 17, opacity: 0.8 }}>
            {slideNumber} / {totalSlides}
          </div>
        </div>
      </div>
    </header>
  );
}

function CoverSlide({
  slide,
  manifest,
  brand,
  brandLogoUrl,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideCover;
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideCover) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const bg = palette.heroBg;
  const fg = palette.heroText;
  const accentText = getContrastTextColor(brand.accentColor);
  const isLightPrimary = fg === '#0F172A';

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: bg,
        color: fg,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '72px 96px',
      }}
    >
      {/* Top & Left Accent Bars */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 16,
          backgroundColor: brand.accentColor,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: 24,
          backgroundColor: brand.accentColor,
        }}
      />

      {/* Subtle Yard-Line Grid Motif */}
      <div
        style={{
          position: 'absolute',
          right: 72,
          top: 100,
          bottom: 100,
          width: 520,
          borderLeft: `2px dashed ${isLightPrimary ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)'}`,
          borderRight: `2px dashed ${isLightPrimary ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)'}`,
          pointerEvents: 'none',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          opacity: 0.55,
        }}
      >
        {[0, 1, 2, 3, 4].map((line) => (
          <div
            key={line}
            style={{
              height: 2,
              backgroundColor: isLightPrimary
                ? 'rgba(15,23,42,0.1)'
                : 'rgba(255,255,255,0.1)',
            }}
          />
        ))}
      </div>

      {/* Top Row */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {brandLogoUrl ? (
            <div
              style={{
                width: 140,
                height: 140,
                borderRadius: 24,
                backgroundColor: isLightPrimary
                  ? 'rgba(15,23,42,0.06)'
                  : 'rgba(255,255,255,0.1)',
                border: `2px solid ${isLightPrimary ? 'rgba(15,23,42,0.15)' : 'rgba(255,255,255,0.2)'}`,
                padding: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={brandLogoUrl}
                alt={brand.name}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
          ) : (
            <BrandShieldMonogram
              name={brand.name}
              accentColor={brand.accentColor}
              size={128}
            />
          )}
          <div>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 42,
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              {brand.name}
            </div>
            <EditableSlideText
              fieldKey="cover-tagline"
              label="Header Tagline"
              value={slide.headerTagline ?? 'Canadian 12-Man Football Playbook'}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, headerTagline: v }) : undefined}
              darkSurface={!isLightPrimary}
              style={{ marginTop: 6 }}
              inputStyle={{ fontSize: 22, fontWeight: 600, minWidth: 380 }}
            >
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  opacity: 0.72,
                }}
              >
                {slide.headerTagline?.trim() || 'Canadian 12-Man Football Playbook'}
              </div>
            </EditableSlideText>
          </div>
        </div>

        <EditableSlideText
          fieldKey="cover-level"
          label="Team Level Badge"
          value={slide.teamLevel}
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, teamLevel: v }) : undefined}
          darkSurface={accentText !== '#0F172A'}
          inputStyle={{
            fontFamily: 'var(--font-display)',
            fontSize: 32,
            fontWeight: 800,
            minWidth: 200,
          }}
        >
          <div
            style={{
              backgroundColor: brand.accentColor,
              color: accentText,
              padding: '14px 34px',
              borderRadius: 12,
              fontFamily: 'var(--font-display)',
              fontSize: 34,
              fontWeight: 800,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
            }}
          >
            {slide.teamLevel || manifest.teamLevel}
          </div>
        </EditableSlideText>
      </div>

      {/* Center Hero Title */}
      <div style={{ position: 'relative', zIndex: 1, maxWidth: 1480 }}>
        <div
          style={{
            width: 120,
            height: 8,
            backgroundColor: brand.accentColor,
            marginBottom: 32,
            borderRadius: 4,
          }}
        />
        <EditableSlideText
          fieldKey="cover-title"
          label="Cover Title"
          value={slide.title}
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
          darkSurface={!isLightPrimary}
          inputStyle={{
            fontFamily: 'var(--font-display)',
            fontSize: Math.round(100 * scale),
            fontWeight: 800,
            lineHeight: 1,
          }}
        >
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontSize: Math.round(124 * scale),
              lineHeight: 0.96,
              fontWeight: 800,
              letterSpacing: '0.02em',
              textTransform: 'uppercase',
            }}
          >
            {slide.title || manifest.title}
          </h1>
        </EditableSlideText>

        <EditableSlideText
          fieldKey="cover-subtitle"
          label="Cover Subtitle"
          value={slide.subtitle}
          multiline
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
          darkSurface={!isLightPrimary}
          style={{ marginTop: 28, maxWidth: 1220 }}
          inputStyle={{
            fontSize: Math.round(36 * scale),
            fontWeight: 500,
            lineHeight: 1.35,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: Math.round(38 * scale),
              fontWeight: 500,
              opacity: slide.subtitle ? 0.86 : 0.45,
              lineHeight: 1.35,
            }}
          >
            {slide.subtitle || (editCtx.interactive ? 'Click to add subtitle...' : '')}
          </p>
        </EditableSlideText>
      </div>

      {/* Bottom Footer */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: `2px solid ${isLightPrimary ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.16)'}`,
          paddingTop: 28,
          fontSize: 24,
          fontWeight: 600,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          opacity: 0.82,
        }}
      >
        <EditableSlideText
          fieldKey="cover-footer-left"
          label="Footer Left"
          value={slide.footerLeft ?? manifest.title}
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, footerLeft: v }) : undefined}
          darkSurface={!isLightPrimary}
          inputStyle={{ fontSize: 24, fontWeight: 600, minWidth: 320 }}
        >
          <span>{slide.footerLeft?.trim() || manifest.title}</span>
        </EditableSlideText>

        <EditableSlideText
          fieldKey="cover-footer-right"
          label="Footer Right"
          value={slide.footerRight ?? (manifest.seasonDate || 'Season Install')}
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, footerRight: v }) : undefined}
          darkSurface={!isLightPrimary}
          inputStyle={{ fontFamily: 'var(--font-mono)', fontSize: 24, fontWeight: 600, minWidth: 260 }}
        >
          <span style={{ fontFamily: 'var(--font-mono)' }}>
            {slide.footerRight?.trim() || manifest.seasonDate || 'Season Install'}
          </span>
        </EditableSlideText>
      </div>
    </div>
  );
}

function SectionDividerSlide({
  slide,
  brand,
  brandLogoUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideSectionDivider;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideSectionDivider) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = palette.heroText;
  const accentText = getContrastTextColor(brand.accentColor);
  const isLightPrimary = primaryText === '#0F172A';

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.heroBg,
        color: primaryText,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 96px',
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: 36,
          backgroundColor: brand.accentColor,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: 22,
          backgroundColor: brand.accentColor,
        }}
      />

      {/* Top Metadata Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {brandLogoUrl ? (
            <img
              src={brandLogoUrl}
              alt={brand.name}
              style={{ width: 64, height: 64, objectFit: 'contain' }}
            />
          ) : (
            <BrandShieldMonogram
              name={brand.name}
              accentColor={brand.accentColor}
              size={64}
            />
          )}
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 32,
              fontWeight: 700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              opacity: 0.9,
            }}
          >
            {brand.name}
          </span>
        </div>

        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 24,
            fontWeight: 600,
            opacity: 0.72,
          }}
        >
          SLIDE {slideNumber} / {totalSlides}
        </div>
      </div>

      {/* Center Section Banner */}
      <div
        style={{
          paddingLeft: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
        }}
      >
        {showBadge && (
          <EditableSlideText
            fieldKey="divider-badge"
            label="Section Badge"
            value={slide.badge ?? 'Install Section'}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
            darkSurface={accentText !== '#0F172A'}
            style={{ alignSelf: 'flex-start' }}
            inputStyle={{ fontSize: 24, fontWeight: 800, minWidth: 260 }}
          >
            <div
              style={{
                backgroundColor: brand.accentColor,
                color: accentText,
                padding: '10px 26px',
                borderRadius: 10,
                fontSize: 24,
                fontWeight: 800,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
              }}
            >
              {slide.badge?.trim() || 'Install Section'}
            </div>
          </EditableSlideText>
        )}

        <EditableSlideText
          fieldKey="divider-title"
          label="Section Title"
          value={slide.title}
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
          darkSurface={!isLightPrimary}
          style={{ maxWidth: 1600 }}
          inputStyle={{
            fontFamily: 'var(--font-display)',
            fontSize: Math.round(112 * scale),
            fontWeight: 800,
            lineHeight: 0.98,
          }}
        >
          <h2
            style={{
              margin: 0,
              fontFamily: 'var(--font-display)',
              fontSize: Math.round(136 * scale),
              lineHeight: 0.95,
              fontWeight: 800,
              letterSpacing: '0.03em',
              textTransform: 'uppercase',
            }}
          >
            {slide.title || 'Section Title'}
          </h2>
        </EditableSlideText>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 20,
            borderTop: `3px solid ${isLightPrimary ? 'rgba(15,23,42,0.2)' : 'rgba(255,255,255,0.22)'}`,
            paddingTop: 26,
            maxWidth: 1300,
          }}
        >
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: 999,
              backgroundColor: brand.accentColor,
              flexShrink: 0,
            }}
          />
          <EditableSlideText
            fieldKey="divider-subtitle"
            label="Section Subtitle"
            value={slide.subtitle}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
            darkSurface={!isLightPrimary}
            style={{ flex: 1 }}
            inputStyle={{ fontSize: Math.round(38 * scale), fontWeight: 600, minWidth: 420 }}
          >
            <span
              style={{
                fontSize: Math.round(42 * scale),
                fontWeight: 600,
                opacity: 0.9,
                letterSpacing: '0.02em',
              }}
            >
              {slide.subtitle || 'Concept Bucket & Protection'}
            </span>
          </EditableSlideText>
        </div>
      </div>

      <div style={{ height: 12 }} />
    </div>
  );
}

function ConceptIntroSlide({
  slide,
  brand,
  brandLogoUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideConceptIntro;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideConceptIntro) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'numbered';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const bulletsText = slide.bulletPoints.join('\n');
  const bullets = parseSlideBodyBlocks(bulletsText, listStyle).slice(0, 6);
  const hasCallout = Boolean(slide.calloutTitle?.trim() || slide.calloutBody?.trim());
  const useTwoCols =
    slide.bulletColumns === 2
      ? true
      : slide.bulletColumns === 1
        ? false
        : bullets.length >= 4;

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Introduction'}
        titleValue={slide.title}
        subtitle={slide.subtitle || 'Install Foundation & Key Rules'}
        subtitleValue={slide.subtitle}
        badgeText={slide.badge?.trim() || 'Concept Intro'}
        badgeValue={slide.badge ?? 'Concept Intro'}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
          padding: '36px 48px',
          minHeight: 0,
        }}
      >
        {/* Overview Card */}
        <div
          style={{
            backgroundColor: palette.cardBg,
            borderRadius: 18,
            borderTop: `2px solid ${palette.cardBorder}`,
            borderRight: `2px solid ${palette.cardBorder}`,
            borderBottom: `2px solid ${palette.cardBorder}`,
            borderLeft: `12px solid ${brand.accentColor}`,
            padding: '24px 36px',
            boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
          }}
        >
          <EditableSlideText
            fieldKey="intro-overview-heading"
            label="Overview Heading"
            value={slide.overviewHeading ?? 'Overview'}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, overviewHeading: v }) : undefined}
            darkSurface={palette.isDark}
            style={{ marginBottom: 8, maxWidth: 420 }}
            inputStyle={{ fontSize: 18, fontWeight: 800 }}
          >
            <div
              style={{
                fontSize: 17,
                fontWeight: 800,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: brand.accentColor,
              }}
            >
              {slide.overviewHeading?.trim() || 'Overview'}
            </div>
          </EditableSlideText>

          <EditableSlideText
            fieldKey="intro-overview"
            label="Concept Overview"
            value={slide.overview}
            multiline
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, overview: v }) : undefined}
            darkSurface={palette.isDark}
            inputStyle={{
              fontSize: Math.round(26 * scale),
              lineHeight: 1.4,
              fontWeight: 600,
            }}
          >
            <div
              style={{
                fontSize: Math.round(28 * scale),
                lineHeight: 1.4,
                fontWeight: 600,
                color: palette.textPrimary,
                whiteSpace: 'pre-wrap',
              }}
            >
              {slide.overview.trim() ||
                'Add an overview paragraph to introduce this concept.'}
            </div>
          </EditableSlideText>
        </div>

        {/* Key Points Cards / Paragraphs */}
        <EditableSlideText
          fieldKey="intro-bullets"
          label="Key Points (one per line)"
          value={bulletsText}
          multiline
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={
            onUpdate
              ? (v) => onUpdate({ ...slide, bulletPoints: v.split('\n') })
              : undefined
          }
          darkSurface={palette.isDark}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
          inputStyle={{
            fontSize: Math.round(24 * scale),
            lineHeight: 1.45,
            fontWeight: 600,
          }}
        >
          {bullets.length === 0 ? (
            <div
              style={{
                backgroundColor: palette.emptySlotBg,
                borderRadius: 16,
                border: `2px dashed ${palette.cardBorder}`,
                padding: '32px 36px',
                color: palette.placeholderText,
                fontSize: Math.round(24 * scale),
                fontWeight: 600,
              }}
            >
              Add key bullet points (one per line) to walk through this concept.
            </div>
          ) : listStyle === 'paragraphs' ? (
            <div
              style={{
                backgroundColor: palette.cardBg,
                borderRadius: 16,
                border: `2px solid ${palette.cardBorder}`,
                padding: '28px 34px',
                boxShadow: '0 2px 10px rgba(15,23,42,0.04)',
              }}
            >
              <SlideBodyContent
                text={bulletsText}
                listStyle="paragraphs"
                bulletColor={brand.accentColor}
                accentTextColor={accentText}
                palette={palette}
                baseFontSize={Math.round(26 * scale)}
                maxItems={6}
              />
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: useTwoCols ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                gap: 18,
                alignContent: 'start',
              }}
            >
              {bullets.map((point, idx) => (
                <div
                  key={`${idx}-${point.slice(0, 12)}`}
                  style={{
                    backgroundColor: palette.cardBg,
                    borderRadius: 16,
                    border: `2px solid ${palette.cardBorder}`,
                    padding: useTwoCols ? '20px 26px' : '24px 30px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 20,
                    boxShadow: '0 2px 10px rgba(15,23,42,0.04)',
                  }}
                >
                  {listStyle === 'numbered' ? (
                    <span
                      style={{
                        flexShrink: 0,
                        minWidth: 50,
                        height: 50,
                        borderRadius: 12,
                        backgroundColor: brand.accentColor,
                        color: accentText,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-display)',
                        fontSize: 26,
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  ) : (
                    <span
                      style={{
                        flexShrink: 0,
                        width: 16,
                        height: 16,
                        borderRadius: 999,
                        backgroundColor: brand.accentColor,
                        marginTop: 12,
                      }}
                    />
                  )}
                  <span
                    style={{
                      fontSize: Math.round((useTwoCols ? 23 : 27) * scale),
                      lineHeight: 1.35,
                      fontWeight: 600,
                      color: palette.textPrimary,
                      paddingTop: listStyle === 'numbered' ? 4 : 0,
                    }}
                  >
                    {point}
                  </span>
                </div>
              ))}
            </div>
          )}
        </EditableSlideText>

        {/* Optional Coach Callout Bar */}
        {(hasCallout || editCtx.interactive) && (
          <div
            style={{
              backgroundColor: brand.primaryColor,
              color: primaryText,
              borderRadius: 16,
              padding: '20px 30px',
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              opacity: hasCallout ? 1 : 0.55,
              boxShadow: '0 4px 16px rgba(15,23,42,0.12)',
            }}
          >
            <EditableSlideText
              fieldKey="intro-callout-title"
              label="Callout Title"
              value={slide.calloutTitle ?? ''}
              placeholder="Key Rule"
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, calloutTitle: v }) : undefined}
              darkSurface={accentText !== '#0F172A'}
              style={{ flexShrink: 0 }}
              inputStyle={{
                fontFamily: 'var(--font-display)',
                fontSize: 22,
                fontWeight: 800,
                minWidth: 200,
              }}
            >
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: brand.accentColor,
                  color: accentText,
                  borderRadius: 10,
                  padding: '8px 18px',
                  fontFamily: 'var(--font-display)',
                  fontSize: 24,
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                {slide.calloutTitle?.trim() || 'Key Rule'}
              </span>
            </EditableSlideText>

            <EditableSlideText
              fieldKey="intro-callout-body"
              label="Callout Message"
              value={slide.calloutBody ?? ''}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, calloutBody: v }) : undefined}
              darkSurface={primaryText !== '#0F172A'}
              style={{ flex: 1, minWidth: 0 }}
              inputStyle={{ fontSize: Math.round(23 * scale), fontWeight: 600 }}
            >
              <span style={{ fontSize: Math.round(24 * scale), fontWeight: 600, lineHeight: 1.3 }}>
                {slide.calloutBody?.trim() ||
                  (editCtx.interactive ? 'Click to add bottom callout emphasis...' : '')}
              </span>
            </EditableSlideText>
          </div>
        )}
      </div>
    </div>
  );
}

function TwoColumnNotesSlide({
  slide,
  brand,
  brandLogoUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideTwoColumnNotes;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideTwoColumnNotes) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const hasFooter = Boolean(slide.footerNote?.trim());
  const hasIntro = Boolean(slide.introText?.trim());
  const gridTemplateColumns =
    slide.columnSplit === 'left-wide'
      ? '1.45fr 1fr'
      : slide.columnSplit === 'right-wide'
        ? '1fr 1.45fr'
        : 'repeat(2, minmax(0, 1fr))';

  const renderColumn = (
    side: 'left' | 'right',
    heading: string,
    body: string,
    headerBg: string,
    headerFg: string,
    bulletColor: string,
  ) => (
    <div
      style={{
        backgroundColor: palette.cardBg,
        borderRadius: 18,
        border: `2px solid ${palette.cardBorder}`,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
      }}
    >
      <div
        style={{
          backgroundColor: headerBg,
          color: headerFg,
          padding: '18px 28px',
          flexShrink: 0,
        }}
      >
        <EditableSlideText
          fieldKey={`2col-${side}-heading`}
          label={`${side === 'left' ? 'Left' : 'Right'} Column Heading`}
          value={heading}
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={
            onUpdate
              ? (v) =>
                  onUpdate(
                    side === 'left'
                      ? { ...slide, leftHeading: v }
                      : { ...slide, rightHeading: v },
                  )
              : undefined
          }
          darkSurface={headerFg !== '#0F172A'}
          inputStyle={{
            fontFamily: 'var(--font-display)',
            fontSize: 34,
            fontWeight: 800,
          }}
        >
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 38,
              fontWeight: 800,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            {heading || 'Section'}
          </div>
        </EditableSlideText>
      </div>
      <div
        style={{
          flex: 1,
          padding: '24px 30px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        <EditableSlideText
          fieldKey={`2col-${side}-body`}
          label={`${side === 'left' ? 'Left' : 'Right'} Column Content`}
          value={body}
          multiline
          interactive={editCtx.interactive && Boolean(onUpdate)}
          activeFieldKey={editCtx.activeFieldKey}
          onActivateField={editCtx.onActivateField}
          onChangeValue={
            onUpdate
              ? (v) =>
                  onUpdate(
                    side === 'left'
                      ? { ...slide, leftBody: v }
                      : { ...slide, rightBody: v },
                  )
              : undefined
          }
          darkSurface={palette.isDark}
          style={{ flex: 1, minHeight: 0 }}
          inputStyle={{
            fontSize: Math.round(23 * scale),
            lineHeight: 1.4,
            fontWeight: 600,
          }}
        >
          <SlideBodyContent
            text={body}
            listStyle={listStyle}
            bulletColor={bulletColor}
            accentTextColor={getContrastTextColor(bulletColor)}
            palette={palette}
            baseFontSize={Math.round(26 * scale)}
            maxItems={8}
            showDividers={listStyle !== 'paragraphs'}
            emptyLabel="Add points (one per line) here."
          />
        </EditableSlideText>
      </div>
    </div>
  );

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Rules & Adjustments'}
        titleValue={slide.title}
        subtitle={slide.subtitle || 'Side-by-Side Breakdown'}
        subtitleValue={slide.subtitle}
        badgeText={slide.badge?.trim() || 'Rules & Notes'}
        badgeValue={slide.badge ?? 'Rules & Notes'}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          padding: 36,
          minHeight: 0,
        }}
      >
        {hasIntro && (
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 14,
              borderTop: `1px solid ${palette.cardBorder}`,
              borderRight: `1px solid ${palette.cardBorder}`,
              borderBottom: `1px solid ${palette.cardBorder}`,
              borderLeft: `10px solid ${brand.accentColor}`,
              padding: '16px 26px',
            }}
          >
            <EditableSlideText
              fieldKey="2col-intro"
              label="Intro Banner"
              value={slide.introText ?? ''}
              multiline
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, introText: v }) : undefined}
              darkSurface={palette.isDark}
              inputStyle={{ fontSize: Math.round(23 * scale), fontWeight: 600 }}
            >
              <div
                style={{
                  fontSize: Math.round(23 * scale),
                  fontWeight: 600,
                  lineHeight: 1.35,
                  color: palette.textPrimary,
                }}
              >
                {slide.introText}
              </div>
            </EditableSlideText>
          </div>
        )}

        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns,
            gap: 28,
            minHeight: 0,
          }}
        >
          {renderColumn(
            'left',
            slide.leftHeading,
            slide.leftBody,
            brand.primaryColor,
            primaryText,
            brand.primaryColor,
          )}
          {renderColumn(
            'right',
            slide.rightHeading,
            slide.rightBody,
            brand.accentColor,
            accentText,
            brand.accentColor,
          )}
        </div>

        {hasFooter && (
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 14,
              borderTop: `1px solid ${palette.cardBorder}`,
              borderRight: `1px solid ${palette.cardBorder}`,
              borderBottom: `1px solid ${palette.cardBorder}`,
              borderLeft: `10px solid ${brand.primaryColor}`,
              padding: '16px 28px',
            }}
          >
            <EditableSlideText
              fieldKey="2col-footer"
              label="Footer Note"
              value={slide.footerNote ?? ''}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, footerNote: v }) : undefined}
              darkSurface={palette.isDark}
              inputStyle={{ fontSize: Math.round(22 * scale), fontWeight: 600 }}
            >
              <div
                style={{
                  fontSize: Math.round(22 * scale),
                  fontWeight: 600,
                  color: palette.textSecondary,
                }}
              >
                {slide.footerNote}
              </div>
            </EditableSlideText>
          </div>
        )}
      </div>
    </div>
  );
}

function ThreeColumnCardsSlide({
  slide,
  brand,
  brandLogoUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideThreeColumnCards;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideThreeColumnCards) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const hasIntro = Boolean(slide.introText?.trim());
  const hasFooter = Boolean(slide.footerNote?.trim());

  const headerStyles = [
    { bg: brand.primaryColor, fg: primaryText, bullet: brand.primaryColor },
    { bg: brand.accentColor, fg: accentText, bullet: brand.accentColor },
    {
      bg: palette.isDark ? '#1E3A5F' : '#1E293B',
      fg: '#FFFFFF',
      bullet: palette.isDark ? '#38BDF8' : '#1E293B',
    },
  ];

  const updateCol = (idx: 0 | 1 | 2, patch: Partial<InstallSlideThreeColumnCards['columns'][0]>) => {
    if (!onUpdate) return;
    const nextCols: InstallSlideThreeColumnCards['columns'] = [
      { ...slide.columns[0] },
      { ...slide.columns[1] },
      { ...slide.columns[2] },
    ];
    nextCols[idx] = { ...nextCols[idx], ...patch };
    onUpdate({ ...slide, columns: nextCols });
  };

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Pillars'}
        titleValue={slide.title}
        subtitle={slide.subtitle || 'Key Rules Across Every Phase'}
        subtitleValue={slide.subtitle}
        badgeText={slide.badge?.trim() || '3-Col Cards'}
        badgeValue={slide.badge ?? '3-Col Cards'}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          padding: 36,
          minHeight: 0,
        }}
      >
        {hasIntro && (
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 14,
              borderTop: `1px solid ${palette.cardBorder}`,
              borderRight: `1px solid ${palette.cardBorder}`,
              borderBottom: `1px solid ${palette.cardBorder}`,
              borderLeft: `10px solid ${brand.accentColor}`,
              padding: '16px 26px',
            }}
          >
            <EditableSlideText
              fieldKey="3col-intro"
              label="Intro Banner"
              value={slide.introText ?? ''}
              multiline
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, introText: v }) : undefined}
              darkSurface={palette.isDark}
              inputStyle={{ fontSize: Math.round(23 * scale), fontWeight: 600 }}
            >
              <div
                style={{
                  fontSize: Math.round(23 * scale),
                  fontWeight: 600,
                  lineHeight: 1.35,
                  color: palette.textPrimary,
                }}
              >
                {slide.introText}
              </div>
            </EditableSlideText>
          </div>
        )}

        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 24,
            minHeight: 0,
          }}
        >
          {slide.columns.map((col, i) => {
            const idx = i as 0 | 1 | 2;
            const st = headerStyles[idx];
            return (
              <div
                key={`3col-${idx}`}
                style={{
                  backgroundColor: palette.cardBg,
                  borderRadius: 18,
                  border: `2px solid ${palette.cardBorder}`,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                  boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
                }}
              >
                <div
                  style={{
                    backgroundColor: st.bg,
                    color: st.fg,
                    padding: '18px 24px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    flexShrink: 0,
                  }}
                >
                  {(col.tag?.trim() || editCtx.interactive) && (
                    <EditableSlideText
                      fieldKey={`3col-tag-${idx}`}
                      label={`Column ${idx + 1} Tag`}
                      value={col.tag ?? ''}
                      interactive={editCtx.interactive && Boolean(onUpdate)}
                      activeFieldKey={editCtx.activeFieldKey}
                      onActivateField={editCtx.onActivateField}
                      onChangeValue={(v) => updateCol(idx, { tag: v })}
                      darkSurface={st.fg !== '#0F172A'}
                      style={{ flexShrink: 0 }}
                      inputStyle={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 22,
                        fontWeight: 800,
                        width: 90,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-block',
                          backgroundColor: 'rgba(255,255,255,0.2)',
                          color: st.fg,
                          borderRadius: 8,
                          padding: '4px 12px',
                          fontFamily: 'var(--font-display)',
                          fontSize: 22,
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          textTransform: 'uppercase',
                        }}
                      >
                        {col.tag?.trim() || `0${idx + 1}`}
                      </span>
                    </EditableSlideText>
                  )}

                  <EditableSlideText
                    fieldKey={`3col-heading-${idx}`}
                    label={`Column ${idx + 1} Heading`}
                    value={col.heading}
                    interactive={editCtx.interactive && Boolean(onUpdate)}
                    activeFieldKey={editCtx.activeFieldKey}
                    onActivateField={editCtx.onActivateField}
                    onChangeValue={(v) => updateCol(idx, { heading: v })}
                    darkSurface={st.fg !== '#0F172A'}
                    style={{ flex: 1, minWidth: 0 }}
                    inputStyle={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 30,
                      fontWeight: 800,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: 34,
                        fontWeight: 800,
                        letterSpacing: '0.03em',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {col.heading || `Column ${idx + 1}`}
                    </div>
                  </EditableSlideText>
                </div>

                <div
                  style={{
                    flex: 1,
                    padding: '22px 24px',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                    minHeight: 0,
                  }}
                >
                  <EditableSlideText
                    fieldKey={`3col-body-${idx}`}
                    label={`Column ${idx + 1} Body`}
                    value={col.body}
                    multiline
                    interactive={editCtx.interactive && Boolean(onUpdate)}
                    activeFieldKey={editCtx.activeFieldKey}
                    onActivateField={editCtx.onActivateField}
                    onChangeValue={(v) => updateCol(idx, { body: v })}
                    darkSurface={palette.isDark}
                    style={{ flex: 1, minHeight: 0 }}
                    inputStyle={{
                      fontSize: Math.round(22 * scale),
                      lineHeight: 1.4,
                      fontWeight: 600,
                    }}
                  >
                    <SlideBodyContent
                      text={col.body}
                      listStyle={listStyle}
                      bulletColor={st.bullet}
                      accentTextColor={getContrastTextColor(st.bullet)}
                      palette={palette}
                      baseFontSize={Math.round(24 * scale)}
                      maxItems={8}
                      showDividers={listStyle !== 'paragraphs'}
                      emptyLabel="Add coaching points here."
                    />
                  </EditableSlideText>
                </div>
              </div>
            );
          })}
        </div>

        {hasFooter && (
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 14,
              borderTop: `1px solid ${palette.cardBorder}`,
              borderRight: `1px solid ${palette.cardBorder}`,
              borderBottom: `1px solid ${palette.cardBorder}`,
              borderLeft: `10px solid ${brand.primaryColor}`,
              padding: '16px 28px',
            }}
          >
            <EditableSlideText
              fieldKey="3col-footer"
              label="Footer Note"
              value={slide.footerNote ?? ''}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, footerNote: v }) : undefined}
              darkSurface={palette.isDark}
              inputStyle={{ fontSize: Math.round(22 * scale), fontWeight: 600 }}
            >
              <div
                style={{
                  fontSize: Math.round(22 * scale),
                  fontWeight: 600,
                  color: palette.textSecondary,
                }}
              >
                {slide.footerNote}
              </div>
            </EditableSlideText>
          </div>
        )}
      </div>
    </div>
  );
}

function AgendaChecklistSlide({
  slide,
  brand,
  brandLogoUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideAgendaChecklist;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideAgendaChecklist) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'paragraphs';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const hasCallout = Boolean(slide.calloutHeading?.trim() || slide.calloutBody?.trim());
  const visibleSteps = slide.steps.slice(0, 6);

  const updateStep = (idx: number, patch: Partial<InstallSlideAgendaChecklist['steps'][number]>) => {
    if (!onUpdate) return;
    const nextSteps = slide.steps.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onUpdate({ ...slide, steps: nextSteps });
  };

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Install Agenda & Objectives'}
        titleValue={slide.title}
        subtitle={slide.subtitle || 'Meeting Roadmap & Key Focus'}
        subtitleValue={slide.subtitle}
        badgeText={slide.badge?.trim() || 'Agenda'}
        badgeValue={slide.badge ?? 'Agenda'}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '0.9fr 1.35fr',
          gap: 28,
          padding: 36,
          minHeight: 0,
        }}
      >
        {/* Left: Objectives Lead Card + Callout */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 22,
            minHeight: 0,
          }}
        >
          <div
            style={{
              flex: 1,
              backgroundColor: palette.cardBg,
              borderRadius: 18,
              borderTop: `2px solid ${palette.cardBorder}`,
              borderRight: `2px solid ${palette.cardBorder}`,
              borderBottom: `2px solid ${palette.cardBorder}`,
              borderLeft: `12px solid ${brand.accentColor}`,
              padding: '30px 32px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              overflow: 'hidden',
              boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
            }}
          >
            <EditableSlideText
              fieldKey="agenda-lead-heading"
              label="Objectives Heading"
              value={slide.leadHeading}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, leadHeading: v }) : undefined}
              darkSurface={palette.isDark}
              inputStyle={{
                fontFamily: 'var(--font-display)',
                fontSize: 34,
                fontWeight: 800,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 38,
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  color: brand.accentColor,
                }}
              >
                {slide.leadHeading || 'Install Objectives'}
              </div>
            </EditableSlideText>

            <EditableSlideText
              fieldKey="agenda-lead-body"
              label="Objectives Summary"
              value={slide.leadBody}
              multiline
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, leadBody: v }) : undefined}
              darkSurface={palette.isDark}
              style={{ flex: 1, minHeight: 0 }}
              inputStyle={{
                fontSize: Math.round(25 * scale),
                lineHeight: 1.45,
                fontWeight: 500,
              }}
            >
              <SlideBodyContent
                text={slide.leadBody}
                listStyle={listStyle}
                bulletColor={brand.accentColor}
                accentTextColor={accentText}
                palette={palette}
                baseFontSize={Math.round(27 * scale)}
                maxItems={6}
                emptyLabel="Click to summarize objectives for this install..."
              />
            </EditableSlideText>
          </div>

          {(hasCallout || editCtx.interactive) && (
            <div
              style={{
                backgroundColor: brand.primaryColor,
                color: primaryText,
                borderRadius: 18,
                padding: '24px 30px',
                opacity: hasCallout ? 1 : 0.6,
                boxShadow: '0 4px 16px rgba(15,23,42,0.12)',
              }}
            >
              <EditableSlideText
                fieldKey="agenda-callout-heading"
                label="Callout Heading"
                value={slide.calloutHeading ?? ''}
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, calloutHeading: v }) : undefined}
                darkSurface={primaryText !== '#0F172A'}
                style={{ marginBottom: 8 }}
                inputStyle={{ fontSize: 18, fontWeight: 800 }}
              >
                <div
                  style={{
                    fontSize: 17,
                    fontWeight: 800,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: brand.accentColor,
                  }}
                >
                  {slide.calloutHeading?.trim() || 'Non-Negotiable'}
                </div>
              </EditableSlideText>

              <EditableSlideText
                fieldKey="agenda-callout-body"
                label="Callout Message"
                value={slide.calloutBody ?? ''}
                multiline
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, calloutBody: v }) : undefined}
                darkSurface={primaryText !== '#0F172A'}
                inputStyle={{ fontSize: Math.round(23 * scale), fontWeight: 600 }}
              >
                <div
                  style={{
                    fontSize: Math.round(24 * scale),
                    fontWeight: 600,
                    lineHeight: 1.35,
                  }}
                >
                  {slide.calloutBody?.trim() ||
                    (editCtx.interactive ? 'Click to add key reminder...' : '')}
                </div>
              </EditableSlideText>
            </div>
          )}
        </div>

        {/* Right: Numbered Roadmap Steps */}
        <div
          style={{
            backgroundColor: palette.cardBg,
            borderRadius: 18,
            border: `2px solid ${palette.cardBorder}`,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
          }}
        >
          <div
            style={{
              backgroundColor: brand.primaryColor,
              color: primaryText,
              padding: '18px 30px',
              flexShrink: 0,
            }}
          >
            <EditableSlideText
              fieldKey="agenda-steps-heading"
              label="Steps Heading"
              value={slide.stepsHeading}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, stepsHeading: v }) : undefined}
              darkSurface={primaryText !== '#0F172A'}
              inputStyle={{
                fontFamily: 'var(--font-display)',
                fontSize: 34,
                fontWeight: 800,
              }}
            >
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 38,
                  fontWeight: 800,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                }}
              >
                {slide.stepsHeading || 'Teaching Sequence'}
              </div>
            </EditableSlideText>
          </div>

          <div
            style={{
              flex: 1,
              padding: '22px 28px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: visibleSteps.length <= 4 ? 'space-evenly' : 'space-between',
              gap: 14,
              minHeight: 0,
              overflow: 'hidden',
            }}
          >
            {visibleSteps.length === 0 ? (
              <div style={{ color: palette.placeholderText, fontSize: 24, fontWeight: 600 }}>
                Add steps in the Slide Inspector.
              </div>
            ) : (
              visibleSteps.map((step, idx) => (
                <div
                  key={`step-${idx}`}
                  style={{
                    backgroundColor: palette.cardSubBg,
                    border: `1.5px solid ${palette.dividerColor}`,
                    borderRadius: 14,
                    padding: visibleSteps.length >= 5 ? '14px 20px' : '20px 24px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 20,
                  }}
                >
                  <span
                    style={{
                      flexShrink: 0,
                      minWidth: visibleSteps.length >= 5 ? 48 : 58,
                      height: visibleSteps.length >= 5 ? 48 : 58,
                      borderRadius: 12,
                      backgroundColor: brand.accentColor,
                      color: accentText,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'var(--font-display)',
                      fontSize: visibleSteps.length >= 5 ? 24 : 28,
                      fontWeight: 800,
                    }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <EditableSlideText
                      fieldKey={`agenda-step-title-${idx}`}
                      label={`Step ${idx + 1} Title`}
                      value={step.title}
                      interactive={editCtx.interactive && Boolean(onUpdate)}
                      activeFieldKey={editCtx.activeFieldKey}
                      onActivateField={editCtx.onActivateField}
                      onChangeValue={(v) => updateStep(idx, { title: v })}
                      darkSurface={palette.isDark}
                      inputStyle={{
                        fontFamily: 'var(--font-display)',
                        fontSize: Math.round((visibleSteps.length >= 5 ? 24 : 28) * scale),
                        fontWeight: 800,
                      }}
                    >
                      <div
                        style={{
                          fontFamily: 'var(--font-display)',
                          fontSize: Math.round((visibleSteps.length >= 5 ? 26 : 30) * scale),
                          fontWeight: 800,
                          lineHeight: 1.05,
                          letterSpacing: '0.02em',
                          textTransform: 'uppercase',
                          color: palette.textPrimary,
                        }}
                      >
                        {step.title || `Step ${idx + 1}`}
                      </div>
                    </EditableSlideText>

                    <EditableSlideText
                      fieldKey={`agenda-step-detail-${idx}`}
                      label={`Step ${idx + 1} Detail`}
                      value={step.detail}
                      interactive={editCtx.interactive && Boolean(onUpdate)}
                      activeFieldKey={editCtx.activeFieldKey}
                      onActivateField={editCtx.onActivateField}
                      onChangeValue={(v) => updateStep(idx, { detail: v })}
                      darkSurface={palette.isDark}
                      style={{ marginTop: 4 }}
                      inputStyle={{
                        fontSize: Math.round((visibleSteps.length >= 5 ? 19 : 22) * scale),
                        fontWeight: 500,
                      }}
                    >
                      <div
                        style={{
                          fontSize: Math.round((visibleSteps.length >= 5 ? 20 : 22) * scale),
                          lineHeight: 1.32,
                          fontWeight: 500,
                          color: palette.textSecondary,
                        }}
                      >
                        {step.detail || (editCtx.interactive ? 'Click to add step detail...' : '')}
                      </div>
                    </EditableSlideText>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function DiagramNotesSlide({
  slide,
  brand,
  brandLogoUrl,
  play,
  thumbnailUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideDiagramNotes;
  brand: BrandProfile;
  brandLogoUrl?: string;
  play?: PlayDocument;
  thumbnailUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideDiagramNotes) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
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
  const hasHighlight = Boolean(slide.highlightBox?.trim());
  const hasIntro = Boolean(slide.introText?.trim());
  const diagramPos = slide.diagramPosition ?? 'left';
  const gridTemplateColumns = splitColumnsForRatio(slide.splitRatio, diagramPos);

  const diagramCard = (
    <div
      style={{
        backgroundColor: palette.cardBg,
        borderRadius: 18,
        border: `2px solid ${palette.cardBorder}`,
        padding: 18,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
        minHeight: 0,
      }}
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={headerTitle}
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      ) : (
        <div style={{ color: palette.placeholderText, fontSize: 26, fontWeight: 600 }}>
          {play
            ? 'No diagram PNG rendered yet — save play in Editor'
            : 'Select a diagram in the Slide Inspector'}
        </div>
      )}
    </div>
  );

  const notesColumn = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        minHeight: 0,
      }}
    >
      <div
        style={{
          flex: 1,
          backgroundColor: palette.cardBg,
          borderRadius: 18,
          border: `2px solid ${palette.cardBorder}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
        }}
      >
        <div
          style={{
            backgroundColor: brand.primaryColor,
            color: primaryText,
            padding: '16px 26px',
            flexShrink: 0,
          }}
        >
          <EditableSlideText
            fieldKey="diag-notes-heading"
            label="Notes Heading"
            value={slide.notesHeading}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, notesHeading: v }) : undefined}
            darkSurface={primaryText !== '#0F172A'}
            inputStyle={{
              fontFamily: 'var(--font-display)',
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 32,
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              {slide.notesHeading.trim() || 'Teaching Points'}
            </div>
          </EditableSlideText>
        </div>

        <div
          style={{
            flex: 1,
            padding: '22px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            overflow: 'hidden',
            minHeight: 0,
          }}
        >
          {hasIntro && (
            <div
              style={{
                paddingBottom: 14,
                borderBottom: `1.5px solid ${palette.dividerColor}`,
              }}
            >
              <EditableSlideText
                fieldKey="diag-intro-text"
                label="Intro Paragraph"
                value={slide.introText ?? ''}
                multiline
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, introText: v }) : undefined}
                darkSurface={palette.isDark}
                inputStyle={{ fontSize: Math.round(21 * scale), fontWeight: 500 }}
              >
                <div
                  style={{
                    fontSize: Math.round(22 * scale),
                    lineHeight: 1.38,
                    fontWeight: 500,
                    color: palette.textSecondary,
                  }}
                >
                  {slide.introText}
                </div>
              </EditableSlideText>
            </div>
          )}

          <EditableSlideText
            fieldKey="diag-body-text"
            label="Teaching Notes"
            value={slide.bodyText}
            multiline
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, bodyText: v }) : undefined}
            darkSurface={palette.isDark}
            style={{ flex: 1, minHeight: 0 }}
            inputStyle={{
              fontSize: Math.round(22 * scale),
              lineHeight: 1.4,
              fontWeight: 600,
            }}
          >
            <SlideBodyContent
              text={slide.bodyText}
              listStyle={listStyle}
              bulletColor={brand.accentColor}
              accentTextColor={accentText}
              palette={palette}
              baseFontSize={Math.round(24 * scale)}
              maxItems={9}
              emptyLabel="Enter coaching points (one per line) to walk players through this diagram."
            />
          </EditableSlideText>
        </div>
      </div>

      {hasHighlight && (
        <div
          style={{
            backgroundColor: palette.cardBg,
            borderRadius: 16,
            borderTop: `2px solid ${palette.cardBorder}`,
            borderRight: `2px solid ${palette.cardBorder}`,
            borderBottom: `2px solid ${palette.cardBorder}`,
            borderLeft: `10px solid ${brand.accentColor}`,
            padding: '18px 24px',
            boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
          }}
        >
          <EditableSlideText
            fieldKey="diag-highlight-heading"
            label="Emphasis Heading"
            value={slide.highlightHeading ?? 'Coaching Emphasis'}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={
              onUpdate ? (v) => onUpdate({ ...slide, highlightHeading: v }) : undefined
            }
            darkSurface={palette.isDark}
            style={{ marginBottom: 4 }}
            inputStyle={{ fontSize: 16, fontWeight: 800 }}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: brand.accentColor,
              }}
            >
              {slide.highlightHeading?.trim() || 'Coaching Emphasis'}
            </div>
          </EditableSlideText>

          <EditableSlideText
            fieldKey="diag-highlight-box"
            label="Emphasis Box"
            value={slide.highlightBox ?? ''}
            multiline
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, highlightBox: v }) : undefined}
            darkSurface={palette.isDark}
            inputStyle={{ fontSize: Math.round(21 * scale), fontWeight: 600 }}
          >
            <div
              style={{
                fontSize: Math.round(22 * scale),
                lineHeight: 1.35,
                fontWeight: 600,
                color: palette.textPrimary,
              }}
            >
              {slide.highlightBox}
            </div>
          </EditableSlideText>
        </div>
      )}
    </div>
  );

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={headerTitle}
        titleValue={slide.title || play?.metadata.name || ''}
        subtitle={headerSubtitle}
        subtitleValue={slide.subtitle || headerSubtitle}
        badgeText={slide.badge?.trim() || category || 'Teaching Notes'}
        badgeValue={slide.badge ?? (category || 'Teaching Notes')}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns,
          gap: 28,
          padding: 34,
          minHeight: 0,
        }}
      >
        {diagramPos === 'right' ? (
          <>
            {notesColumn}
            {diagramCard}
          </>
        ) : (
          <>
            {diagramCard}
            {notesColumn}
          </>
        )}
      </div>
    </div>
  );
}

function DiagramSpotlightSlide({
  slide,
  brand,
  brandLogoUrl,
  play,
  thumbnailUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideDiagramSpotlight;
  brand: BrandProfile;
  brandLogoUrl?: string;
  play?: PlayDocument;
  thumbnailUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideDiagramSpotlight) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const accentText = getContrastTextColor(brand.accentColor);
  const category = play ? getPlayCategory(play.metadata) : undefined;
  const headerTitle =
    slide.title.trim() || play?.metadata.name || 'Diagram Spotlight';
  const headerSubtitle =
    slide.subtitle.trim() ||
    (play
      ? [play.metadata.formationName, category, play.metadata.personnel]
          .filter(Boolean)
          .join('  •  ')
      : 'Assign a diagram in the Slide Inspector');
  const diagramPos = slide.diagramPosition ?? 'top';
  const diagramFlex =
    slide.diagramSize === 'compact'
      ? '0 0 38%'
      : slide.diagramSize === 'tall'
        ? '0 0 60%'
        : '0 0 50%';
  const showAlertCard = Boolean(
    slide.alertText?.trim() || slide.alertHeading?.trim(),
  );

  const diagramPanel = (
    <div
      style={{
        flex: diagramFlex,
        backgroundColor: palette.cardBg,
        borderRadius: 18,
        border: `2px solid ${palette.cardBorder}`,
        padding: 16,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        minHeight: 0,
        boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
      }}
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={headerTitle}
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      ) : (
        <div style={{ color: palette.placeholderText, fontSize: 26, fontWeight: 600 }}>
          {play
            ? 'No diagram PNG rendered yet — save play in Editor'
            : 'Select a diagram in the Slide Inspector'}
        </div>
      )}
    </div>
  );

  const renderInfoCard = (
    key: 'summary' | 'keys' | 'alert',
    heading: string,
    body: string,
    accentBarColor: string,
    headingLabel: string,
    bodyLabel: string,
    defaultHeading: string,
    placeholder: string,
    onChangeHeading?: (v: string) => void,
    onChangeBody?: (v: string) => void,
  ) => (
    <div
      key={key}
      style={{
        backgroundColor: palette.cardBg,
        borderRadius: 16,
        borderTop: `2px solid ${palette.cardBorder}`,
        borderRight: `2px solid ${palette.cardBorder}`,
        borderBottom: `2px solid ${palette.cardBorder}`,
        borderLeft: `10px solid ${accentBarColor}`,
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        minHeight: 0,
        overflow: 'hidden',
        boxShadow: '0 4px 14px rgba(15,23,42,0.05)',
      }}
    >
      <EditableSlideText
        fieldKey={`spotlight-${key}-heading`}
        label={headingLabel}
        value={heading}
        interactive={editCtx.interactive && Boolean(onChangeHeading)}
        activeFieldKey={editCtx.activeFieldKey}
        onActivateField={editCtx.onActivateField}
        onChangeValue={onChangeHeading}
        darkSurface={palette.isDark}
        inputStyle={{
          fontFamily: 'var(--font-display)',
          fontSize: 26,
          fontWeight: 800,
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 28,
            fontWeight: 800,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            color: accentBarColor,
          }}
        >
          {heading.trim() || defaultHeading}
        </div>
      </EditableSlideText>

      <EditableSlideText
        fieldKey={`spotlight-${key}-body`}
        label={bodyLabel}
        value={body}
        multiline
        interactive={editCtx.interactive && Boolean(onChangeBody)}
        activeFieldKey={editCtx.activeFieldKey}
        onActivateField={editCtx.onActivateField}
        onChangeValue={onChangeBody}
        darkSurface={palette.isDark}
        style={{ flex: 1, minHeight: 0 }}
        inputStyle={{
          fontSize: Math.round(20 * scale),
          lineHeight: 1.38,
          fontWeight: 500,
        }}
      >
        <SlideBodyContent
          text={body}
          listStyle={key === 'summary' ? 'paragraphs' : listStyle}
          bulletColor={accentBarColor}
          accentTextColor={accentText}
          palette={palette}
          baseFontSize={Math.round(22 * scale)}
          maxItems={6}
          emptyLabel={placeholder}
        />
      </EditableSlideText>
    </div>
  );

  const cardsRow = (
    <div
      style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: showAlertCard
          ? 'repeat(3, minmax(0, 1fr))'
          : 'repeat(2, minmax(0, 1fr))',
        gap: 22,
        minHeight: 0,
      }}
    >
      {renderInfoCard(
        'summary',
        slide.summaryHeading,
        slide.summaryText,
        brand.primaryColor,
        'Summary Heading',
        'Summary Text',
        'Concept Overview',
        'Explain the big picture and defensive problem this solves.',
        onUpdate ? (v) => onUpdate({ ...slide, summaryHeading: v }) : undefined,
        onUpdate ? (v) => onUpdate({ ...slide, summaryText: v }) : undefined,
      )}
      {renderInfoCard(
        'keys',
        slide.keysHeading,
        slide.keysText,
        brand.accentColor,
        'Keys Heading',
        'Keys Text',
        'Landmarks & Rules',
        'Add key landmarks, depths, or assignment bullets.',
        onUpdate ? (v) => onUpdate({ ...slide, keysHeading: v }) : undefined,
        onUpdate ? (v) => onUpdate({ ...slide, keysText: v }) : undefined,
      )}
      {showAlertCard &&
        renderInfoCard(
          'alert',
          slide.alertHeading ?? '',
          slide.alertText ?? '',
          palette.isDark ? '#38BDF8' : '#0F766E',
          'Alerts Heading',
          'Alerts Text',
          'Alerts & Checks',
          'Add blitz checks, motion answers, or hash alerts.',
          onUpdate ? (v) => onUpdate({ ...slide, alertHeading: v }) : undefined,
          onUpdate ? (v) => onUpdate({ ...slide, alertText: v }) : undefined,
        )}
    </div>
  );

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={headerTitle}
        titleValue={slide.title || play?.metadata.name || ''}
        subtitle={headerSubtitle}
        subtitleValue={slide.subtitle || headerSubtitle}
        badgeText={slide.badge?.trim() || category || 'Spotlight'}
        badgeValue={slide.badge ?? (category || 'Spotlight')}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          padding: 32,
          minHeight: 0,
        }}
      >
        {diagramPos === 'bottom' ? (
          <>
            {cardsRow}
            {diagramPanel}
          </>
        ) : (
          <>
            {diagramPanel}
            {cardsRow}
          </>
        )}
      </div>
    </div>
  );
}

function DualDiagramNotesSlide({
  slide,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlideDualDiagramNotes;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlideDualDiagramNotes) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const listStyle = slide.style?.listStyle ?? 'bullets';
  const showBadge = slide.style?.showBadge !== false;
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const diagramsSide = slide.diagramsSide ?? 'left';
  const gridTemplateColumns = splitColumnsForRatio(slide.splitRatio, diagramsSide);
  const hasIntro = Boolean(slide.introText?.trim());
  const hasHighlight = Boolean(slide.highlightBox?.trim());

  const renderDiagramSlot = (
    slot: 'top' | 'bottom',
    playId: string,
    titleOverride: string | undefined,
    caption: string,
    fallbackLabel: string,
  ) => {
    const play = playId ? playsById[playId] : undefined;
    const thumbUrl = playId ? thumbnails[playId] : undefined;
    const displayedTitle = titleOverride?.trim() || play?.metadata.name || fallbackLabel;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel].filter(Boolean).join('  •  ')
      : '';

    return (
      <div
        style={{
          flex: 1,
          backgroundColor: palette.cardBg,
          borderRadius: 16,
          border: `2px solid ${palette.cardBorder}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
        }}
      >
        <div
          style={{
            backgroundColor: palette.cardSubBg,
            borderBottom: `1.5px solid ${palette.dividerColor}`,
            padding: '10px 18px',
            flexShrink: 0,
          }}
        >
          <EditableSlideText
            fieldKey={`dual-${slot}-title`}
            label={`${slot === 'top' ? 'Top' : 'Bottom'} Diagram Title`}
            value={displayedTitle}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={
              onUpdate
                ? (v) =>
                    onUpdate(
                      slot === 'top'
                        ? { ...slide, topTitleOverride: v }
                        : { ...slide, bottomTitleOverride: v },
                    )
                : undefined
            }
            darkSurface={palette.isDark}
            inputStyle={{
              fontFamily: 'var(--font-display)',
              fontSize: 25,
              fontWeight: 800,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 28,
                fontWeight: 800,
                color: palette.textPrimary,
                lineHeight: 1.05,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {displayedTitle}
            </div>
          </EditableSlideText>
        </div>

        <div
          style={{
            flex: 1,
            padding: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 0,
            backgroundColor: palette.cardBg,
          }}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={displayedTitle}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <span style={{ color: palette.placeholderText, fontSize: 20, fontWeight: 600 }}>
              {play ? 'No PNG Preview' : `Select ${fallbackLabel} in Inspector`}
            </span>
          )}
        </div>

        <div
          style={{
            backgroundColor: palette.cardSubBg,
            borderTop: `1px solid ${palette.dividerColor}`,
            padding: '8px 18px',
            flexShrink: 0,
          }}
        >
          <EditableSlideText
            fieldKey={`dual-${slot}-caption`}
            label={`${slot === 'top' ? 'Top' : 'Bottom'} Caption`}
            value={caption || defaultCaption}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={
              onUpdate
                ? (v) =>
                    onUpdate(
                      slot === 'top'
                        ? { ...slide, topCaption: v }
                        : { ...slide, bottomCaption: v },
                    )
                : undefined
            }
            darkSurface={palette.isDark}
            inputStyle={{ fontSize: 18, fontWeight: 600 }}
          >
            <div
              style={{
                fontSize: 18,
                fontWeight: 600,
                color: palette.textSecondary,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {caption.trim() || defaultCaption || '—'}
            </div>
          </EditableSlideText>
        </div>
      </div>
    );
  };

  const diagramsColumn = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: 0 }}>
      {renderDiagramSlot(
        'top',
        slide.topPlayId,
        slide.topTitleOverride,
        slide.topCaption,
        'Top Diagram',
      )}
      {renderDiagramSlot(
        'bottom',
        slide.bottomPlayId,
        slide.bottomTitleOverride,
        slide.bottomCaption,
        'Bottom Diagram',
      )}
    </div>
  );

  const notesColumn = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: 0 }}>
      <div
        style={{
          flex: 1,
          backgroundColor: palette.cardBg,
          borderRadius: 18,
          border: `2px solid ${palette.cardBorder}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
        }}
      >
        <div
          style={{
            backgroundColor: brand.primaryColor,
            color: primaryText,
            padding: '16px 26px',
            flexShrink: 0,
          }}
        >
          <EditableSlideText
            fieldKey="dual-notes-heading"
            label="Notes Heading"
            value={slide.notesHeading}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, notesHeading: v }) : undefined}
            darkSurface={primaryText !== '#0F172A'}
            inputStyle={{
              fontFamily: 'var(--font-display)',
              fontSize: 30,
              fontWeight: 800,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 32,
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              {slide.notesHeading.trim() || 'Concept Breakdown'}
            </div>
          </EditableSlideText>
        </div>

        <div
          style={{
            flex: 1,
            padding: '22px 28px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            overflow: 'hidden',
            minHeight: 0,
          }}
        >
          {hasIntro && (
            <div
              style={{
                paddingBottom: 14,
                borderBottom: `1.5px solid ${palette.dividerColor}`,
              }}
            >
              <EditableSlideText
                fieldKey="dual-intro"
                label="Intro Paragraph"
                value={slide.introText ?? ''}
                multiline
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, introText: v }) : undefined}
                darkSurface={palette.isDark}
                inputStyle={{ fontSize: Math.round(21 * scale), fontWeight: 500 }}
              >
                <div
                  style={{
                    fontSize: Math.round(22 * scale),
                    lineHeight: 1.38,
                    fontWeight: 500,
                    color: palette.textSecondary,
                  }}
                >
                  {slide.introText}
                </div>
              </EditableSlideText>
            </div>
          )}

          <EditableSlideText
            fieldKey="dual-body"
            label="Teaching Notes"
            value={slide.bodyText}
            multiline
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, bodyText: v }) : undefined}
            darkSurface={palette.isDark}
            style={{ flex: 1, minHeight: 0 }}
            inputStyle={{
              fontSize: Math.round(22 * scale),
              lineHeight: 1.4,
              fontWeight: 600,
            }}
          >
            <SlideBodyContent
              text={slide.bodyText}
              listStyle={listStyle}
              bulletColor={brand.accentColor}
              accentTextColor={accentText}
              palette={palette}
              baseFontSize={Math.round(24 * scale)}
              maxItems={9}
              emptyLabel="Explain how the two looks relate and what stays constant."
            />
          </EditableSlideText>
        </div>
      </div>

      {hasHighlight && (
        <div
          style={{
            backgroundColor: palette.cardBg,
            borderRadius: 16,
            borderTop: `2px solid ${palette.cardBorder}`,
            borderRight: `2px solid ${palette.cardBorder}`,
            borderBottom: `2px solid ${palette.cardBorder}`,
            borderLeft: `10px solid ${brand.accentColor}`,
            padding: '18px 24px',
            boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
          }}
        >
          <EditableSlideText
            fieldKey="dual-highlight-heading"
            label="Emphasis Heading"
            value={slide.highlightHeading ?? 'Coaching Emphasis'}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={
              onUpdate ? (v) => onUpdate({ ...slide, highlightHeading: v }) : undefined
            }
            darkSurface={palette.isDark}
            style={{ marginBottom: 4 }}
            inputStyle={{ fontSize: 16, fontWeight: 800 }}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: brand.accentColor,
              }}
            >
              {slide.highlightHeading?.trim() || 'Coaching Emphasis'}
            </div>
          </EditableSlideText>

          <EditableSlideText
            fieldKey="dual-highlight-box"
            label="Emphasis Box"
            value={slide.highlightBox ?? ''}
            multiline
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, highlightBox: v }) : undefined}
            darkSurface={palette.isDark}
            inputStyle={{ fontSize: Math.round(21 * scale), fontWeight: 600 }}
          >
            <div
              style={{
                fontSize: Math.round(22 * scale),
                lineHeight: 1.35,
                fontWeight: 600,
                color: palette.textPrimary,
              }}
            >
              {slide.highlightBox}
            </div>
          </EditableSlideText>
        </div>
      )}
    </div>
  );

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Dual Diagram Breakdown'}
        titleValue={slide.title}
        subtitle={slide.subtitle || 'Look vs. Adjustment'}
        subtitleValue={slide.subtitle}
        badgeText={slide.badge?.trim() || '2 Diag + Notes'}
        badgeValue={slide.badge ?? '2 Diag + Notes'}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns,
          gap: 28,
          padding: 32,
          minHeight: 0,
        }}
      >
        {diagramsSide === 'right' ? (
          <>
            {notesColumn}
            {diagramsColumn}
          </>
        ) : (
          <>
            {diagramsColumn}
            {notesColumn}
          </>
        )}
      </div>
    </div>
  );
}

function PlayCardSlide({
  slide,
  brand,
  brandLogoUrl,
  play,
  thumbnailUrl,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlidePlayCard;
  brand: BrandProfile;
  brandLogoUrl?: string;
  play?: PlayDocument;
  thumbnailUrl?: string;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlidePlayCard) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const showBadge = slide.style?.showBadge !== false;
  const displayTitle = getPlayCardTitle(slide, play);
  const accentText = getContrastTextColor(brand.accentColor);
  const primaryText = getContrastTextColor(brand.primaryColor);

  if (!play) {
    return (
      <div
        style={{
          width: LOGICAL_SLIDE_WIDTH,
          height: LOGICAL_SLIDE_HEIGHT,
          backgroundColor: palette.slideBg,
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <SlideHeaderBar
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          title={displayTitle}
          subtitle="Play reference not found in /plays/"
          badgeText="Missing Play"
          showBadge={showBadge}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
        />
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 64,
          }}
        >
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 20,
              border: `2px dashed ${palette.cardBorder}`,
              padding: '48px 64px',
              textAlign: 'center',
              color: palette.textSecondary,
              fontSize: 28,
              fontWeight: 600,
            }}
          >
            Play ID <code style={{ fontFamily: 'var(--font-mono)' }}>{slide.playId}</code> is no
            longer in the Master Library. Select another play in the Slide Inspector.
          </div>
        </div>
      </div>
    );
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

  const panelTitle =
    category === 'Run'
      ? 'Run Scheme & Option Keys'
      : category === 'Formation'
        ? 'Formation Alignment & Rules'
        : category === 'Motion'
          ? 'Motion Mechanics & Indicators'
          : category === 'Pass Protection'
            ? 'Protection Rules & Adjustments'
            : 'Protection & A.C.T.S. Eye-Fix';

  const panelBadge =
    category === 'Run'
      ? [
          getShortRunScheme(play.metadata.runScheme),
          play.metadata.protectionCall.trim() || null,
        ]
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
          : category === 'Pass Protection'
            ? play.metadata.protectionCall.trim() || play.metadata.protection
            : play.metadata.protectionCall.trim() || play.metadata.protection;

  const panelSubLeft =
    category === 'Run'
      ? `Scheme: ${play.metadata.runScheme ?? 'Run'}`
      : category === 'Formation'
        ? `Tags: ${play.metadata.formationTags?.join(', ') || '—'}`
        : category === 'Motion'
          ? `Motion: ${play.metadata.motionType ?? 'Motion'}`
          : category === 'Pass Protection'
            ? `Scheme: ${play.metadata.protection}`
            : `Protection: ${play.metadata.protection}`;

  const panelSubRight =
    category === 'Run'
      ? `Option: ${play.metadata.runOption ?? 'None (Base Run)'}`
      : category === 'Formation'
        ? `Structure: ${play.metadata.routeStructure}`
        : category === 'Motion'
          ? `Call: ${play.metadata.protectionCall.trim() || '—'}`
          : category === 'Pass Protection'
            ? `Call: ${play.metadata.protectionCall.trim() || '—'}`
            : `Read: ${play.metadata.readFilter}`;

  const detailRows: Array<{
    tag: string;
    label: string;
    value: string;
    highlight?: boolean;
  }> =
    category === 'Run'
      ? [
          { tag: 'AIM', label: 'Aiming Point', value: runDetails?.aimingPoint ?? '' },
          { tag: 'OL', label: 'Blocking Rule', value: runDetails?.blockingRule ?? '' },
          { tag: 'RB', label: 'RB Track', value: runDetails?.rbTrack ?? '' },
          {
            tag: 'KEY',
            label: 'Option / Read',
            value: runDetails?.readKey ?? '',
            highlight: hasOption,
          },
        ]
      : category === 'Formation'
        ? [
            { tag: 'STR', label: 'Strength Call', value: formationDetails?.strengthCall ?? '' },
            { tag: 'ALN', label: 'Alignment', value: formationDetails?.alignmentRules ?? '' },
            { tag: 'HSH', label: 'Hash Adjust', value: formationDetails?.hashAdjustments ?? '' },
            { tag: 'KEY', label: 'Stress / Key', value: formationDetails?.stressPoints ?? '' },
          ]
        : category === 'Motion'
          ? [
              { tag: 'WHO', label: 'Motion Player', value: motionDetails?.motionPlayer ?? '' },
              { tag: 'TIM', label: 'Timing Cue', value: motionDetails?.timingCue ?? '' },
              { tag: 'IND', label: 'Man / Zone', value: motionDetails?.manZoneTell ?? '' },
              { tag: 'GOAL', label: 'Leverage Goal', value: motionDetails?.leverageGoal ?? '' },
            ]
          : category === 'Pass Protection'
            ? [
                { tag: 'SLD', label: 'Slide Rule', value: protectionDetails?.slideDirection ?? '' },
                { tag: 'MAN', label: 'Man Side / RB', value: protectionDetails?.manSideRules ?? '' },
                { tag: 'HOT', label: 'Hot / Sight', value: protectionDetails?.hotSightRules ?? '' },
                { tag: 'ADJ', label: 'Blitz Adjust', value: protectionDetails?.blitzAdjustments ?? '' },
              ]
            : [
                { tag: 'A', label: 'Advantage', value: play.metadata.acts.advantage },
                { tag: 'C', label: 'Concept', value: play.metadata.acts.concept },
                { tag: 'T', label: '3rd Fix', value: play.metadata.acts.thirdFix },
                { tag: 'S', label: 'Scramble', value: play.metadata.acts.scramble },
              ];

  const isTaggedLayout = category !== 'Pass';
  const displayedBadge = slide.badgeOverride?.trim() || `${category} · ${play.metadata.personnel}`;
  const displayedSubtitle = slide.subtitleOverride?.trim() || metaLine;
  const displayedPanelTitle = slide.panelTitleOverride?.trim() || panelTitle;
  const displayedPanelBadge = slide.panelBadgeOverride?.trim() || panelBadge;
  const displayedCoachingText =
    slide.coachingPointsOverride !== undefined &&
    slide.coachingPointsOverride.trim() !== ''
      ? slide.coachingPointsOverride
      : play.metadata.coachingPoints;

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={displayTitle}
        titleValue={displayTitle}
        subtitle={displayedSubtitle}
        subtitleValue={displayedSubtitle}
        badgeText={displayedBadge}
        badgeValue={displayedBadge}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, titleOverride: v }) : undefined}
        onChangeSubtitle={
          onUpdate ? (v) => onUpdate({ ...slide, subtitleOverride: v }) : undefined
        }
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badgeOverride: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '1.62fr 1fr',
          gap: 28,
          padding: 32,
          minHeight: 0,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: 0 }}>
          <div
            style={{
              flex: 1,
              backgroundColor: palette.cardBg,
              borderRadius: 18,
              border: `2px solid ${palette.cardBorder}`,
              padding: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
            }}
          >
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={displayTitle}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              <div style={{ color: palette.placeholderText, fontSize: 28, fontWeight: 600 }}>
                No diagram PNG rendered yet — save play in Editor
              </div>
            )}
          </div>

          {displayedCoachingText.trim() && (
            <div
              style={{
                backgroundColor: palette.cardBg,
                borderRadius: 14,
                borderLeft: `8px solid ${brand.accentColor}`,
                borderTop: `1px solid ${palette.cardBorder}`,
                borderRight: `1px solid ${palette.cardBorder}`,
                borderBottom: `1px solid ${palette.cardBorder}`,
                padding: '14px 22px',
              }}
            >
              <EditableSlideText
                fieldKey="play-cp-heading"
                label="Coaching Points Heading"
                value={slide.coachingPointsHeading?.trim() || 'Coaching Points'}
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={
                  onUpdate ? (v) => onUpdate({ ...slide, coachingPointsHeading: v }) : undefined
                }
                darkSurface={palette.isDark}
                style={{ marginBottom: 4 }}
                inputStyle={{ fontSize: 16, fontWeight: 800 }}
              >
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: brand.accentColor,
                  }}
                >
                  {slide.coachingPointsHeading?.trim() || 'Coaching Points'}
                </div>
              </EditableSlideText>

              <EditableSlideText
                fieldKey="play-cp-override"
                label="Coaching Points Override"
                value={displayedCoachingText}
                multiline
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={
                  onUpdate ? (v) => onUpdate({ ...slide, coachingPointsOverride: v }) : undefined
                }
                darkSurface={palette.isDark}
                inputStyle={{ fontSize: 20, lineHeight: 1.35, fontWeight: 500 }}
              >
                <div
                  style={{
                    fontSize: 21,
                    lineHeight: 1.35,
                    fontWeight: 500,
                    color: palette.textPrimary,
                  }}
                >
                  {displayedCoachingText}
                </div>
              </EditableSlideText>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: 0 }}>
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 18,
              border: `2px solid ${palette.cardBorder}`,
              overflow: 'hidden',
              boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
            }}
          >
            <div
              style={{
                backgroundColor: brand.primaryColor,
                color: primaryText,
                padding: '12px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <EditableSlideText
                fieldKey="play-panel-title"
                label="Top Panel Title"
                value={displayedPanelTitle}
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={
                  onUpdate ? (v) => onUpdate({ ...slide, panelTitleOverride: v }) : undefined
                }
                darkSurface={primaryText !== '#0F172A'}
                style={{ minWidth: 0, flex: 1 }}
                inputStyle={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 24,
                  fontWeight: 700,
                }}
              >
                <span
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 26,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  {displayedPanelTitle}
                </span>
              </EditableSlideText>

              <EditableSlideText
                fieldKey="play-panel-badge"
                label="Panel Badge"
                value={displayedPanelBadge}
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={
                  onUpdate ? (v) => onUpdate({ ...slide, panelBadgeOverride: v }) : undefined
                }
                darkSurface={accentText !== '#0F172A'}
                style={{ flexShrink: 0 }}
                inputStyle={{ fontSize: 17, fontWeight: 700, minWidth: 120 }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    backgroundColor: brand.accentColor,
                    color: accentText,
                    borderRadius: 8,
                    padding: '4px 14px',
                    fontSize: 18,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {displayedPanelBadge}
                </span>
              </EditableSlideText>
            </div>

            <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  fontSize: 18,
                  color: palette.textSecondary,
                  borderBottom: `1px solid ${palette.dividerColor}`,
                  paddingBottom: 8,
                  fontWeight: 600,
                }}
              >
                <span>{panelSubLeft}</span>
                <span>{panelSubRight}</span>
              </div>

              {detailRows.map((item) => (
                <div
                  key={item.tag}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: isTaggedLayout
                      ? '64px 135px 1fr'
                      : '40px 115px 1fr',
                    alignItems: 'center',
                    gap: 10,
                    backgroundColor: palette.cardSubBg,
                    borderRadius: 10,
                    padding: '8px 12px',
                    border: `1px solid ${palette.dividerColor}`,
                  }}
                >
                  <span
                    style={{
                      width: isTaggedLayout ? undefined : 34,
                      height: 34,
                      borderRadius: 8,
                      backgroundColor:
                        isRun && item.highlight ? '#0F766E' : brand.accentColor,
                      color: isRun && item.highlight ? '#FFFFFF' : accentText,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'var(--font-display)',
                      fontSize: isTaggedLayout ? 19 : 22,
                      fontWeight: 800,
                      letterSpacing: '0.04em',
                    }}
                  >
                    {item.tag}
                  </span>
                  <span
                    style={{
                      fontSize: isTaggedLayout ? 16 : 17,
                      fontWeight: 700,
                      color: palette.textSecondary,
                      textTransform: 'uppercase',
                    }}
                  >
                    {item.label}
                  </span>
                  <span style={{ fontSize: 19, fontWeight: 600, color: palette.textPrimary }}>
                    {item.value.trim() || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              flex: 1,
              backgroundColor: palette.cardBg,
              borderRadius: 18,
              border: `2px solid ${palette.cardBorder}`,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
            }}
          >
            <div
              style={{
                backgroundColor: brand.primaryColor,
                color: primaryText,
                padding: '12px 22px',
              }}
            >
              <EditableSlideText
                fieldKey="play-assignments-heading"
                label="Assignments Heading"
                value={slide.assignmentsHeading?.trim() || 'Positional Assignments'}
                interactive={editCtx.interactive && Boolean(onUpdate)}
                activeFieldKey={editCtx.activeFieldKey}
                onActivateField={editCtx.onActivateField}
                onChangeValue={
                  onUpdate ? (v) => onUpdate({ ...slide, assignmentsHeading: v }) : undefined
                }
                darkSurface={primaryText !== '#0F172A'}
                inputStyle={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 24,
                  fontWeight: 700,
                }}
              >
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 26,
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    textTransform: 'uppercase',
                  }}
                >
                  {slide.assignmentsHeading?.trim() || 'Positional Assignments'}
                </div>
              </EditableSlideText>
            </div>

            <div
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '8px 18px 12px',
              }}
            >
              {ASSIGNMENT_ROWS.map((row, idx) => (
                <div
                  key={row.key}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '90px 1fr',
                    alignItems: 'center',
                    gap: 12,
                    padding: '9px 8px',
                    borderBottom:
                      idx < ASSIGNMENT_ROWS.length - 1
                        ? `1px solid ${palette.dividerColor}`
                        : 'none',
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 19,
                      fontWeight: 700,
                      color: brand.accentColor,
                    }}
                  >
                    {resolveAssignmentRoleLabel(row.key, play.canvas.offense, row.label, {
                      uppercase: true,
                    })}
                  </span>
                  <span
                    style={{
                      fontSize: 20,
                      fontWeight: 600,
                      color: palette.textPrimary,
                      lineHeight: 1.25,
                    }}
                  >
                    {play.metadata.assignments[row.key].trim() || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlayComparisonSlide({
  slide,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlidePlayComparison;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlidePlayComparison) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const scale = getSlideTextScaleMultiplier(slide.style?.textScale);
  const showBadge = slide.style?.showBadge !== false;
  const accentText = getContrastTextColor(brand.accentColor);
  const hasNotes = Boolean(slide.comparisonNotes.trim());

  const renderSlot = (
    side: 'left' | 'right',
    playId: string,
    caption: string,
    slotLabel: string,
    titleOverride?: string,
    badgeOverride?: string,
  ) => {
    const play = playId ? playsById[playId] : undefined;
    const thumbUrl = playId ? thumbnails[playId] : undefined;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const displayedTitle = titleOverride?.trim() || play?.metadata.name || slotLabel;
    const slotBadgeText = badgeOverride?.trim() || cat;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel]
          .filter(Boolean)
          .join('  •  ')
      : '';

    return (
      <div
        style={{
          backgroundColor: palette.cardBg,
          borderRadius: 18,
          border: `2px solid ${palette.cardBorder}`,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '14px 22px',
            backgroundColor: palette.cardSubBg,
            borderBottom: `2px solid ${palette.dividerColor}`,
            flexShrink: 0,
          }}
        >
          <EditableSlideText
            fieldKey={`cmp-${side}-title`}
            label={`${side === 'left' ? 'Left' : 'Right'} Title`}
            value={displayedTitle}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={
              onUpdate
                ? (v) =>
                    onUpdate(
                      side === 'left'
                        ? { ...slide, leftTitleOverride: v }
                        : { ...slide, rightTitleOverride: v },
                    )
                : undefined
            }
            darkSurface={palette.isDark}
            style={{ minWidth: 0, flex: 1 }}
            inputStyle={{
              fontFamily: 'var(--font-display)',
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 32,
                fontWeight: 800,
                color: palette.textPrimary,
                lineHeight: 1.05,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {displayedTitle}
            </div>
          </EditableSlideText>

          {slotBadgeText && (
            <EditableSlideText
              fieldKey={`cmp-${side}-badge`}
              label={`${side === 'left' ? 'Left' : 'Right'} Badge`}
              value={slotBadgeText}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={
                onUpdate
                  ? (v) =>
                      onUpdate(
                        side === 'left'
                          ? { ...slide, leftBadgeOverride: v }
                          : { ...slide, rightBadgeOverride: v },
                      )
                  : undefined
              }
              darkSurface={accentText !== '#0F172A'}
              style={{ flexShrink: 0 }}
              inputStyle={{ fontSize: 15, fontWeight: 800, width: 120 }}
            >
              <span
                style={{
                  display: 'inline-block',
                  backgroundColor: brand.accentColor,
                  color: accentText,
                  borderRadius: 8,
                  padding: '5px 14px',
                  fontSize: 15,
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                {slotBadgeText}
              </span>
            </EditableSlideText>
          )}
        </div>

        <div
          style={{
            flex: 1,
            padding: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 0,
            backgroundColor: palette.cardBg,
          }}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={play?.metadata.name ?? slotLabel}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <span style={{ color: palette.placeholderText, fontSize: 22, fontWeight: 600 }}>
              {play ? 'No PNG Preview' : `Select ${slotLabel} in Inspector`}
            </span>
          )}
        </div>

        <div
          style={{
            padding: '12px 22px',
            backgroundColor: palette.cardSubBg,
            borderTop: `1px solid ${palette.dividerColor}`,
            minHeight: 54,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <EditableSlideText
            fieldKey={`cmp-${side}-caption`}
            label={`${side === 'left' ? 'Left' : 'Right'} Caption`}
            value={caption || defaultCaption}
            interactive={editCtx.interactive && Boolean(onUpdate)}
            activeFieldKey={editCtx.activeFieldKey}
            onActivateField={editCtx.onActivateField}
            onChangeValue={
              onUpdate
                ? (v) =>
                    onUpdate(
                      side === 'left'
                        ? { ...slide, leftCaption: v }
                        : { ...slide, rightCaption: v },
                    )
                : undefined
            }
            darkSurface={palette.isDark}
            style={{ width: '100%' }}
            inputStyle={{ fontSize: Math.round(19 * scale), fontWeight: 600 }}
          >
            <div
              style={{
                fontSize: Math.round(20 * scale),
                fontWeight: 600,
                color: palette.textSecondary,
              }}
            >
              {caption.trim() || defaultCaption || '—'}
            </div>
          </EditableSlideText>
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Comparison'}
        titleValue={slide.title}
        subtitle={slide.subtitle || 'Base vs. Adjustment'}
        subtitleValue={slide.subtitle}
        badgeText={slide.badge?.trim() || 'Comparison'}
        badgeValue={slide.badge ?? 'Comparison'}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          padding: 32,
          minHeight: 0,
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 26,
            minHeight: 0,
          }}
        >
          {renderSlot(
            'left',
            slide.leftPlayId,
            slide.leftCaption,
            'Left Diagram',
            slide.leftTitleOverride,
            slide.leftBadgeOverride,
          )}
          {renderSlot(
            'right',
            slide.rightPlayId,
            slide.rightCaption,
            'Right Diagram',
            slide.rightTitleOverride,
            slide.rightBadgeOverride,
          )}
        </div>

        {hasNotes && (
          <div
            style={{
              backgroundColor: palette.cardBg,
              borderRadius: 16,
              borderTop: `2px solid ${palette.cardBorder}`,
              borderRight: `2px solid ${palette.cardBorder}`,
              borderBottom: `2px solid ${palette.cardBorder}`,
              borderLeft: `10px solid ${brand.accentColor}`,
              padding: '16px 26px',
              boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
            }}
          >
            <EditableSlideText
              fieldKey="cmp-notes-heading"
              label="Notes Heading"
              value={slide.notesHeading?.trim() || 'Key Differences & Coaching Notes'}
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={onUpdate ? (v) => onUpdate({ ...slide, notesHeading: v }) : undefined}
              darkSurface={palette.isDark}
              style={{ marginBottom: 4 }}
              inputStyle={{ fontSize: 16, fontWeight: 800 }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: brand.accentColor,
                }}
              >
                {slide.notesHeading?.trim() || 'Key Differences & Coaching Notes'}
              </div>
            </EditableSlideText>

            <EditableSlideText
              fieldKey="cmp-notes-body"
              label="Comparison Notes"
              value={slide.comparisonNotes}
              multiline
              interactive={editCtx.interactive && Boolean(onUpdate)}
              activeFieldKey={editCtx.activeFieldKey}
              onActivateField={editCtx.onActivateField}
              onChangeValue={
                onUpdate ? (v) => onUpdate({ ...slide, comparisonNotes: v }) : undefined
              }
              darkSurface={palette.isDark}
              inputStyle={{ fontSize: Math.round(21 * scale), fontWeight: 600 }}
            >
              <div
                style={{
                  fontSize: Math.round(22 * scale),
                  lineHeight: 1.35,
                  fontWeight: 600,
                  color: palette.textPrimary,
                }}
              >
                {slide.comparisonNotes}
              </div>
            </EditableSlideText>
          </div>
        )}
      </div>
    </div>
  );
}

function PlayGridSlide({
  slide,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  slideNumber,
  totalSlides,
  editCtx,
  onUpdate,
}: {
  slide: InstallSlidePlayGrid;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
  editCtx: InlineEditContext;
  onUpdate?: (next: InstallSlidePlayGrid) => void;
}) {
  const palette = resolveSlideSurfacePalette(brand, slide.style?.themeVariant);
  const showBadge = slide.style?.showBadge !== false;
  const capacity = getGridSlotCapacity(slide.gridLayout);
  const columns = slide.gridLayout === '3x2' ? 3 : 2;
  const slots = Array.from({ length: capacity }, (_, i) => slide.playIds[i]);
  const accentText = getContrastTextColor(brand.accentColor);

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: palette.slideBg,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Overview'}
        titleValue={slide.title}
        subtitle={
          slide.subtitle?.trim() ||
          `${slide.gridLayout === '3x2' ? '3×2' : '2×2'} Multi-Play Install Summary`
        }
        subtitleValue={slide.subtitle ?? ''}
        badgeText={
          slide.badge?.trim() || (slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid')
        }
        badgeValue={slide.badge ?? (slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid')}
        showBadge={showBadge}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
        editCtx={editCtx}
        onChangeTitle={onUpdate ? (v) => onUpdate({ ...slide, title: v }) : undefined}
        onChangeSubtitle={onUpdate ? (v) => onUpdate({ ...slide, subtitle: v }) : undefined}
        onChangeBadge={onUpdate ? (v) => onUpdate({ ...slide, badge: v }) : undefined}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: 'repeat(2, minmax(0, 1fr))',
          gap: 24,
          padding: 28,
          minHeight: 0,
        }}
      >
        {slots.map((playId, index) => {
          const play = playId ? playsById[playId] : undefined;
          const thumbUrl = playId ? thumbnails[playId] : undefined;

          if (!play) {
            return (
              <div
                key={`empty-${index}`}
                style={{
                  backgroundColor: palette.emptySlotBg,
                  borderRadius: 16,
                  border: `2px dashed ${palette.cardBorder}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: palette.placeholderText,
                  fontSize: 22,
                  fontWeight: 600,
                }}
              >
                Empty Slot #{index + 1}
              </div>
            );
          }

          const cardBadge = slide.cardBadgeOverrides?.[play.id]?.trim() || play.metadata.personnel;

          return (
            <div
              key={`${play.id}-${index}`}
              style={{
                backgroundColor: palette.cardBg,
                borderRadius: 16,
                border: `2px solid ${palette.cardBorder}`,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 18px',
                  borderBottom: `1px solid ${palette.dividerColor}`,
                  backgroundColor: palette.cardSubBg,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 28,
                      fontWeight: 800,
                      color: palette.textPrimary,
                      lineHeight: 1.05,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {play.metadata.name}
                  </div>
                  <div
                    style={{
                      fontSize: 15,
                      fontWeight: 600,
                      color: palette.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {(() => {
                      const cat = getPlayCategory(play.metadata);
                      if (cat === 'Run') {
                        return `${play.metadata.formationName} · ${getShortRunScheme(play.metadata.runScheme)}${isRunOptionPlay(play.metadata.runOption) ? ` · ${play.metadata.runOption}` : ''}`;
                      }
                      if (cat === 'Formation') {
                        const tagSummary =
                          play.metadata.formationTags?.slice(0, 2).join(', ') ||
                          play.metadata.formationName;
                        return `Formation · ${tagSummary} · ${play.metadata.routeStructure}`;
                      }
                      if (cat === 'Motion') {
                        return `Motion · ${getShortMotionType(play.metadata.motionType)}`;
                      }
                      if (cat === 'Pass Protection') {
                        return `Protection · ${play.metadata.protection}${play.metadata.protectionCall ? ` · ${play.metadata.protectionCall}` : ''}`;
                      }
                      return `${play.metadata.formationName} · ${play.metadata.tempoBucket} · ${play.metadata.protection}`;
                    })()}
                  </div>
                </div>

                <EditableSlideText
                  fieldKey={`grid-badge-${play.id}`}
                  label={`${play.metadata.name} Badge`}
                  value={cardBadge}
                  interactive={editCtx.interactive && Boolean(onUpdate)}
                  activeFieldKey={editCtx.activeFieldKey}
                  onActivateField={editCtx.onActivateField}
                  onChangeValue={
                    onUpdate
                      ? (v) =>
                          onUpdate({
                            ...slide,
                            cardBadgeOverrides: {
                              ...(slide.cardBadgeOverrides ?? {}),
                              [play.id]: v,
                            },
                          })
                      : undefined
                  }
                  darkSurface={accentText !== '#0F172A'}
                  style={{ flexShrink: 0 }}
                  inputStyle={{ fontSize: 14, fontWeight: 800, width: 100 }}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      backgroundColor: brand.accentColor,
                      color: accentText,
                      borderRadius: 8,
                      padding: '4px 12px',
                      fontSize: 14,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {cardBadge}
                  </span>
                </EditableSlideText>
              </div>

              <div
                style={{
                  flex: 1,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: 0,
                  backgroundColor: palette.cardBg,
                }}
              >
                {thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={play.metadata.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ color: palette.placeholderText, fontSize: 18, fontWeight: 600 }}>
                    No PNG Preview
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const ROOT_WRAPPER_STYLE: CSSProperties = {
  width: LOGICAL_SLIDE_WIDTH,
  height: LOGICAL_SLIDE_HEIGHT,
  position: 'relative',
};

export function SlideRenderer({
  slide,
  manifest,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  slideNumber,
  totalSlides,
  interactive = false,
  onUpdateSlide,
}: SlideRendererProps) {
  const [activeEdit, setActiveEdit] = useState<{ slideId: string; key: string } | null>(null);
  const canEdit = interactive && Boolean(onUpdateSlide);
  const activeFieldKey = canEdit && activeEdit?.slideId === slide.id ? activeEdit.key : null;

  const editCtx: InlineEditContext = {
    interactive: canEdit,
    activeFieldKey,
    onActivateField: (key) => {
      if (!key) {
        setActiveEdit(null);
      } else {
        setActiveEdit({ slideId: slide.id, key });
      }
    },
  };

  let content = null;
  switch (slide.type) {
    case 'cover':
      content = (
        <CoverSlide
          slide={slide}
          manifest={manifest}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'section-divider':
      content = (
        <SectionDividerSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'concept-intro':
      content = (
        <ConceptIntroSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'two-column-notes':
      content = (
        <TwoColumnNotesSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'three-column-cards':
      content = (
        <ThreeColumnCardsSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'agenda-checklist':
      content = (
        <AgendaChecklistSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'diagram-notes':
      content = (
        <DiagramNotesSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          play={playsById[slide.playId]}
          thumbnailUrl={thumbnails[slide.playId]}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'diagram-spotlight':
      content = (
        <DiagramSpotlightSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          play={playsById[slide.playId]}
          thumbnailUrl={thumbnails[slide.playId]}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'dual-diagram-notes':
      content = (
        <DualDiagramNotesSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          playsById={playsById}
          thumbnails={thumbnails}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'play-card':
      content = (
        <PlayCardSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          play={playsById[slide.playId]}
          thumbnailUrl={thumbnails[slide.playId]}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'play-comparison':
      content = (
        <PlayComparisonSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          playsById={playsById}
          thumbnails={thumbnails}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
    case 'play-grid':
      content = (
        <PlayGridSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          playsById={playsById}
          thumbnails={thumbnails}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
          editCtx={editCtx}
          onUpdate={onUpdateSlide}
        />
      );
      break;
  }

  return (
    <div
      style={ROOT_WRAPPER_STYLE}
      onClick={() => {
        if (canEdit && activeFieldKey) {
          setActiveEdit(null);
        }
      }}
    >
      {content}
    </div>
  );
}
