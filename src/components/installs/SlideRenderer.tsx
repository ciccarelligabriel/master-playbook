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
  parseSlideTextLines,
} from '../../utils/installDeck';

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

function BrandShieldMonogram({
  name,
  accentColor,
  size = 96,
}: {
  name: string;
  accentColor: string;
  size?: number;
}) {
  const initials = name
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
      }}
    >
      {initials}
    </div>
  );
}

function CoverSlide({
  slide,
  manifest,
  brand,
  brandLogoUrl,
}: {
  slide: InstallSlideCover;
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
}) {
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const isLightPrimary = primaryText === '#0F172A';

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.primaryColor,
        color: primaryText,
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

      {/* Top Row: Brand Crest + Name + Level Badge */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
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
            <div
              style={{
                fontSize: 22,
                fontWeight: 600,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                opacity: 0.72,
                marginTop: 6,
              }}
            >
              {slide.headerTagline?.trim() || 'Canadian 12-Man Football Playbook'}
            </div>
          </div>
        </div>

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
        <h1
          style={{
            margin: 0,
            fontFamily: 'var(--font-display)',
            fontSize: 124,
            lineHeight: 0.96,
            fontWeight: 800,
            letterSpacing: '0.02em',
            textTransform: 'uppercase',
          }}
        >
          {slide.title || manifest.title}
        </h1>
        {slide.subtitle && (
          <p
            style={{
              margin: '28px 0 0 0',
              fontSize: 38,
              fontWeight: 500,
              opacity: 0.86,
              maxWidth: 1220,
              lineHeight: 1.35,
            }}
          >
            {slide.subtitle}
          </p>
        )}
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
        <span>{slide.footerLeft?.trim() || manifest.title}</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>
          {slide.footerRight?.trim() || manifest.seasonDate || 'Season Install'}
        </span>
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
}: {
  slide: InstallSlideSectionDivider;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
}) {
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const isLightPrimary = primaryText === '#0F172A';

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.primaryColor,
        color: primaryText,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '64px 96px',
      }}
    >
      {/* Left vertical accent stripe & bottom full-width banner strip */}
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
        <div
          style={{
            alignSelf: 'flex-start',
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
        <h2
          style={{
            margin: 0,
            fontFamily: 'var(--font-display)',
            fontSize: 136,
            lineHeight: 0.95,
            fontWeight: 800,
            letterSpacing: '0.03em',
            textTransform: 'uppercase',
            maxWidth: 1600,
          }}
        >
          {slide.title || 'Section Title'}
        </h2>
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
          <span
            style={{
              fontSize: 42,
              fontWeight: 600,
              opacity: 0.9,
              letterSpacing: '0.02em',
            }}
          >
            {slide.subtitle || 'Concept Bucket & Protection'}
          </span>
        </div>
      </div>

      <div style={{ height: 12 }} />
    </div>
  );
}

