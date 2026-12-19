import { ExternalLink, Grid2x2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DEFAULT_PASS_TEMPO_BUCKETS,
  DEFAULT_PROTECTIONS,
  DEFAULT_RUN_SCHEMES,
  PLAY_CATEGORIES,
  type InstallSlide,
  type PlayCategory,
  type PlayDocument,
  type PlayGridLayout,
} from '../../types/playbook';
import { getPlayCategory } from '../../utils/defaults';
import { getGridSlotCapacity, getSlideTypeLabel } from '../../utils/installDeck';

interface SlideInspectorProps {
  slide: InstallSlide | null;
  plays: PlayDocument[];
  onUpdateSlide: (updated: InstallSlide) => void;
  onOpenPlayInEditor: (playId: string) => void;
}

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

function CategoryFilterPills({
  value,
  onChange,
}: {
  value: PlayCategory | 'All';
  onChange: (next: PlayCategory | 'All') => void;
}) {
  const options: Array<PlayCategory | 'All'> = ['All', ...PLAY_CATEGORIES];
  return (
    <div className="mb-2 flex flex-wrap gap-1">
      {options.map((opt) => {
        const active = value === opt;
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onChange(opt)}
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
              active
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            {opt === 'Pass Protection' ? 'Prot.' : opt}
          </button>
        );
      })}
    </div>
  );
}

