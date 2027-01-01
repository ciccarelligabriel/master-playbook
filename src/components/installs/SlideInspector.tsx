import { ExternalLink, Grid2x2, Minus, MousePointerClick, Plus, Trash2 } from 'lucide-react';
import {
  DEFAULT_PASS_TEMPO_BUCKETS,
  DEFAULT_PROTECTIONS,
  DEFAULT_RUN_SCHEMES,
  type InstallSlide,
  type InstallSlideThreeColumnCards,
  type PlayDocument,
  type PlayGridLayout,
  type SlideColumnSplit,
  type SlideListStyle,
  type SlideSplitRatio,
  type SlideStyleOptions,
  type SlideTextScale,
  type SlideThemeVariant,
  type TripleDiagramLayout,
} from '../../types/playbook';
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MIN_TABLE_COLUMNS,
  MIN_TABLE_ROWS,
  getGridSlotCapacity,
  getSlideTypeLabel,
  resizeTableSlide,
} from '../../utils/installDeck';
import { InstallPlayPicker } from './InstallPlayPicker';

interface SlideInspectorProps {
  slide: InstallSlide | null;
  plays: PlayDocument[];
  thumbnails?: Record<string, string>;
  favoritePlayIds?: ReadonlySet<string>;
  onUpdateSlide: (updated: InstallSlide) => void;
  onOpenPlayInEditor: (playId: string) => void;
}

const TABLE_PRESETS = [
  {
    id: 'front-rules',
    label: 'Front / Blocking',
    title: 'Front & Blocking Rules',
    subtitle: 'Line Calls by Defensive Structure',
    headers: ['Front / Look', 'Center', 'Guards', 'Tackles', 'RB / TE'],
    rows: [
      ['4-3 Over (4i/3)', 'ID Mike, combo Nose', 'Base climb / hinge', 'Kick / reach C-gap', 'Insert or seal edge'],
      ['3-4 Odd (Zero)', 'Reach / block Zero', 'Double to Mike / Will', 'Seal C-gap outside', 'Arc / check Sam'],
      ['Bear / 46 Front', 'Base Zero Nose', 'Lock on 3-techs', 'Fan edge defender', 'Lead weak / alert'],
      ['Blitz / Overload', 'Reset Mike call', 'Slide to pressure', 'Hinge backside edge', 'Scan edge to A-gap'],
    ],
  },
  {
    id: 'formation-rules',
    label: 'Formation Rules',
    title: 'Formation Alignment Rules',
    subtitle: 'Strength, Backfield & Splits',
    headers: ['Formation', 'Strength', 'Personnel', 'WR Splits'],
    rows: [
      ['Base Twins', 'Field', '11 / 21', 'Numbers / Top of letters'],
      ['Trips Field', 'Field (3x1)', '10 / 11', 'Wide #1, Compressed #2/#3'],
      ['Bunch', 'Call Side', '11', 'Point 1 yd off ball, tight'],
      ['Empty', 'Field', '10', 'Widen to stretch seams'],
    ],
  },
  {
    id: 'coverage-tells',
    label: 'Coverage Tells',
    title: 'Coverage Reads & Answers',
    subtitle: 'Pre-Snap Shell to Post-Snap Trigger',
    headers: ['Coverage', 'Pre-Snap Shell', 'Post-Snap Key', 'Primary Answer'],
    rows: [
      ['Cover 0 / Blitz', 'Walked-up LBs, no deep S', 'Blitzer replaces zone', 'Hot slant / seam / fade'],
      ['Cover 1 / Man', '1-High Safety, tight CBs', 'DB eyes on receiver', 'Crossers / rubs / corner'],
      ['Cover 2 / Tampa', '2-High, flat-footed CBs', 'CB sits at 5 yds', 'Hole shot / smash / post'],
      ['Cover 3 / Zone', '1-High, deep bail CBs', 'Curl-flat defender', 'Flood / curl-flat / seam'],
    ],
  },
] as const;

const INTRO_BADGE_PRESETS = [
  'Concept Intro',
  'Formations',
  'Motions',
  'Pass Protection',
  'Run Game',
  'Pass Game',
] as const;

const TWO_COLUMN_PRESETS = [
  {
    id: 'base-flip',
    label: 'Base vs. Flip',
    leftHeading: 'Base (Field)',
    leftBody:
      '- Alignment sets strength to the wide side\n- Base motion and route depths apply\n- Primary read remains field defender',
    rightHeading: 'Flip (Boundary)',
    rightBody:
      '- Mirror all splits and motion tracks\n- Tighter boundary spacing for outside WRs\n- Keep protection call and cadence identical',
  },
  {
    id: 'slide-man',
    label: 'Slide vs. Man Side',
    leftHeading: 'Slide Side (Zone)',
    leftBody:
      '- Take inside gap responsibility\n- Eyes inside-out for stunts or twists\n- Set depth together with adjacent OL',
    rightHeading: 'Man Side (BOB)',
    rightBody:
      '- Lock on declared down linemen\n- RB scans Will to Sam / edge pressure\n- Alert QB hot if overloaded',
  },
  {
    id: 'man-zone',
    label: 'Man vs. Zone Tells',
    leftHeading: 'Man Coverage Tells',
    leftBody:
      '- DB chases motion across formation\n- Inside leverage with eyes locked on WR\n- Attack with rubs, crossers, and leverage',
    rightHeading: 'Zone Coverage Tells',
    rightBody:
      '- Defenders bump or spin safety shell\n- Eyes stay on QB through stem\n- Sit in open windows and hi-lo flat/seam',
  },
] as const;

const THREE_COLUMN_PRESETS: Array<{
  id: string;
  label: string;
  columns: InstallSlideThreeColumnCards['columns'];
}> = [
  {
    id: 'units',
    label: 'OL / QB-RB / WRs',
    columns: [
      {
        tag: 'OL',
        heading: 'Offensive Line',
        body: '- Set base landmarks and steps\n- Sort front and declare Mike\n- Finish blocks through echo',
      },
      {
        tag: 'BK',
        heading: 'QB & Backfield',
        body: '- Confirm mesh / cadence timing\n- ID conflict defender pre-snap\n- Stay disciplined on read key',
      },
      {
        tag: 'WR',
        heading: 'Perimeter / Slot',
        body: '- Hit splits and stem landmarks\n- Win leverage vs. press or off\n- Convert route vs. blitz/zone',
      },
    ],
  },
  {
    id: 'sequence',
    label: 'Pre-Snap / Read / Finish',
    columns: [
      {
        tag: '01',
        heading: 'Pre-Snap Picture',
        body: '- Count box and apex defenders\n- Identify high safety rotation\n- Communicate alert or check',
      },
      {
        tag: '02',
        heading: 'Read & Progression',
        body: '- Key primary conflict player\n- On-time drop or aiming point\n- Move eyes cleanly to #2/#3',
      },
      {
        tag: '03',
        heading: 'Finish & YAC',
        body: '- Ball security in traffic\n- Burst north-south after catch\n- Stalk block downfield',
      },
    ],
  },
  {
    id: 'base-check-alert',
    label: 'Base / Check / Alert',
    columns: [
      {
        tag: 'BASE',
        heading: 'Core Rule',
        body: '- Run full concept vs. 4-down\n- Standard splits and tempo\n- Trust primary progression',
      },
      {
        tag: 'CHK',
        heading: 'Front Check',
        body: '- Adjust vs. overloaded box\n- Slide or fan call protection\n- Keep route concept identical',
      },
      {
        tag: 'ALRT',
        heading: 'Blitz / Shell Alert',
        body: '- Hot sight-adjust off edge\n- Take gift throw vs. soft off\n- Kill to run if light box',
      },
    ],
  },
];