function SlideHeaderBar({
  brand,
  brandLogoUrl,
  title,
  subtitle,
  badgeText,
  slideNumber,
  totalSlides,
}: {
  brand: BrandProfile;
  brandLogoUrl?: string;
  title: string;
  subtitle: string;
  badgeText?: string;
  slideNumber: number;
  totalSlides: number;
}) {
  const headerText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);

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
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, minWidth: 0 }}>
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
        <div style={{ minWidth: 0 }}>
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
              maxWidth: 1120,
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 22,
              fontWeight: 600,
              opacity: 0.85,
              marginTop: 6,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: 1120,
            }}
          >
            {subtitle}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexShrink: 0 }}>
        {badgeText && (
          <span
            style={{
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

function PlayCardSlide({
  slide,
  brand,
  brandLogoUrl,
  play,
  thumbnailUrl,
  slideNumber,
  totalSlides,
}: {
  slide: InstallSlidePlayCard;
  brand: BrandProfile;
  brandLogoUrl?: string;
  play?: PlayDocument;
  thumbnailUrl?: string;
  slideNumber: number;
  totalSlides: number;
}) {
  const displayTitle = getPlayCardTitle(slide, play);
  const accentText = getContrastTextColor(brand.accentColor);
  const primaryText = getContrastTextColor(brand.primaryColor);

  if (!play) {
    return (
      <div
        style={{
          width: LOGICAL_SLIDE_WIDTH,
          height: LOGICAL_SLIDE_HEIGHT,
          backgroundColor: brand.slideBgColor,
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
          slideNumber={slideNumber}
          totalSlides={totalSlides}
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
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              border: '2px dashed #CBD5E1',
              padding: '48px 64px',
              textAlign: 'center',
              color: '#475569',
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

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.slideBgColor,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={displayTitle}
        subtitle={slide.subtitleOverride?.trim() || metaLine}
        badgeText={slide.badgeOverride?.trim() || `${category} · ${play.metadata.personnel}`}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
      />

      {/* Main 2-Column Content */}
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
        {/* Left: Large Diagram PNG + Coaching Notes */}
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
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              border: '2px solid #CBD5E1',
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
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                }}
              />
            ) : (
              <div style={{ color: '#64748B', fontSize: 28, fontWeight: 600 }}>
                No diagram PNG rendered yet — save play in Editor
              </div>
            )}
          </div>

          {((slide.coachingPointsOverride !== undefined &&
            slide.coachingPointsOverride.trim() !== '') ||
            play.metadata.coachingPoints.trim()) && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 14,
                borderLeft: `8px solid ${brand.accentColor}`,
                borderTop: '1px solid #CBD5E1',
                borderRight: '1px solid #CBD5E1',
                borderBottom: '1px solid #CBD5E1',
                padding: '14px 22px',
                color: '#0F172A',
              }}
            >
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  color: brand.accentColor,
                  marginBottom: 4,
                }}
              >
                {slide.coachingPointsHeading?.trim() || 'Coaching Points'}
              </div>
              <div
                style={{
                  fontSize: 21,
                  lineHeight: 1.35,
                  fontWeight: 500,
                  color: '#1E293B',
                }}
              >
                {slide.coachingPointsOverride !== undefined &&
                slide.coachingPointsOverride.trim() !== ''
                  ? slide.coachingPointsOverride
                  : play.metadata.coachingPoints}
              </div>
            </div>
          )}
        </div>

        {/* Right: Protection + A.C.T.S. Eye-Fix + Assignments Table */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            minHeight: 0,
          }}
        >
          {/* Protection & A.C.T.S. (Pass) OR Run Scheme & Option Keys (Run) */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              border: '2px solid #CBD5E1',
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
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 26,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                }}
              >
                {slide.panelTitleOverride?.trim() || panelTitle}
              </span>
              <span
                style={{
                  backgroundColor: brand.accentColor,
                  color: accentText,
                  borderRadius: 8,
                  padding: '4px 14px',
                  fontSize: 18,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {slide.panelBadgeOverride?.trim() || panelBadge}
              </span>
            </div>

            <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 12,
                  fontSize: 18,
                  color: '#334155',
                  borderBottom: '1px solid #E2E8F0',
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
                    backgroundColor: '#F8FAFC',
                    borderRadius: 10,
                    padding: '8px 12px',
                    border: '1px solid #E2E8F0',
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
                      color: '#334155',
                      textTransform: 'uppercase',
                    }}
                  >
                    {item.label}
                  </span>
                  <span style={{ fontSize: 19, fontWeight: 600, color: '#0F172A' }}>
                    {item.value.trim() || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Positional Assignments Table */}
          <div
            style={{
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              border: '2px solid #CBD5E1',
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
                fontFamily: 'var(--font-display)',
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
              }}
            >
              {slide.assignmentsHeading?.trim() || 'Positional Assignments'}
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
                      idx < ASSIGNMENT_ROWS.length - 1 ? '1px solid #E2E8F0' : 'none',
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
                      color: '#0F172A',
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