export function SlideInspector({
  slide,
  plays,
  onUpdateSlide,
  onOpenPlayInEditor,
}: SlideInspectorProps) {
  const [gridSearch, setGridSearch] = useState('');
  const [pickerCategory, setPickerCategory] = useState<PlayCategory | 'All'>('All');

  const categoryFilteredPlays = useMemo(() => {
    if (pickerCategory === 'All') return plays;
    return plays.filter((p) => getPlayCategory(p.metadata) === pickerCategory);
  }, [pickerCategory, plays]);

  const filteredGridPlays = useMemo(() => {
    const q = gridSearch.trim().toLowerCase();
    if (!q) return categoryFilteredPlays;
    return categoryFilteredPlays.filter(
      (p) =>
        p.metadata.name.toLowerCase().includes(q) ||
        p.metadata.formationName.toLowerCase().includes(q) ||
        p.metadata.family.toLowerCase().includes(q) ||
        getPlayCategory(p.metadata).toLowerCase().includes(q),
    );
  }, [categoryFilteredPlays, gridSearch]);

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

  return (
    <aside className="flex w-full shrink-0 flex-col overflow-y-auto border-t border-[#253D63] bg-[#0F223D] p-4 lg:w-72 lg:border-t-0 lg:border-l xl:w-80">
      <div className="mb-4 flex items-center justify-between border-b border-[#253D63] pb-3">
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

      {slide.type === 'cover' && (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="input-slide-cover-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-cover-level"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-cover-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
        </div>
      )}

      {slide.type === 'section-divider' && (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="input-slide-divider-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-divider-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-intro-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-intro-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-intro-badge"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-intro-overview"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-intro-bullets"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Key Points (One per line, up to 6)
            </label>
            <textarea
              id="input-slide-intro-bullets"
              rows={5}
              value={slide.bulletPoints.join('\n')}
              onChange={(e) =>
                onUpdateSlide({
                  ...slide,
                  bulletPoints: e.target.value.split('\n'),
                })
              }
              placeholder="Enter one coaching point per line..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label
              htmlFor="input-slide-intro-callout-title"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Callout Title (Optional)
            </label>
            <input
              id="input-slide-intro-callout-title"
              type="text"
              value={slide.calloutTitle ?? ''}
              onChange={(e) =>
                onUpdateSlide({ ...slide, calloutTitle: e.target.value })
              }
              placeholder="e.g., Non-Negotiable"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label
              htmlFor="input-slide-intro-callout-body"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Callout Message
            </label>
            <textarea
              id="input-slide-intro-callout-body"
              rows={2}
              value={slide.calloutBody ?? ''}
              onChange={(e) =>
                onUpdateSlide({ ...slide, calloutBody: e.target.value })
              }
              placeholder="One headline coaching reminder..."
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'two-column-notes' && (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="input-slide-2col-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-2col-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label
              htmlFor="input-slide-2col-left-heading"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Left Column Heading
            </label>
            <input
              id="input-slide-2col-left-heading"
              type="text"
              value={slide.leftHeading}
              onChange={(e) =>
                onUpdateSlide({ ...slide, leftHeading: e.target.value })
              }
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label
              htmlFor="input-slide-2col-left-body"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Left Column Bullets (One per line)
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
            <label
              htmlFor="input-slide-2col-right-heading"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Right Column Heading
            </label>
            <input
              id="input-slide-2col-right-heading"
              type="text"
              value={slide.rightHeading}
              onChange={(e) =>
                onUpdateSlide({ ...slide, rightHeading: e.target.value })
              }
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
            <label
              htmlFor="input-slide-2col-right-body"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Right Column Bullets (One per line)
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
            <label
              htmlFor="input-slide-2col-footer"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Footer Note (Optional)
            </label>
            <input
              id="input-slide-2col-footer"
              type="text"
              value={slide.footerNote ?? ''}
              onChange={(e) =>
                onUpdateSlide({ ...slide, footerNote: e.target.value })
              }
              placeholder="e.g., Film clip reference or practice drill cue"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'diagram-notes' && (
        <div className="space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">
              Filter Diagram Picker
            </span>
            <CategoryFilterPills value={pickerCategory} onChange={setPickerCategory} />
            <label
              htmlFor="select-slide-diag-play-id"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Assigned Diagram
            </label>
            <select
              id="select-slide-diag-play-id"
              value={slide.playId}
              onChange={(e) => onUpdateSlide({ ...slide, playId: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            >
              {categoryFilteredPlays.length === 0 && (
                <option value="">No items in this category</option>
              )}
              {categoryFilteredPlays.map((p) => (
                <option key={p.id} value={p.id}>
                  [{getPlayCategory(p.metadata)}] {p.metadata.name}
                </option>
              ))}
            </select>
          </div>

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

          <div>
            <label
              htmlFor="input-slide-diag-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-diag-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-diag-notes-heading"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Notes Heading
            </label>
            <input
              id="input-slide-diag-notes-heading"
              type="text"
              value={slide.notesHeading}
              onChange={(e) =>
                onUpdateSlide({ ...slide, notesHeading: e.target.value })
              }
              placeholder="Concept Teaching Points"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label
              htmlFor="input-slide-diag-body"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Custom Teaching Notes (Each line = bullet)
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

          <div>
            <label
              htmlFor="input-slide-diag-highlight"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Coaching Emphasis Box (Optional)
            </label>
            <textarea
              id="input-slide-diag-highlight"
              rows={2}
              value={slide.highlightBox ?? ''}
              onChange={(e) =>
                onUpdateSlide({ ...slide, highlightBox: e.target.value })
              }
              placeholder="Highlight one must-remember rule or adjustment..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'play-card' && (
        <div className="space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">
              Filter by Category
            </span>
            <CategoryFilterPills value={pickerCategory} onChange={setPickerCategory} />
            <label
              htmlFor="select-slide-play-id"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Assigned Master Play
            </label>
            <select
              id="select-slide-play-id"
              value={slide.playId}
              onChange={(e) => onUpdateSlide({ ...slide, playId: e.target.value })}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-[#B91C1C]"
            >
              {categoryFilteredPlays.length === 0 && (
                <option value="">No items in this category</option>
              )}
              {categoryFilteredPlays.map((p) => (
                <option key={p.id} value={p.id}>
                  [{getPlayCategory(p.metadata)}] {p.metadata.name} ({p.metadata.formationName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="input-slide-title-override"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Per-Install Title Override
            </label>
            <input
              id="input-slide-title-override"
              type="text"
              value={slide.titleOverride ?? ''}
              onChange={(e) =>
                onUpdateSlide({
                  ...slide,
                  titleOverride: e.target.value,
                })
              }
              placeholder="Leave blank to use Master Play name"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              Overrides the slide header for this install deck only — the Master Library play
              name stays unchanged.
            </p>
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
            <label
              htmlFor="input-slide-cmp-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-cmp-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">
              Filter Diagram Pickers
            </span>
            <CategoryFilterPills value={pickerCategory} onChange={setPickerCategory} />
          </div>

          <div className="space-y-2 rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
            <label
              htmlFor="select-slide-cmp-left-play"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Left Diagram
            </label>
            <select
              id="select-slide-cmp-left-play"
              value={slide.leftPlayId}
              onChange={(e) => onUpdateSlide({ ...slide, leftPlayId: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            >
              {categoryFilteredPlays.length === 0 && (
                <option value="">No items in this category</option>
              )}
              {categoryFilteredPlays.map((p) => (
                <option key={p.id} value={p.id}>
                  [{getPlayCategory(p.metadata)}] {p.metadata.name}
                </option>
              ))}
            </select>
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
            <label
              htmlFor="select-slide-cmp-right-play"
              className="block text-[11px] font-semibold text-slate-300"
            >
              Right Diagram
            </label>
            <select
              id="select-slide-cmp-right-play"
              value={slide.rightPlayId}
              onChange={(e) => onUpdateSlide({ ...slide, rightPlayId: e.target.value })}
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            >
              {categoryFilteredPlays.length === 0 && (
                <option value="">No items in this category</option>
              )}
              {categoryFilteredPlays.map((p) => (
                <option key={p.id} value={p.id}>
                  [{getPlayCategory(p.metadata)}] {p.metadata.name}
                </option>
              ))}
            </select>
            <input
              id="input-slide-cmp-right-caption"
              type="text"
              value={slide.rightCaption}
              onChange={(e) =>
                onUpdateSlide({ ...slide, rightCaption: e.target.value })
              }
              placeholder="Right caption (optional)"
              className="w-full rounded-md border border-[#253D63] bg-[#0F223D] px-2.5 py-1.5 text-xs text-white outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div>
            <label
              htmlFor="input-slide-cmp-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
              Key Differences / Coaching Notes
            </label>
            <textarea
              id="input-slide-cmp-notes"
              rows={3}
              value={slide.comparisonNotes}
              onChange={(e) =>
                onUpdateSlide({ ...slide, comparisonNotes: e.target.value })
              }
              placeholder="Explain what changes between the left and right diagrams..."
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#B91C1C]"
            />
          </div>
        </div>
      )}

      {slide.type === 'play-grid' && (
        <div className="space-y-4">
          <div>
            <label
              htmlFor="input-slide-grid-title"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <label
              htmlFor="input-slide-grid-subtitle"
              className="mb-1.5 block text-xs font-semibold text-slate-300"
            >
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
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">
              Grid Layout
            </span>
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
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Plays in Grid ({slide.playIds.length} /{' '}
                {getGridSlotCapacity(slide.gridLayout)})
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

            <CategoryFilterPills value={pickerCategory} onChange={setPickerCategory} />

            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                id="input-grid-play-search"
                type="text"
                value={gridSearch}
                onChange={(e) => setGridSearch(e.target.value)}
                placeholder="Filter plays..."
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] py-1.5 pr-2.5 pl-8 text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
              />
            </div>

            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {filteredGridPlays.length === 0 ? (
                <div className="rounded-lg border border-[#253D63] bg-[#0B172A] p-3 text-center text-xs text-slate-400">
                  No plays available.
                </div>
              ) : (
                filteredGridPlays.map((play) => {
                  const checked = slide.playIds.includes(play.id);
                  const capacity = getGridSlotCapacity(slide.gridLayout);
                  const atCapacity = !checked && slide.playIds.length >= capacity;

                  return (
                    <label
                      key={play.id}
                      htmlFor={`checkbox-grid-play-${play.id}`}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                        checked
                          ? 'border-[#B91C1C] bg-[#162C4E] text-white'
                          : atCapacity
                            ? 'cursor-not-allowed border-[#253D63]/60 bg-[#0B172A]/40 text-slate-500'
                            : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <input
                        id={`checkbox-grid-play-${play.id}`}
                        type="checkbox"
                        checked={checked}
                        disabled={atCapacity}
                        onChange={() => {
                          const nextIds = checked
                            ? slide.playIds.filter((id) => id !== play.id)
                            : [...slide.playIds, play.id].slice(0, capacity);
                          onUpdateSlide({ ...slide, playIds: nextIds });
                        }}
                        className="accent-[#B91C1C]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{play.metadata.name}</div>
                        <div className="truncate text-[10px] text-slate-400">
                          {getPlayCategory(play.metadata)} · {play.metadata.formationName} ·{' '}
                          {play.metadata.personnel}
                        </div>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