const AGENDA_PRESETS = [
  {
    id: 'install-meeting',
    label: 'Install Meeting',
    leadHeading: 'Install Objectives',
    leadBody:
      'Establish the big-picture goal of today’s install so every position group leaves with clear alignment, landmarks, and tempo expectations.',
    calloutHeading: 'Non-Negotiable',
    calloutBody: 'Know your rule, align fast, and execute with zero hesitation.',
    stepsHeading: 'Meeting Roadmap',
    steps: [
      { title: 'Base Picture & Personnel', detail: 'Confirm huddle call, grouping, and strength.' },
      { title: 'Formation & Motion Rules', detail: 'Align landmarks cleanly on either hash.' },
      { title: 'Core Concept Walkthrough', detail: 'Review blocking, stems, and primary read.' },
      { title: 'Alerts, Checks & Film Cuts', detail: 'Lock in blitz answers and watch game reps.' },
    ],
  },
  {
    id: 'concept-progression',
    label: 'Concept Progression',
    leadHeading: 'Why We Run It',
    leadBody:
      'Teach players how the concept stresses defense horizontally and vertically before layering motion or formation tags.',
    calloutHeading: 'Coaching Cue',
    calloutBody: 'Start with the base rule first — tags never change your core job.',
    stepsHeading: 'Learning Layers',
    steps: [
      { title: 'Base Formation Install', detail: 'Execute core landmarks vs. standard shell.' },
      { title: 'Hash & Boundary Adjust', detail: 'Tighten splits and spacing to short side.' },
      { title: 'Motion / Shift Tag', detail: 'Confirm timing cue and man/zone tell.' },
      { title: 'Red Zone & 3rd Down', detail: 'Know compressed windows and alert throws.' },
    ],
  },
  {
    id: 'practice-focus',
    label: 'Practice Focus',
    leadHeading: 'Daily Emphasis',
    leadBody:
      'Translate classroom rules onto the field with crisp huddle tempo, clean pre-snap eyes, and full-speed finishing habits.',
    calloutHeading: 'Standard',
    calloutBody: 'Perfect alignment creates fast play. Fix it before the snap.',
    stepsHeading: 'Practice Sequence',
    steps: [
      { title: 'Indy & Landmarks', detail: 'Rehearse stance, stem, and first three steps.' },
      { title: 'Routes / Inside Run', detail: 'Lock timing between QB, RB, and OL/WR.' },
      { title: 'Team Install Period', detail: 'Run scripted base vs. top two defensive looks.' },
      { title: 'Film & Corrections', detail: 'Clip missed landmarks and celebrate finish.' },
    ],
  },
] as const;