function PlayGridSlide({
  slide,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  slideNumber,
  totalSlides,
}: {
  slide: InstallSlidePlayGrid;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
}) {
  const capacity = getGridSlotCapacity(slide.gridLayout);
  const columns = slide.gridLayout === '3x2' ? 3 : 2;
  const slots = Array.from({ length: capacity }, (_, i) => slide.playIds[i]);
  const accentText = getContrastTextColor(brand.accentColor);

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.slideBgColor,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Overview'}
        subtitle={
          slide.subtitle?.trim() ||
          `${slide.gridLayout === '3x2' ? '3×2' : '2×2'} Multi-Play Install Summary`
        }
        badgeText={
          slide.badge?.trim() || (slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid')
        }
        slideNumber={slideNumber}
        totalSlides={totalSlides}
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
                  backgroundColor: 'rgba(255,255,255,0.65)',
                  borderRadius: 16,
                  border: '2px dashed #CBD5E1',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#64748B',
                  fontSize: 22,
                  fontWeight: 600,
                }}
              >
                Empty Slot #{index + 1}
              </div>
            );
          }

          return (
            <div
              key={`${play.id}-${index}`}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 16,
                border: '2px solid #CBD5E1',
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
                  borderBottom: '1px solid #E2E8F0',
                  backgroundColor: '#F8FAFC',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 28,
                      fontWeight: 800,
                      color: '#0F172A',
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
                      color: '#475569',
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
                <span
                  style={{
                    flexShrink: 0,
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
                  {slide.cardBadgeOverrides?.[play.id]?.trim() || play.metadata.personnel}
                </span>
              </div>

              <div
                style={{
                  flex: 1,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: 0,
                  backgroundColor: '#FFFFFF',
                }}
              >
                {thumbUrl ? (
                  <img
                    src={thumbUrl}
                    alt={play.metadata.name}
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <span style={{ color: '#94A3B8', fontSize: 18, fontWeight: 600 }}>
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

function ConceptIntroSlide({
  slide,
  brand,
  brandLogoUrl,
  slideNumber,
  totalSlides,
}: {
  slide: InstallSlideConceptIntro;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
}) {
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const bullets = slide.bulletPoints
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 6);
  const hasCallout = Boolean(slide.calloutTitle?.trim() || slide.calloutBody?.trim());
  const useTwoCols = bullets.length >= 4;

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.slideBgColor,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Introduction'}
        subtitle={slide.subtitle || 'Install Foundation & Key Rules'}
        badgeText={slide.badge?.trim() || 'Concept Intro'}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 28,
          padding: '38px 48px',
          minHeight: 0,
        }}
      >
        {/* Overview Card */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 18,
            borderTop: '2px solid #CBD5E1',
            borderRight: '2px solid #CBD5E1',
            borderBottom: '2px solid #CBD5E1',
            borderLeft: `12px solid ${brand.accentColor}`,
            padding: '26px 36px',
            boxShadow: '0 4px 16px rgba(15,23,42,0.06)',
          }}
        >
          <div
            style={{
              fontSize: 17,
              fontWeight: 800,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: brand.accentColor,
              marginBottom: 10,
            }}
          >
            {slide.overviewHeading?.trim() || 'Overview'}
          </div>
          <div
            style={{
              fontSize: 28,
              lineHeight: 1.4,
              fontWeight: 600,
              color: '#0F172A',
              whiteSpace: 'pre-wrap',
            }}
          >
            {slide.overview.trim() ||
              'Add an overview paragraph in the Slide Inspector to introduce this concept.'}
          </div>
        </div>

        {/* Key Points Cards */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: useTwoCols ? 'repeat(2, minmax(0, 1fr))' : '1fr',
            gap: 18,
            alignContent: 'start',
            minHeight: 0,
          }}
        >
          {bullets.length === 0 ? (
            <div
              style={{
                backgroundColor: 'rgba(255,255,255,0.7)',
                borderRadius: 16,
                border: '2px dashed #CBD5E1',
                padding: '32px 36px',
                color: '#64748B',
                fontSize: 24,
                fontWeight: 600,
              }}
            >
              Add key bullet points (one per line) in the Slide Inspector.
            </div>
          ) : (
            bullets.map((point, idx) => (
              <div
                key={`${idx}-${point.slice(0, 12)}`}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  border: '2px solid #E2E8F0',
                  padding: useTwoCols ? '20px 26px' : '24px 30px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 20,
                  boxShadow: '0 2px 10px rgba(15,23,42,0.04)',
                }}
              >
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
                <span
                  style={{
                    fontSize: useTwoCols ? 23 : 27,
                    lineHeight: 1.35,
                    fontWeight: 600,
                    color: '#1E293B',
                    paddingTop: 4,
                  }}
                >
                  {point}
                </span>
              </div>
            ))
          )}
        </div>

        {/* Optional Coach Callout Bar */}
        {hasCallout && (
          <div
            style={{
              backgroundColor: brand.primaryColor,
              color: primaryText,
              borderRadius: 16,
              padding: '20px 30px',
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              boxShadow: '0 4px 16px rgba(15,23,42,0.12)',
            }}
          >
            <span
              style={{
                flexShrink: 0,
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
            <span style={{ fontSize: 24, fontWeight: 600, lineHeight: 1.3 }}>
              {slide.calloutBody?.trim() || ''}
            </span>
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
}: {
  slide: InstallSlideTwoColumnNotes;
  brand: BrandProfile;
  brandLogoUrl?: string;
  slideNumber: number;
  totalSlides: number;
}) {
  const primaryText = getContrastTextColor(brand.primaryColor);
  const accentText = getContrastTextColor(brand.accentColor);
  const leftLines = parseSlideTextLines(slide.leftBody);
  const rightLines = parseSlideTextLines(slide.rightBody);
  const hasFooter = Boolean(slide.footerNote?.trim());

  const renderColumn = (
    heading: string,
    lines: string[],
    headerBg: string,
    headerFg: string,
    bulletColor: string,
  ) => (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        border: '2px solid #CBD5E1',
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
          padding: '20px 30px',
          fontFamily: 'var(--font-display)',
          fontSize: 38,
          fontWeight: 800,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          flexShrink: 0,
        }}
      >
        {heading || 'Section'}
      </div>
      <div
        style={{
          flex: 1,
          padding: '28px 32px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          overflow: 'hidden',
        }}
      >
        {lines.length === 0 ? (
          <div style={{ color: '#94A3B8', fontSize: 24, fontWeight: 600 }}>
            Add points (one per line) in the Slide Inspector.
          </div>
        ) : (
          lines.slice(0, 8).map((line, idx) => (
            <div
              key={`${idx}-${line.slice(0, 12)}`}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 16,
                paddingBottom: idx < Math.min(lines.length, 8) - 1 ? 16 : 0,
                borderBottom:
                  idx < Math.min(lines.length, 8) - 1 ? '1px solid #E2E8F0' : 'none',
              }}
            >
              <span
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  backgroundColor: bulletColor,
                  marginTop: 11,
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  fontSize: 26,
                  lineHeight: 1.35,
                  fontWeight: 600,
                  color: '#0F172A',
                }}
              >
                {line}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.slideBgColor,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Rules & Adjustments'}
        subtitle={slide.subtitle || 'Side-by-Side Breakdown'}
        badgeText={slide.badge?.trim() || 'Rules & Notes'}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
      />

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 24,
          padding: 36,
          minHeight: 0,
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 28,
            minHeight: 0,
          }}
        >
          {renderColumn(
            slide.leftHeading,
            leftLines,
            brand.primaryColor,
            primaryText,
            brand.primaryColor,
          )}
          {renderColumn(
            slide.rightHeading,
            rightLines,
            brand.accentColor,
            accentText,
            brand.accentColor,
          )}
        </div>

        {hasFooter && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              borderTop: '1px solid #CBD5E1',
              borderRight: '1px solid #CBD5E1',
              borderBottom: '1px solid #CBD5E1',
              borderLeft: `10px solid ${brand.primaryColor}`,
              padding: '16px 28px',
              fontSize: 22,
              fontWeight: 600,
              color: '#1E293B',
            }}
          >
            {slide.footerNote}
          </div>
        )}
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
}: {
  slide: InstallSlideDiagramNotes;
  brand: BrandProfile;
  brandLogoUrl?: string;
  play?: PlayDocument;
  thumbnailUrl?: string;
  slideNumber: number;
  totalSlides: number;
}) {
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
  const noteLines = parseSlideTextLines(slide.bodyText);
  const hasHighlight = Boolean(slide.highlightBox?.trim());

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.slideBgColor,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={headerTitle}
        subtitle={headerSubtitle}
        badgeText={slide.badge?.trim() || category || 'Teaching Notes'}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: '1060px 1fr',
          gap: 28,
          padding: 34,
          minHeight: 0,
        }}
      >
        {/* Left: Diagram PNG */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 18,
            border: '2px solid #CBD5E1',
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
              alt={headerTitle}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <div style={{ color: '#64748B', fontSize: 26, fontWeight: 600 }}>
              {play
                ? 'No diagram PNG rendered yet — save play in Editor'
                : 'Select a diagram in the Slide Inspector'}
            </div>
          )}
        </div>

        {/* Right: Custom Notes Card + Optional Highlight Box */}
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
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              border: '2px solid #CBD5E1',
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
                fontFamily: 'var(--font-display)',
                fontSize: 32,
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                flexShrink: 0,
              }}
            >
              {slide.notesHeading.trim() || 'Teaching Points'}
            </div>

            <div
              style={{
                flex: 1,
                padding: '24px 28px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                overflow: 'hidden',
              }}
            >
              {noteLines.length === 0 ? (
                <div style={{ color: '#94A3B8', fontSize: 23, fontWeight: 600 }}>
                  Enter coaching points (one per line) in the Slide Inspector to walk players
                  through this diagram.
                </div>
              ) : (
                noteLines.slice(0, 9).map((line, idx) => (
                  <div
                    key={`${idx}-${line.slice(0, 12)}`}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 14,
                    }}
                  >
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 999,
                        backgroundColor: brand.accentColor,
                        marginTop: 11,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: 24,
                        lineHeight: 1.35,
                        fontWeight: 600,
                        color: '#0F172A',
                      }}
                    >
                      {line}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {hasHighlight && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 16,
                borderTop: '2px solid #CBD5E1',
                borderRight: '2px solid #CBD5E1',
                borderBottom: '2px solid #CBD5E1',
                borderLeft: `10px solid ${brand.accentColor}`,
                padding: '18px 24px',
                boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
              }}
            >
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 800,
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  color: brand.accentColor,
                  marginBottom: 6,
                }}
              >
                {slide.highlightHeading?.trim() || 'Coaching Emphasis'}
              </div>
              <div
                style={{
                  fontSize: 22,
                  lineHeight: 1.35,
                  fontWeight: 600,
                  color: '#0F172A',
                }}
              >
                {slide.highlightBox}
              </div>
            </div>
          )}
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
}: {
  slide: InstallSlidePlayComparison;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  slideNumber: number;
  totalSlides: number;
}) {
  const accentText = getContrastTextColor(brand.accentColor);
  const hasNotes = Boolean(slide.comparisonNotes.trim());

  const renderSlot = (
    playId: string,
    caption: string,
    slotLabel: string,
    titleOverride?: string,
    badgeOverride?: string,
  ) => {
    const play = playId ? playsById[playId] : undefined;
    const thumbUrl = playId ? thumbnails[playId] : undefined;
    const cat = play ? getPlayCategory(play.metadata) : undefined;
    const slotBadgeText = badgeOverride?.trim() || cat;
    const defaultCaption = play
      ? [play.metadata.formationName, cat, play.metadata.personnel]
          .filter(Boolean)
          .join('  •  ')
      : '';

    return (
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 18,
          border: '2px solid #CBD5E1',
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
            backgroundColor: '#F8FAFC',
            borderBottom: '2px solid #E2E8F0',
            flexShrink: 0,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 32,
                fontWeight: 800,
                color: '#0F172A',
                lineHeight: 1.05,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {titleOverride?.trim() || play?.metadata.name || slotLabel}
            </div>
          </div>
          {slotBadgeText && (
            <span
              style={{
                flexShrink: 0,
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
            backgroundColor: '#FFFFFF',
          }}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={play?.metadata.name ?? slotLabel}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          ) : (
            <span style={{ color: '#94A3B8', fontSize: 22, fontWeight: 600 }}>
              {play ? 'No PNG Preview' : `Select ${slotLabel} in Inspector`}
            </span>
          )}
        </div>

        <div
          style={{
            padding: '14px 22px',
            backgroundColor: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            fontSize: 20,
            fontWeight: 600,
            color: '#1E293B',
            minHeight: 54,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {caption.trim() || defaultCaption || '—'}
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        width: LOGICAL_SLIDE_WIDTH,
        height: LOGICAL_SLIDE_HEIGHT,
        backgroundColor: brand.slideBgColor,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <SlideHeaderBar
        brand={brand}
        brandLogoUrl={brandLogoUrl}
        title={slide.title || 'Concept Comparison'}
        subtitle={slide.subtitle || 'Base vs. Adjustment'}
        badgeText={slide.badge?.trim() || 'Comparison'}
        slideNumber={slideNumber}
        totalSlides={totalSlides}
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
            slide.leftPlayId,
            slide.leftCaption,
            'Left Diagram',
            slide.leftTitleOverride,
            slide.leftBadgeOverride,
          )}
          {renderSlot(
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
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              borderTop: '2px solid #CBD5E1',
              borderRight: '2px solid #CBD5E1',
              borderBottom: '2px solid #CBD5E1',
              borderLeft: `10px solid ${brand.accentColor}`,
              padding: '16px 26px',
              boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
            }}
          >
            <div
              style={{
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: brand.accentColor,
                marginBottom: 4,
              }}
            >
              {slide.notesHeading?.trim() || 'Key Differences & Coaching Notes'}
            </div>
            <div
              style={{
                fontSize: 22,
                lineHeight: 1.35,
                fontWeight: 600,
                color: '#0F172A',
              }}
            >
              {slide.comparisonNotes}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function SlideRenderer({
  slide,
  manifest,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  slideNumber,
  totalSlides,
}: SlideRendererProps) {
  switch (slide.type) {
    case 'cover':
      return (
        <CoverSlide
          slide={slide}
          manifest={manifest}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
        />
      );
    case 'section-divider':
      return (
        <SectionDividerSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
    case 'concept-intro':
      return (
        <ConceptIntroSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
    case 'two-column-notes':
      return (
        <TwoColumnNotesSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
    case 'diagram-notes':
      return (
        <DiagramNotesSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          play={playsById[slide.playId]}
          thumbnailUrl={thumbnails[slide.playId]}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
    case 'play-card':
      return (
        <PlayCardSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          play={playsById[slide.playId]}
          thumbnailUrl={thumbnails[slide.playId]}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
    case 'play-comparison':
      return (
        <PlayComparisonSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          playsById={playsById}
          thumbnails={thumbnails}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
    case 'play-grid':
      return (
        <PlayGridSlide
          slide={slide}
          brand={brand}
          brandLogoUrl={brandLogoUrl}
          playsById={playsById}
          thumbnails={thumbnails}
          slideNumber={slideNumber}
          totalSlides={totalSlides}
        />
      );
  }
}
