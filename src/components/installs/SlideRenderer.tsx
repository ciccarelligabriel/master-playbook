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
} from '../../types/playbook';
import {
  getPlayCategory,
  getShortRunScheme,
  isRunOptionPlay,
} from '../../utils/defaults';
import {
  getContrastTextColor,
  getGridSlotCapacity,
  getPlayCardTitle,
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
              Canadian 12-Man Football Playbook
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
        <span>{manifest.title}</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>
          {manifest.seasonDate || 'Season Install'}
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
          Install Section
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

  const actsItems = [
    { letter: 'A', label: 'Advantage', value: play.metadata.acts.advantage },
    { letter: 'C', label: 'Concept', value: play.metadata.acts.concept },
    { letter: 'T', label: '3rd Fix', value: play.metadata.acts.thirdFix },
    { letter: 'S', label: 'Scramble', value: play.metadata.acts.scramble },
  ];

  const runKeyItems = [
    { tag: 'AIM', label: 'Aiming Point', value: runDetails?.aimingPoint ?? '' },
    { tag: 'OL', label: 'Blocking Rule', value: runDetails?.blockingRule ?? '' },
    { tag: 'RB', label: 'RB Track', value: runDetails?.rbTrack ?? '' },
    { tag: 'KEY', label: 'Option / Read', value: runDetails?.readKey ?? '' },
  ];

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
        subtitle={metaLine}
        badgeText={play.metadata.tier}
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

          {play.metadata.coachingPoints.trim() && (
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
                Coaching Points
              </div>
              <div
                style={{
                  fontSize: 21,
                  lineHeight: 1.35,
                  fontWeight: 500,
                  color: '#1E293B',
                }}
              >
                {play.metadata.coachingPoints}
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
                {isRun
                  ? 'Run Scheme & Option Keys'
                  : 'Protection & A.C.T.S. Eye-Fix'}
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
                {isRun
                  ? [
                      getShortRunScheme(play.metadata.runScheme),
                      play.metadata.protectionCall.trim() || null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : play.metadata.protectionCall.trim() || play.metadata.protection}
              </span>
            </div>

            {isRun ? (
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
                  <span>Scheme: {play.metadata.runScheme ?? 'Run'}</span>
                  <span>Option: {play.metadata.runOption ?? 'None (Base Run)'}</span>
                </div>

                {runKeyItems.map((item) => (
                  <div
                    key={item.tag}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '64px 135px 1fr',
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
                        height: 34,
                        borderRadius: 8,
                        backgroundColor:
                          item.tag === 'KEY' && hasOption ? '#0F766E' : brand.accentColor,
                        color: item.tag === 'KEY' && hasOption ? '#FFFFFF' : accentText,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-display)',
                        fontSize: 19,
                        fontWeight: 800,
                        letterSpacing: '0.04em',
                      }}
                    >
                      {item.tag}
                    </span>
                    <span
                      style={{
                        fontSize: 16,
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
            ) : (
              <div style={{ padding: '14px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 18,
                    color: '#334155',
                    borderBottom: '1px solid #E2E8F0',
                    paddingBottom: 8,
                    fontWeight: 600,
                  }}
                >
                  <span>Protection: {play.metadata.protection}</span>
                  <span>Read: {play.metadata.readFilter}</span>
                </div>

                {actsItems.map((item) => (
                  <div
                    key={item.letter}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '40px 115px 1fr',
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
                        width: 34,
                        height: 34,
                        borderRadius: 8,
                        backgroundColor: brand.accentColor,
                        color: accentText,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-display)',
                        fontSize: 22,
                        fontWeight: 800,
                      }}
                    >
                      {item.letter}
                    </span>
                    <span
                      style={{
                        fontSize: 17,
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
            )}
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
              Positional Assignments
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
                    {row.label}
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
        badgeText={slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid'}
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

          const isTier1 = play.metadata.tier.startsWith('Tier 1');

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
                    {getPlayCategory(play.metadata) === 'Run'
                      ? `${play.metadata.formationName} · ${getShortRunScheme(play.metadata.runScheme)}${isRunOptionPlay(play.metadata.runOption) ? ` · ${play.metadata.runOption}` : ''}`
                      : `${play.metadata.formationName} · ${play.metadata.tempoBucket} · ${play.metadata.protection}`}
                  </div>
                </div>
                <span
                  style={{
                    flexShrink: 0,
                    backgroundColor: isTier1 ? brand.accentColor : '#334155',
                    color: isTier1 ? accentText : '#FFFFFF',
                    borderRadius: 8,
                    padding: '4px 12px',
                    fontSize: 14,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  {isTier1 ? 'Tier 1' : 'Tier 2'}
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