function SlideStyleControls({
  style,
  showTextScale = false,
  showListStyle = false,
  showBadgeToggle = false,
  defaultListStyle = 'bullets',
  onChange,
}: {
  style?: SlideStyleOptions;
  showTextScale?: boolean;
  showListStyle?: boolean;
  showBadgeToggle?: boolean;
  defaultListStyle?: SlideListStyle;
  onChange: (patch: SlideStyleOptions) => void;
}) {
  const theme: SlideThemeVariant = style?.themeVariant ?? 'brand';
  const textScale: SlideTextScale = style?.textScale ?? 'normal';
  const listStyle: SlideListStyle = style?.listStyle ?? defaultListStyle;
  const showBadge = style?.showBadge !== false;

  const pillClass = (active: boolean) =>
    `rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
      active
        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
        : 'border-[#253D63] bg-[#0F223D] text-slate-300 hover:border-slate-400 hover:text-white'
    }`;

  return (
    <div className="mb-4 space-y-2.5 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
          Slide Appearance
        </span>
        {showBadgeToggle && (
          <button
            type="button"
            id="btn-style-toggle-badge"
            onClick={() => onChange({ showBadge: !showBadge })}
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
              showBadge
                ? 'border-sky-500/60 bg-sky-950/60 text-sky-200'
                : 'border-[#253D63] bg-[#0F223D] text-slate-400'
            }`}
          >
            {showBadge ? 'Badge: On' : 'Badge: Off'}
          </button>
        )}
      </div>

      <div>
        <span className="mb-1 block text-[10px] font-semibold text-slate-400">Theme</span>
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: 'brand', label: 'Brand' },
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              id={`btn-style-theme-${opt.id}`}
              type="button"
              onClick={() => onChange({ themeVariant: opt.id })}
              className={pillClass(theme === opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {showTextScale && (
        <div>
          <span className="mb-1 block text-[10px] font-semibold text-slate-400">Text Size</span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'compact', label: 'Compact' },
                { id: 'normal', label: 'Normal' },
                { id: 'large', label: 'Large' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                id={`btn-style-scale-${opt.id}`}
                type="button"
                onClick={() => onChange({ textScale: opt.id })}
                className={pillClass(textScale === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {showListStyle && (
        <div>
          <span className="mb-1 block text-[10px] font-semibold text-slate-400">Text Format</span>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'bullets', label: 'Bullets' },
                { id: 'numbered', label: 'Numbered' },
                { id: 'paragraphs', label: 'Prose' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                id={`btn-style-list-${opt.id}`}
                type="button"
                onClick={() => onChange({ listStyle: opt.id })}
                className={pillClass(listStyle === opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function SlideInspector({
  slide,
  plays,
  thumbnails,
  favoritePlayIds,
  onUpdateSlide,
  onOpenPlayInEditor,
}: SlideInspectorProps) {
  if (!slide) {
    return (
      <aside className="flex w-full shrink-0 flex-col border-t border-[#253D63] bg-[#0F223D] p-5 lg:w-72 lg:border-t-0 lg:border-l xl:w-80">
        <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
          Slide Inspector
        </h3>
        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          Select or add a slide in the left rail to edit its layout, text, or assigned plays.
        </p>
      </aside>
    );
  }

  const updateStyle = (patch: SlideStyleOptions) => {
    const nextStyle = { ...(slide.style ?? {}), ...patch };
    onUpdateSlide({ ...slide, style: nextStyle } as InstallSlide);
  };

  const pillBtn = (active: boolean) =>
    `rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
      active
        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
        : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-400 hover:text-white'
    }`;

  return (
    <aside className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-[#253D63] bg-[#0F223D] p-4 lg:w-72 lg:border-t-0 lg:border-l xl:w-80">
      <div className="mb-3 flex items-center justify-between border-b border-[#253D63] pb-3">
        <div>
          <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
            Slide Inspector
          </h3>
          <div className="mt-0.5 text-sm font-bold text-white">
            {getSlideTypeLabel(slide)}
          </div>
        </div>
        <span className="rounded-md bg-[#162C4E] px-2 py-1 font-mono text-[10px] font-semibold text-slate-300">
          1920×1080
        </span>
      </div>

      <div className="mb-3 flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-950/35 px-2.5 py-1.5 text-[10px] font-medium text-sky-200">
        <MousePointerClick className="h-3.5 w-3.5 shrink-0 text-sky-400" />
        <span>Click any text on the slide preview to edit inline.</span>
      </div>

      <SlideStyleControls
        style={slide.style}
        showTextScale={slide.type !== 'play-card'}
        showListStyle={
          slide.type === 'concept-intro' ||
          slide.type === 'two-column-notes' ||
          slide.type === 'three-column-cards' ||
          slide.type === 'agenda-checklist' ||
          slide.type === 'diagram-notes' ||
          slide.type === 'diagram-spotlight' ||
          slide.type === 'dual-diagram-notes' ||
          slide.type === 'triple-diagram-notes' ||
          slide.type === 'play-comparison' ||
          slide.type === 'play-grid'
        }
        showBadgeToggle={slide.type !== 'cover'}
        defaultListStyle={
          slide.type === 'concept-intro'
            ? 'numbered'
            : slide.type === 'agenda-checklist'
              ? 'paragraphs'
              : 'bullets'
        }
        onChange={updateStyle}
      />

      {slide.type === 'cover' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-cover-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Cover Title
            </label>
            <input
              id="input-slide-cover-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              placeholder="e.g., Week 1 — Base Pass & RPO"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-cover-level" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Team Level Badge
            </label>
            <input
              id="input-slide-cover-level"
              type="text"
              value={slide.teamLevel}
              onChange={(e) => onUpdateSlide({ ...slide, teamLevel: e.target.value })}
              placeholder="e.g., Varsity / Bantam"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-cover-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <textarea
              id="input-slide-cover-subtitle"
              rows={3}
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              placeholder="e.g., Canadian 12-Man Offensive Install"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2.5 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Header &amp; Footer Labels
            </span>
            <div>
              <label htmlFor="input-slide-cover-tagline" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Header Tagline
              </label>
              <input
                id="input-slide-cover-tagline"
                type="text"
                value={slide.headerTagline ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, headerTagline: e.target.value })}
                placeholder="Canadian 12-Man Football Playbook"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="input-slide-cover-footer-left" className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Footer Left
                </label>
                <input
                  id="input-slide-cover-footer-left"
                  type="text"
                  value={slide.footerLeft ?? ''}
                  onChange={(e) => onUpdateSlide({ ...slide, footerLeft: e.target.value })}
                  placeholder="Install Title"
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
              <div>
                <label htmlFor="input-slide-cover-footer-right" className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Footer Right
                </label>
                <input
                  id="input-slide-cover-footer-right"
                  type="text"
                  value={slide.footerRight ?? ''}
                  onChange={(e) => onUpdateSlide({ ...slide, footerRight: e.target.value })}
                  placeholder="Season Install"
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {slide.type === 'section-divider' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-divider-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Section Badge
            </label>
            <input
              id="input-slide-divider-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="Install Section"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
          <div>
            <label htmlFor="input-slide-divider-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Section Title
            </label>
            <input
              id="input-slide-divider-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              placeholder="e.g., Quick Game"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                id="btn-divider-quick-formations"
                type="button"
                onClick={() => onUpdateSlide({ ...slide, title: 'Formations' })}
                className="rounded border border-sky-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
              >
                Formations
              </button>
              <button
                id="btn-divider-quick-motions"
                type="button"
                onClick={() => onUpdateSlide({ ...slide, title: 'Motions & Shifts' })}
                className="rounded border border-violet-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-violet-200 hover:border-violet-400 hover:text-white"
              >
                Motions &amp; Shifts
              </button>
              <button
                id="btn-divider-quick-protections"
                type="button"
                onClick={() => onUpdateSlide({ ...slide, title: 'Pass Protections' })}
                className="rounded border border-emerald-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-emerald-200 hover:border-emerald-400 hover:text-white"
              >
                Pass Protections
              </button>
              {DEFAULT_RUN_SCHEMES.map((scheme) => (
                <button
                  key={scheme}
                  id={`btn-divider-quick-run-${scheme.replace(/[^a-zA-Z0-9]/g, '-')}`}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, title: scheme })}
                  className="rounded border border-amber-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-amber-200 hover:border-amber-400 hover:text-white"
                >
                  {scheme}
                </button>
              ))}
              <button
                id="btn-divider-quick-run-option"
                type="button"
                onClick={() => onUpdateSlide({ ...slide, title: 'Option Run Game' })}
                className="rounded border border-teal-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-teal-200 hover:border-teal-400 hover:text-white"
              >
                Option Run Game
              </button>
              {DEFAULT_PASS_TEMPO_BUCKETS.map((bucket) => (
                <button
                  key={bucket}
                  id={`btn-divider-quick-title-${bucket}`}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, title: `${bucket} Game` })}
                  className="rounded border border-[#253D63] bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-slate-400 hover:text-white"
                >
                  {bucket}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="input-slide-divider-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Bucket / Protection Subtitle
            </label>
            <input
              id="input-slide-divider-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              placeholder="e.g., Half-Slide (Boundary Default)"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {DEFAULT_PROTECTIONS.map((prot) => (
                <button
                  key={prot}
                  id={`btn-divider-quick-prot-${prot.replace(/[^a-zA-Z0-9]/g, '-')}`}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, subtitle: prot })}
                  className="rounded border border-[#253D63] bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-slate-400 hover:text-white"
                >
                  {prot}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {slide.type === 'concept-intro' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-intro-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Concept Title
            </label>
            <input
              id="input-slide-intro-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              placeholder="e.g., Inside Zone Principles"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-intro-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <input
              id="input-slide-intro-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              placeholder="e.g., Install Foundation & Key Rules"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-intro-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-intro-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="Concept Intro"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {INTRO_BADGE_PRESETS.map((badge) => (
                <button
                  key={badge}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, badge })}
                  className="rounded border border-[#253D63] bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-slate-400 hover:text-white"
                >
                  {badge}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-slate-300">Points Layout</span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'auto', label: 'Auto' },
                  { id: 1, label: '1 Col' },
                  { id: 2, label: '2 Col' },
                ] as const
              ).map((opt) => (
                <button
                  key={String(opt.id)}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, bulletColumns: opt.id })}
                  className={pillBtn((slide.bulletColumns ?? 'auto') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="input-slide-intro-overview-heading" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Overview Card Heading
            </label>
            <input
              id="input-slide-intro-overview-heading"
              type="text"
              value={slide.overviewHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, overviewHeading: e.target.value })}
              placeholder="Overview"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-intro-overview" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Concept Overview
            </label>
            <textarea
              id="input-slide-intro-overview"
              rows={4}
              value={slide.overview}
              onChange={(e) => onUpdateSlide({ ...slide, overview: e.target.value })}
              placeholder="Explain why we run this concept and what defense it attacks..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-intro-bullets" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Key Points (One per line)
            </label>
            <textarea
              id="input-slide-intro-bullets"
              rows={5}
              value={slide.bulletPoints.join('\n')}
              onChange={(e) =>
                onUpdateSlide({ ...slide, bulletPoints: e.target.value.split('\n') })
              }
              placeholder="Enter one coaching point per line..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label htmlFor="input-slide-intro-callout-title" className="block text-[11px] font-semibold text-slate-300">
              Callout Title (Optional)
            </label>
            <input
              id="input-slide-intro-callout-title"
              type="text"
              value={slide.calloutTitle ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, calloutTitle: e.target.value })}
              placeholder="e.g., Non-Negotiable"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-intro-callout-body" className="block text-[11px] font-semibold text-slate-300">
              Callout Message
            </label>
            <textarea
              id="input-slide-intro-callout-body"
              rows={2}
              value={slide.calloutBody ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, calloutBody: e.target.value })}
              placeholder="One headline coaching reminder..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'two-column-notes' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-2col-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-2col-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="Rules & Notes"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
          <div>
            <label htmlFor="input-slide-2col-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Slide Title
            </label>
            <input
              id="input-slide-2col-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-2col-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <input
              id="input-slide-2col-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {TWO_COLUMN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  id={`btn-2col-preset-${preset.id}`}
                  type="button"
                  onClick={() =>
                    onUpdateSlide({
                      ...slide,
                      leftHeading: preset.leftHeading,
                      leftBody: preset.leftBody,
                      rightHeading: preset.rightHeading,
                      rightBody: preset.rightBody,
                    })
                  }
                  className="rounded border border-sky-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-slate-300">Column Split</span>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'equal', label: '50 / 50' },
                  { id: 'left-wide', label: 'Left Wide' },
                  { id: 'right-wide', label: 'Right Wide' },
                ] as Array<{ id: SlideColumnSplit; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, columnSplit: opt.id })}
                  className={pillBtn((slide.columnSplit ?? 'equal') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="input-slide-2col-intro" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Intro Banner (Optional)
            </label>
            <textarea
              id="input-slide-2col-intro"
              rows={2}
              value={slide.introText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, introText: e.target.value })}
              placeholder="Optional one-sentence intro above both columns..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label htmlFor="input-slide-2col-left-heading" className="block text-[11px] font-semibold text-slate-300">
              Left Column Heading
            </label>
            <input
              id="input-slide-2col-left-heading"
              type="text"
              value={slide.leftHeading}
              onChange={(e) => onUpdateSlide({ ...slide, leftHeading: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-2col-left-body" className="block text-[11px] font-semibold text-slate-300">
              Left Column Content
            </label>
            <textarea
              id="input-slide-2col-left-body"
              rows={5}
              value={slide.leftBody}
              onChange={(e) => onUpdateSlide({ ...slide, leftBody: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label htmlFor="input-slide-2col-right-heading" className="block text-[11px] font-semibold text-slate-300">
              Right Column Heading
            </label>
            <input
              id="input-slide-2col-right-heading"
              type="text"
              value={slide.rightHeading}
              onChange={(e) => onUpdateSlide({ ...slide, rightHeading: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-2col-right-body" className="block text-[11px] font-semibold text-slate-300">
              Right Column Content
            </label>
            <textarea
              id="input-slide-2col-right-body"
              rows={5}
              value={slide.rightBody}
              onChange={(e) => onUpdateSlide({ ...slide, rightBody: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-2col-footer" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Footer Note (Optional)
            </label>
            <input
              id="input-slide-2col-footer"
              type="text"
              value={slide.footerNote ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, footerNote: e.target.value })}
              placeholder="e.g., Film clip reference or practice drill cue"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'three-column-cards' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-3col-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Slide Title
            </label>
            <input
              id="input-slide-3col-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
          <div>
            <label htmlFor="input-slide-3col-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <input
              id="input-slide-3col-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
          <div>
            <label htmlFor="input-slide-3col-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-3col-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="3-Col Cards"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {THREE_COLUMN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onUpdateSlide({
                      ...slide,
                      columns: [
                        { ...preset.columns[0] },
                        { ...preset.columns[1] },
                        { ...preset.columns[2] },
                      ],
                    })
                  }
                  className="rounded border border-sky-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="input-slide-3col-intro" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Intro Banner (Optional)
            </label>
            <textarea
              id="input-slide-3col-intro"
              rows={2}
              value={slide.introText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, introText: e.target.value })}
              placeholder="Optional introduction across all three cards..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          {slide.columns.map((col, idx) => {
            const colIdx = idx as 0 | 1 | 2;
            const updateCol = (patch: Partial<typeof col>) => {
              const next: InstallSlideThreeColumnCards['columns'] = [
                { ...slide.columns[0] },
                { ...slide.columns[1] },
                { ...slide.columns[2] },
              ];
              next[colIdx] = { ...next[colIdx], ...patch };
              onUpdateSlide({ ...slide, columns: next });
            };
            return (
              <div key={`insp-3col-${idx}`} className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
                <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Column {idx + 1}
                </span>
                <div className="grid grid-cols-[64px_1fr] gap-1.5">
                  <input
                    type="text"
                    value={col.tag ?? ''}
                    onChange={(e) => updateCol({ tag: e.target.value })}
                    placeholder={`0${idx + 1}`}
                    aria-label={`Column ${idx + 1} tag`}
                    className="rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs font-bold text-white outline-none focus:border-[#B91C1C]"
                  />
                  <input
                    type="text"
                    value={col.heading}
                    onChange={(e) => updateCol({ heading: e.target.value })}
                    placeholder="Heading"
                    aria-label={`Column ${idx + 1} heading`}
                    className="rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <textarea
                  rows={4}
                  value={col.body}
                  onChange={(e) => updateCol({ body: e.target.value })}
                  placeholder="Points (one per line) or paragraphs..."
                  aria-label={`Column ${idx + 1} body`}
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
            );
          })}

          <div>
            <label htmlFor="input-slide-3col-footer" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Footer Note (Optional)
            </label>
            <input
              id="input-slide-3col-footer"
              type="text"
              value={slide.footerNote ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, footerNote: e.target.value })}
              placeholder="Optional bottom note..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'agenda-checklist' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-agenda-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Slide Title
            </label>
            <input
              id="input-slide-agenda-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
          <div>
            <label htmlFor="input-slide-agenda-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <input
              id="input-slide-agenda-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
          <div>
            <label htmlFor="input-slide-agenda-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-agenda-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="Agenda"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {AGENDA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onUpdateSlide({
                      ...slide,
                      leadHeading: preset.leadHeading,
                      leadBody: preset.leadBody,
                      calloutHeading: preset.calloutHeading,
                      calloutBody: preset.calloutBody,
                      stepsHeading: preset.stepsHeading,
                      steps: preset.steps.map((s) => ({ ...s })),
                    })
                  }
                  className="rounded border border-sky-500/40 bg-[#0B172A] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Left Lead Panel
            </span>
            <input
              type="text"
              value={slide.leadHeading}
              onChange={(e) => onUpdateSlide({ ...slide, leadHeading: e.target.value })}
              placeholder="Install Objectives"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={4}
              value={slide.leadBody}
              onChange={(e) => onUpdateSlide({ ...slide, leadBody: e.target.value })}
              placeholder="Summarize install goals..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
            <input
              type="text"
              value={slide.calloutHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, calloutHeading: e.target.value })}
              placeholder="Callout Heading (e.g., Non-Negotiable)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={2}
              value={slide.calloutBody ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, calloutBody: e.target.value })}
              placeholder="Callout reminder message..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Steps ({slide.steps.length}/12)
              </span>
              {slide.steps.length < 12 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSlide({
                      ...slide,
                      steps: [
                        ...slide.steps,
                        { title: `Step ${slide.steps.length + 1}`, detail: '' },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-[#0F223D] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Step</span>
                </button>
              )}
            </div>
            <input
              type="text"
              value={slide.stepsHeading}
              onChange={(e) => onUpdateSlide({ ...slide, stepsHeading: e.target.value })}
              placeholder="Teaching Sequence"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <div className="space-y-2">
              {slide.steps.map((step, idx) => (
                <div key={`insp-step-${idx}`} className="space-y-1.5 rounded-lg border border-[#253D63] bg-[#0F223D]/80 p-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-red-400">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <input
                      type="text"
                      value={step.title}
                      onChange={(e) =>
                        onUpdateSlide({
                          ...slide,
                          steps: slide.steps.map((s, i) =>
                            i === idx ? { ...s, title: e.target.value } : s,
                          ),
                        })
                      }
                      placeholder="Step title"
                      className="min-w-0 flex-1 rounded border border-[#253D63] bg-[#0B172A] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
                    />
                    <button
                      type="button"
                      aria-label={`Remove step ${idx + 1}`}
                      onClick={() =>
                        onUpdateSlide({
                          ...slide,
                          steps: slide.steps.filter((_, i) => i !== idx),
                        })
                      }
                      className="rounded p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={step.detail}
                    onChange={(e) =>
                      onUpdateSlide({
                        ...slide,
                        steps: slide.steps.map((s, i) =>
                          i === idx ? { ...s, detail: e.target.value } : s,
                        ),
                      })
                    }
                    placeholder="Short explanation..."
                    className="w-full rounded border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] text-slate-200 outline-none focus:border-[#B91C1C]"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {slide.type === 'diagram-notes' && (
        <div className="space-y-4">
          <InstallPlayPicker
            mode="single"
            label="Assigned Diagram"
            plays={plays}
            thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
            selectedPlayId={slide.playId}
            onSelectPlay={(playId) => onUpdateSlide({ ...slide, playId })}
          />

          {plays.some((p) => p.id === slide.playId) && (
            <button
              id="btn-inspector-diag-edit-play"
              type="button"
              onClick={() => onOpenPlayInEditor(slide.playId)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-2 text-xs font-semibold text-white transition hover:border-slate-400 hover:bg-[#1E3A64]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Edit Diagram</span>
            </button>
          )}

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Layout &amp; Proportions
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(['left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, diagramPosition: side })}
                  className={pillBtn((slide.diagramPosition ?? 'left') === side)}
                >
                  Diagram {side === 'left' ? 'Left' : 'Right'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'diagram-wide', label: 'Wide Diag' },
                  { id: 'balanced', label: '50 / 50' },
                  { id: 'notes-wide', label: 'Wide Notes' },
                ] as Array<{ id: SlideSplitRatio; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, splitRatio: opt.id })}
                  className={pillBtn((slide.splitRatio ?? 'balanced') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="input-slide-diag-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Slide Title Override
            </label>
            <input
              id="input-slide-diag-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              placeholder="Leave blank to use diagram name"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-diag-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle (Optional)
            </label>
            <input
              id="input-slide-diag-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              placeholder="Leave blank for auto metadata line"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-diag-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-diag-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="Auto (Play Category)"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-diag-notes-heading" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Notes Heading
            </label>
            <input
              id="input-slide-diag-notes-heading"
              type="text"
              value={slide.notesHeading}
              onChange={(e) => onUpdateSlide({ ...slide, notesHeading: e.target.value })}
              placeholder="Concept Teaching Points"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-diag-intro" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Intro Paragraph (Optional)
            </label>
            <textarea
              id="input-slide-diag-intro"
              rows={2}
              value={slide.introText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, introText: e.target.value })}
              placeholder="Short setup paragraph above the notes..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-diag-body" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Custom Teaching Notes
            </label>
            <textarea
              id="input-slide-diag-body"
              rows={6}
              value={slide.bodyText}
              onChange={(e) => onUpdateSlide({ ...slide, bodyText: e.target.value })}
              placeholder="Introduce the concept, alignment landmarks, or key coaching points..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label htmlFor="input-slide-diag-highlight-heading" className="block text-[11px] font-semibold text-slate-300">
              Emphasis Box Heading
            </label>
            <input
              id="input-slide-diag-highlight-heading"
              type="text"
              value={slide.highlightHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, highlightHeading: e.target.value })}
              placeholder="Coaching Emphasis"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-diag-highlight" className="block text-[11px] font-semibold text-slate-300">
              Coaching Emphasis Box (Optional)
            </label>
            <textarea
              id="input-slide-diag-highlight"
              rows={2}
              value={slide.highlightBox ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, highlightBox: e.target.value })}
              placeholder="Highlight one must-remember rule or adjustment..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'diagram-spotlight' && (
        <div className="space-y-4">
          <InstallPlayPicker
            mode="single"
            label="Hero Diagram"
            plays={plays}
            thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
            selectedPlayId={slide.playId}
            onSelectPlay={(playId) => onUpdateSlide({ ...slide, playId })}
          />
          {plays.some((p) => p.id === slide.playId) && (
            <button
              type="button"
              onClick={() => onOpenPlayInEditor(slide.playId)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-2 text-xs font-semibold text-white transition hover:border-slate-400 hover:bg-[#1E3A64]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Edit Diagram</span>
            </button>
          )}
          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Stack Layout
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(['top', 'bottom'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, diagramPosition: pos })}
                  className={pillBtn((slide.diagramPosition ?? 'top') === pos)}
                >
                  Diagram {pos === 'top' ? 'Top' : 'Bottom'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'compact', label: 'Small' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'tall', label: 'Tall' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, diagramSize: opt.id })}
                  className={pillBtn((slide.diagramSize ?? 'balanced') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <input
            type="text"
            value={slide.title}
            onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
            placeholder="Title override (blank = play name)"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
          />
          <input
            type="text"
            value={slide.subtitle}
            onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
            placeholder="Subtitle override"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
          />
          <input
            type="text"
            value={slide.badge ?? ''}
            onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
            placeholder="Header Badge (optional)"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
          />

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Card 1 — Summary
            </span>
            <input
              type="text"
              value={slide.summaryHeading}
              onChange={(e) => onUpdateSlide({ ...slide, summaryHeading: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={3}
              value={slide.summaryText}
              onChange={(e) => onUpdateSlide({ ...slide, summaryText: e.target.value })}
              placeholder="Explain why we run this look..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Card 2 — Keys / Landmarks
            </span>
            <input
              type="text"
              value={slide.keysHeading}
              onChange={(e) => onUpdateSlide({ ...slide, keysHeading: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={3}
              value={slide.keysText}
              onChange={(e) => onUpdateSlide({ ...slide, keysText: e.target.value })}
              placeholder="One point per line..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Card 3 — Alerts (Optional)
            </span>
            <input
              type="text"
              value={slide.alertHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, alertHeading: e.target.value })}
              placeholder="Leave blank with text to use 2 cards"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={3}
              value={slide.alertText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, alertText: e.target.value })}
              placeholder="Optional checks, blitz answers, or alerts..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'dual-diagram-notes' && (
        <div className="space-y-4">
          <input
            type="text"
            value={slide.title}
            onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
            placeholder="Slide Title"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
          />
          <input
            type="text"
            value={slide.subtitle}
            onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
            placeholder="Subtitle"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
          />
          <input
            type="text"
            value={slide.badge ?? ''}
            onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
            placeholder="2 Diag + Notes"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
          />

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Layout &amp; Proportions
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(['left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, diagramsSide: side })}
                  className={pillBtn((slide.diagramsSide ?? 'left') === side)}
                >
                  Diagrams {side === 'left' ? 'Left' : 'Right'}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  { id: 'diagram-wide', label: 'Wide Diag' },
                  { id: 'balanced', label: '50 / 50' },
                  { id: 'notes-wide', label: 'Wide Notes' },
                ] as Array<{ id: SlideSplitRatio; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, splitRatio: opt.id })}
                  className={pillBtn((slide.splitRatio ?? 'balanced') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <InstallPlayPicker
              mode="single"
              label="Top Diagram"
              plays={plays}
              thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
              selectedPlayId={slide.topPlayId}
              onSelectPlay={(topPlayId) => onUpdateSlide({ ...slide, topPlayId })}
            />
            <input
              type="text"
              value={slide.topTitleOverride ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, topTitleOverride: e.target.value })}
              placeholder="Title override (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <input
              type="text"
              value={slide.topCaption}
              onChange={(e) => onUpdateSlide({ ...slide, topCaption: e.target.value })}
              placeholder="Top caption (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <InstallPlayPicker
              mode="single"
              label="Bottom Diagram"
              plays={plays}
              thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
              selectedPlayId={slide.bottomPlayId}
              onSelectPlay={(bottomPlayId) => onUpdateSlide({ ...slide, bottomPlayId })}
            />
            <input
              type="text"
              value={slide.bottomTitleOverride ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, bottomTitleOverride: e.target.value })}
              placeholder="Title override (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <input
              type="text"
              value={slide.bottomCaption}
              onChange={(e) => onUpdateSlide({ ...slide, bottomCaption: e.target.value })}
              placeholder="Bottom caption (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Notes Column
            </span>
            <input
              type="text"
              value={slide.notesHeading}
              onChange={(e) => onUpdateSlide({ ...slide, notesHeading: e.target.value })}
              placeholder="Concept Breakdown"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={2}
              value={slide.introText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, introText: e.target.value })}
              placeholder="Optional intro paragraph..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={5}
              value={slide.bodyText}
              onChange={(e) => onUpdateSlide({ ...slide, bodyText: e.target.value })}
              placeholder="Explain what changes and what stays constant..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
            <input
              type="text"
              value={slide.highlightHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, highlightHeading: e.target.value })}
              placeholder="Emphasis heading"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={2}
              value={slide.highlightBox ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, highlightBox: e.target.value })}
              placeholder="Optional coaching emphasis box..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'triple-diagram-notes' && (
        <div className="space-y-4">
          <input
            type="text"
            value={slide.title}
            onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
            placeholder="Slide Title"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
          />
          <input
            type="text"
            value={slide.subtitle}
            onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
            placeholder="Subtitle"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
          />
          <input
            type="text"
            value={slide.badge ?? ''}
            onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
            placeholder="3 Diag + Notes"
            className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
          />

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              3-Diagram Layout
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'top-row', label: 'Top Row' },
                  { id: 'bottom-row', label: 'Bottom Row' },
                  { id: 'left-stack', label: 'Left Stack' },
                  { id: 'right-stack', label: 'Right Stack' },
                ] as Array<{ id: TripleDiagramLayout; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  id={`btn-triple-layout-${opt.id}`}
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, layout: opt.id })}
                  className={pillBtn((slide.layout ?? 'top-row') === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {([0, 1, 2] as const).map((idx) => {
            const slot = slide.slots[idx];
            const updateSlot = (patch: Partial<typeof slot>) => {
              const nextSlots: typeof slide.slots = [
                { ...slide.slots[0] },
                { ...slide.slots[1] },
                { ...slide.slots[2] },
              ];
              nextSlots[idx] = { ...nextSlots[idx], ...patch };
              onUpdateSlide({ ...slide, slots: nextSlots });
            };
            return (
              <div
                key={`triple-inspector-slot-${idx}`}
                className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3"
              >
                <InstallPlayPicker
                  mode="single"
                  label={`Diagram ${idx + 1}`}
                  plays={plays}
                  thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
                  selectedPlayId={slot.playId}
                  onSelectPlay={(playId) => updateSlot({ playId })}
                />
                <input
                  type="text"
                  value={slot.titleOverride ?? ''}
                  onChange={(e) => updateSlot({ titleOverride: e.target.value })}
                  placeholder="Title override (optional)"
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
                />
                <input
                  type="text"
                  value={slot.caption}
                  onChange={(e) => updateSlot({ caption: e.target.value })}
                  placeholder={`Diagram ${idx + 1} caption (optional)`}
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
            );
          })}

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Notes &amp; Coach Tip
            </span>
            <input
              type="text"
              value={slide.notesHeading}
              onChange={(e) => onUpdateSlide({ ...slide, notesHeading: e.target.value })}
              placeholder="Concept Progression & Keys"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={2}
              value={slide.introText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, introText: e.target.value })}
              placeholder="Optional intro paragraph..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={5}
              value={slide.bodyText}
              onChange={(e) => onUpdateSlide({ ...slide, bodyText: e.target.value })}
              placeholder="Explain how the 3 diagrams connect (one point per line)..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
            <input
              type="text"
              value={slide.highlightHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, highlightHeading: e.target.value })}
              placeholder="Coach Tip & Emphasis"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <textarea
              rows={3}
              value={slide.highlightBox ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, highlightBox: e.target.value })}
              placeholder="Optional coach tip, read key, or blitz alert..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'play-card' && (
        <div className="space-y-4">
          <InstallPlayPicker
            mode="single"
            label="Assigned Master Play"
            plays={plays}
            thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
            selectedPlayId={slide.playId}
            onSelectPlay={(playId) => onUpdateSlide({ ...slide, playId })}
          />

          <div>
            <label htmlFor="input-slide-title-override" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Per-Install Title Override
            </label>
            <input
              id="input-slide-title-override"
              type="text"
              value={slide.titleOverride ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, titleOverride: e.target.value })}
              placeholder="Leave blank to use Master Play name"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
            <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
              Overrides are scoped to this install deck only — Master Library stays intact.
            </p>
          </div>

          <div className="space-y-2.5 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Badges &amp; Labels Overrides
            </span>
            <div>
              <label htmlFor="input-slide-play-badge-override" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Header Badge
              </label>
              <input
                id="input-slide-play-badge-override"
                type="text"
                value={slide.badgeOverride ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, badgeOverride: e.target.value })}
                placeholder="Auto (Category · Personnel)"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div>
              <label htmlFor="input-slide-play-subtitle-override" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Header Subtitle
              </label>
              <input
                id="input-slide-play-subtitle-override"
                type="text"
                value={slide.subtitleOverride ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, subtitleOverride: e.target.value })}
                placeholder="Auto metadata line"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="input-slide-play-panel-title" className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Top Panel Title
                </label>
                <input
                  id="input-slide-play-panel-title"
                  type="text"
                  value={slide.panelTitleOverride ?? ''}
                  onChange={(e) => onUpdateSlide({ ...slide, panelTitleOverride: e.target.value })}
                  placeholder="Auto"
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
              <div>
                <label htmlFor="input-slide-play-panel-badge" className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Panel Badge
                </label>
                <input
                  id="input-slide-play-panel-badge"
                  type="text"
                  value={slide.panelBadgeOverride ?? ''}
                  onChange={(e) => onUpdateSlide({ ...slide, panelBadgeOverride: e.target.value })}
                  placeholder="Auto"
                  className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="input-slide-play-assignments-heading" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Assignments Table Title
              </label>
              <input
                id="input-slide-play-assignments-heading"
                type="text"
                value={slide.assignmentsHeading ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, assignmentsHeading: e.target.value })}
                placeholder="Positional Assignments"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div>
              <label htmlFor="input-slide-play-cp-heading" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Coaching Points Label
              </label>
              <input
                id="input-slide-play-cp-heading"
                type="text"
                value={slide.coachingPointsHeading ?? ''}
                onChange={(e) =>
                  onUpdateSlide({ ...slide, coachingPointsHeading: e.target.value })
                }
                placeholder="Coaching Points"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div>
              <label htmlFor="input-slide-play-cp-override" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Coaching Points Text Override
              </label>
              <textarea
                id="input-slide-play-cp-override"
                rows={3}
                value={slide.coachingPointsOverride ?? ''}
                onChange={(e) =>
                  onUpdateSlide({ ...slide, coachingPointsOverride: e.target.value })
                }
                placeholder="Leave blank to use Master Play coaching points"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
          </div>

          {plays.some((p) => p.id === slide.playId) && (
            <button
              id="btn-inspector-edit-play"
              type="button"
              onClick={() => onOpenPlayInEditor(slide.playId)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-2 text-xs font-semibold text-white transition hover:border-slate-400 hover:bg-[#1E3A64]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Edit Master Play Diagram</span>
            </button>
          )}
        </div>
      )}

      {slide.type === 'play-comparison' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-cmp-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Comparison Title
            </label>
            <input
              id="input-slide-cmp-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-cmp-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle
            </label>
            <input
              id="input-slide-cmp-subtitle"
              type="text"
              value={slide.subtitle}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              placeholder="e.g., Base vs. Adjustment"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-cmp-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-cmp-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder="Comparison"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <InstallPlayPicker
              mode="single"
              label="Left Diagram"
              plays={plays}
              thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
              selectedPlayId={slide.leftPlayId}
              onSelectPlay={(leftPlayId) => onUpdateSlide({ ...slide, leftPlayId })}
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={slide.leftTitleOverride ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, leftTitleOverride: e.target.value })}
                placeholder="Title override"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
              <input
                type="text"
                value={slide.leftBadgeOverride ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, leftBadgeOverride: e.target.value })}
                placeholder="Badge override"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <input
              id="input-slide-cmp-left-caption"
              type="text"
              value={slide.leftCaption}
              onChange={(e) => onUpdateSlide({ ...slide, leftCaption: e.target.value })}
              placeholder="Left caption (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <InstallPlayPicker
              mode="single"
              label="Right Diagram"
              plays={plays}
              thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
              selectedPlayId={slide.rightPlayId}
              onSelectPlay={(rightPlayId) => onUpdateSlide({ ...slide, rightPlayId })}
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={slide.rightTitleOverride ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, rightTitleOverride: e.target.value })}
                placeholder="Title override"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
              <input
                type="text"
                value={slide.rightBadgeOverride ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, rightBadgeOverride: e.target.value })}
                placeholder="Badge override"
                className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <input
              id="input-slide-cmp-right-caption"
              type="text"
              value={slide.rightCaption}
              onChange={(e) => onUpdateSlide({ ...slide, rightCaption: e.target.value })}
              placeholder="Right caption (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-cmp-notes-heading" className="mb-1 block text-[11px] font-semibold text-slate-300">
              Bottom Notes Heading
            </label>
            <input
              id="input-slide-cmp-notes-heading"
              type="text"
              value={slide.notesHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, notesHeading: e.target.value })}
              placeholder="Key Differences & Coaching Notes"
              className="mb-2 w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-cmp-notes" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Key Differences / Coaching Notes
            </label>
            <textarea
              id="input-slide-cmp-notes"
              rows={3}
              value={slide.comparisonNotes}
              onChange={(e) => onUpdateSlide({ ...slide, comparisonNotes: e.target.value })}
              placeholder="Explain what changes between the left and right diagrams..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label htmlFor="input-slide-cmp-tip-heading" className="block text-[11px] font-semibold text-slate-300">
              Coach Tip Heading (Optional)
            </label>
            <input
              id="input-slide-cmp-tip-heading"
              type="text"
              value={slide.coachTipHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, coachTipHeading: e.target.value })}
              placeholder="Coach Tip & Alerts"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-cmp-tip" className="block text-[11px] font-semibold text-slate-300">
              Coach Tip / Alert (Optional)
            </label>
            <textarea
              id="input-slide-cmp-tip"
              rows={3}
              value={slide.coachTip ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, coachTip: e.target.value })}
              placeholder="Add read key, blitz alert, or coaching reminder..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'play-grid' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-grid-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Grid Slide Header
            </label>
            <input
              id="input-slide-grid-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              placeholder="e.g., Week 1 Quick Game Package"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label htmlFor="input-slide-grid-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Subtitle (Optional)
            </label>
            <input
              id="input-slide-grid-subtitle"
              type="text"
              value={slide.subtitle ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
              placeholder="e.g., 4 Core Concepts"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Grid Layout</span>
            <div className="grid grid-cols-2 gap-2">
              {(['2x2', '3x2'] as PlayGridLayout[]).map((layout) => {
                const active = slide.gridLayout === layout;
                const cap = getGridSlotCapacity(layout);
                return (
                  <button
                    key={layout}
                    id={`btn-grid-layout-${layout}`}
                    type="button"
                    onClick={() =>
                      onUpdateSlide({
                        ...slide,
                        gridLayout: layout,
                        playIds: slide.playIds.slice(0, cap),
                      })
                    }
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Grid2x2 className="h-3.5 w-3.5" />
                    <span>{layout === '3x2' ? '3×2 (6 plays)' : '2×2 (4 plays)'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="input-slide-grid-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Header Badge
            </label>
            <input
              id="input-slide-grid-badge"
              type="text"
              value={slide.badge ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
              placeholder={slide.gridLayout === '3x2' ? '3×2 Grid' : '2×2 Grid'}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Plays in Grid ({slide.playIds.length} / {getGridSlotCapacity(slide.gridLayout)})
              </span>
              {slide.playIds.length > 0 && (
                <button
                  id="btn-clear-grid-plays"
                  type="button"
                  onClick={() => onUpdateSlide({ ...slide, playIds: [] })}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            <InstallPlayPicker
              mode="multi"
              variant="inline"
              plays={plays}
              thumbnails={thumbnails}
  favoritePlayIds={favoritePlayIds}
              selectedPlayIds={slide.playIds}
              maxSelection={getGridSlotCapacity(slide.gridLayout)}
              onChangeSelectedPlayIds={(nextIds) => onUpdateSlide({ ...slide, playIds: nextIds })}
            />

            {slide.playIds.length > 0 && (
              <div className="mt-3 space-y-1.5 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-2.5">
                <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Per-Card Badge Overrides
                </span>
                {slide.playIds.map((pid) => {
                  const p = plays.find((item) => item.id === pid);
                  if (!p) return null;
                  return (
                    <div key={`grid-badge-${pid}`} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-200">
                        {p.metadata.name}
                      </span>
                      <input
                        type="text"
                        value={slide.cardBadgeOverrides?.[pid] ?? ''}
                        onChange={(e) =>
                          onUpdateSlide({
                            ...slide,
                            cardBadgeOverrides: {
                              ...(slide.cardBadgeOverrides ?? {}),
                              [pid]: e.target.value,
                            },
                          })
                        }
                        placeholder={p.metadata.personnel || 'Badge'}
                        className="w-24 shrink-0 rounded border border-[#253D63] bg-[#0F223D] px-2 py-1 text-[11px] text-white outline-none focus:border-[#B91C1C]"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label htmlFor="input-slide-grid-notes-heading" className="block text-[11px] font-semibold text-slate-300">
              {slide.gridLayout === '3x2' ? 'Coach Tip Label (Optional)' : 'Notes Panel Heading (Optional)'}
            </label>
            <input
              id="input-slide-grid-notes-heading"
              type="text"
              value={slide.notesHeading ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, notesHeading: e.target.value })}
              placeholder={slide.gridLayout === '3x2' ? 'Coach Tip' : 'Coaching Notes & Tips'}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label htmlFor="input-slide-grid-notes-text" className="block text-[11px] font-semibold text-slate-300">
              {slide.gridLayout === '3x2' ? 'Bottom Coach Tip Bar (3×2)' : 'Sidebar Coaching Notes (2×2)'}
            </label>
            <textarea
              id="input-slide-grid-notes-text"
              rows={slide.gridLayout === '3x2' ? 2 : 4}
              value={slide.notesText ?? ''}
              onChange={(e) => onUpdateSlide({ ...slide, notesText: e.target.value })}
              placeholder={
                slide.gridLayout === '3x2'
                  ? 'Short package summary or coach tip...'
                  : 'Add package rules or tips (one per line)...'
              }
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'table' && (
        <div className="space-y-4">
          <div>
            <label htmlFor="input-slide-table-title" className="mb-1.5 block text-xs font-semibold text-slate-300">
              Slide Title
            </label>
            <input
              id="input-slide-table-title"
              type="text"
              value={slide.title}
              onChange={(e) => onUpdateSlide({ ...slide, title: e.target.value })}
              placeholder="e.g., Assignment Matrix"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="input-slide-table-subtitle" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Subtitle
              </label>
              <input
                id="input-slide-table-subtitle"
                type="text"
                value={slide.subtitle}
                onChange={(e) => onUpdateSlide({ ...slide, subtitle: e.target.value })}
                placeholder="Position Rules"
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div>
              <label htmlFor="input-slide-table-badge" className="mb-1.5 block text-xs font-semibold text-slate-300">
                Badge Label
              </label>
              <input
                id="input-slide-table-badge"
                type="text"
                value={slide.badge ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, badge: e.target.value })}
                placeholder="Rules Table"
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Quick Football Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {TABLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onUpdateSlide({
                      ...slide,
                      title: preset.title,
                      subtitle: preset.subtitle,
                      headers: [...preset.headers],
                      rows: preset.rows.map((r) => [...r]),
                    })
                  }
                  className="rounded-md border border-[#253D63] bg-[#0B172A] px-2.5 py-1 text-[10px] font-semibold text-slate-200 transition hover:border-[#B91C1C] hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <span className="block text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Table Size &amp; Style
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center justify-between rounded-lg border border-[#253D63] bg-[#0F223D] px-2 py-1.5">
                <span className="text-[11px] font-semibold text-slate-300">Cols</span>
                <div className="flex items-center gap-1.5">
                  <button
                    id="btn-table-cols-dec"
                    type="button"
                    disabled={slide.headers.length <= MIN_TABLE_COLUMNS}
                    onClick={() =>
                      onUpdateSlide(
                        resizeTableSlide(slide, slide.headers.length - 1, slide.rows.length),
                      )
                    }
                    aria-label="Remove column"
                    className="rounded border border-[#253D63] bg-[#0B172A] p-0.5 text-slate-200 hover:border-[#B91C1C] disabled:opacity-40"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    id="table-cols-count"
                    className="w-5 text-center font-mono text-xs font-bold text-white"
                  >
                    {slide.headers.length}
                  </span>
                  <button
                    id="btn-table-cols-inc"
                    type="button"
                    disabled={slide.headers.length >= MAX_TABLE_COLUMNS}
                    onClick={() =>
                      onUpdateSlide(
                        resizeTableSlide(slide, slide.headers.length + 1, slide.rows.length),
                      )
                    }
                    aria-label="Add column"
                    className="rounded border border-[#253D63] bg-[#0B172A] p-0.5 text-slate-200 hover:border-[#B91C1C] disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#253D63] bg-[#0F223D] px-2 py-1.5">
                <span className="text-[11px] font-semibold text-slate-300">Rows</span>
                <div className="flex items-center gap-1.5">
                  <button
                    id="btn-table-rows-dec"
                    type="button"
                    disabled={slide.rows.length <= MIN_TABLE_ROWS}
                    onClick={() =>
                      onUpdateSlide(
                        resizeTableSlide(slide, slide.headers.length, slide.rows.length - 1),
                      )
                    }
                    aria-label="Remove row"
                    className="rounded border border-[#253D63] bg-[#0B172A] p-0.5 text-slate-200 hover:border-[#B91C1C] disabled:opacity-40"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    id="table-rows-count"
                    className="w-5 text-center font-mono text-xs font-bold text-white"
                  >
                    {slide.rows.length}
                  </span>
                  <button
                    id="btn-table-rows-inc"
                    type="button"
                    disabled={slide.rows.length >= MAX_TABLE_ROWS}
                    onClick={() =>
                      onUpdateSlide(
                        resizeTableSlide(slide, slide.headers.length, slide.rows.length + 1),
                      )
                    }
                    aria-label="Add row"
                    className="rounded border border-[#253D63] bg-[#0B172A] p-0.5 text-slate-200 hover:border-[#B91C1C] disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={slide.highlightFirstColumn !== false}
                onChange={(e) =>
                  onUpdateSlide({ ...slide, highlightFirstColumn: e.target.checked })
                }
                className="h-3.5 w-3.5 accent-[#B91C1C]"
              />
              <span>Highlight first column (row labels)</span>
            </label>
          </div>

          <div className="space-y-2">
            <div>
              <label htmlFor="input-slide-table-intro" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Intro Note (Optional)
              </label>
              <textarea
                id="input-slide-table-intro"
                rows={2}
                value={slide.introText ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, introText: e.target.value })}
                placeholder="Optional line above the table..."
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
            <div>
              <label htmlFor="input-slide-table-footer" className="mb-1 block text-[11px] font-semibold text-slate-300">
                Footer Note (Optional)
              </label>
              <input
                id="input-slide-table-footer"
                type="text"
                value={slide.footerNote ?? ''}
                onChange={(e) => onUpdateSlide({ ...slide, footerNote: e.target.value })}
                placeholder="Optional key reminder below the table..."
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Column Headers ({slide.headers.length}/{MAX_TABLE_COLUMNS})
              </span>
              {slide.headers.length < MAX_TABLE_COLUMNS && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSlide(
                      resizeTableSlide(slide, slide.headers.length + 1, slide.rows.length),
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-[#0F223D] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  <span>Col</span>
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {slide.headers.map((header, c) => (
                <div key={`tbl-hdr-${c}`} className="flex items-center gap-1.5">
                  <span className="w-5 shrink-0 text-center font-mono text-[10px] font-bold text-slate-400">
                    C{c + 1}
                  </span>
                  <input
                    type="text"
                    value={header}
                    onChange={(e) =>
                      onUpdateSlide({
                        ...slide,
                        headers: slide.headers.map((h, i) => (i === c ? e.target.value : h)),
                      })
                    }
                    placeholder={`Column ${c + 1}`}
                    className="min-w-0 flex-1 rounded-md border border-[#253D63] bg-[#0F223D] px-2 py-1 text-xs text-white outline-none focus:border-[#B91C1C]"
                  />
                  {slide.headers.length > MIN_TABLE_COLUMNS && (
                    <button
                      type="button"
                      aria-label={`Remove column ${c + 1}`}
                      onClick={() => {
                        const nextHeaders = slide.headers.filter((_, i) => i !== c);
                        const nextRows = slide.rows.map((r) =>
                          nextHeaders.map((_, newIdx) => {
                            const oldIdx = newIdx >= c ? newIdx + 1 : newIdx;
                            return r[oldIdx] ?? '';
                          }),
                        );
                        onUpdateSlide({ ...slide, headers: nextHeaders, rows: nextRows });
                      }}
                      className="rounded border border-transparent p-1 text-slate-400 hover:border-red-500/40 hover:text-red-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Rows ({slide.rows.length}/{MAX_TABLE_ROWS})
              </span>
              {slide.rows.length < MAX_TABLE_ROWS && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSlide(
                      resizeTableSlide(slide, slide.headers.length, slide.rows.length + 1),
                    )
                  }
                  className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-[#0F223D] px-2 py-0.5 text-[10px] font-semibold text-sky-200 hover:border-sky-400 hover:text-white"
                >
                  <Plus className="h-3 w-3" />
                  <span>Add Row</span>
                </button>
              )}
            </div>
            <div className="space-y-2">
              {slide.rows.map((row, r) => (
                <div
                  key={`tbl-row-${r}`}
                  className="space-y-1.5 rounded-lg border border-[#253D63] bg-[#0F223D]/80 p-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-red-400">
                      Row {String(r + 1).padStart(2, '0')}
                    </span>
                    {slide.rows.length > MIN_TABLE_ROWS && (
                      <button
                        type="button"
                        aria-label={`Remove row ${r + 1}`}
                        onClick={() =>
                          onUpdateSlide({
                            ...slide,
                            rows: slide.rows.filter((_, idx) => idx !== r),
                          })
                        }
                        className="rounded p-0.5 text-slate-400 hover:text-red-300"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-1">
                    {slide.headers.map((header, c) => (
                      <input
                        key={`tbl-cell-${r}-${c}`}
                        type="text"
                        value={row[c] ?? ''}
                        onChange={(e) => {
                          const nextRows = slide.rows.map((rw, ri) =>
                            ri === r
                              ? slide.headers.map((_, ci) =>
                                  ci === c ? e.target.value : (rw[ci] ?? ''),
                                )
                              : rw,
                          );
                          onUpdateSlide({ ...slide, rows: nextRows });
                        }}
                        placeholder={header.trim() || `Column ${c + 1}`}
                        className="w-full rounded border border-[#253D63] bg-[#0B172A] px-2 py-1 text-[11px] text-white outline-none focus:border-[#B91C1C]"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
