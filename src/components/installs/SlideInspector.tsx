import { ExternalLink, Grid2x2, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PASS_TEMPO_BUCKETS,
  PROTECTIONS,
  RUN_SCHEMES,
  type InstallSlide,
  type PlayDocument,
  type PlayGridLayout,
} from '../../types/playbook';
import { getGridSlotCapacity, getSlideTypeLabel } from '../../utils/installDeck';

interface SlideInspectorProps {
  slide: InstallSlide | null;
  plays: PlayDocument[];
  onUpdateSlide: (updated: InstallSlide) => void;
  onOpenPlayInEditor: (playId: string) => void;
}

export function SlideInspector({
  slide,
  plays,
  onUpdateSlide,
  onOpenPlayInEditor,
}: SlideInspectorProps) {
  const [gridSearch, setGridSearch] = useState('');

  const filteredGridPlays = useMemo(() => {
    const q = gridSearch.trim().toLowerCase();
    if (!q) return plays;
    return plays.filter(
      (p) =>
        p.metadata.name.toLowerCase().includes(q) ||
        p.metadata.formationName.toLowerCase().includes(q) ||
        p.metadata.family.toLowerCase().includes(q),
    );
  }, [gridSearch, plays]);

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
              {RUN_SCHEMES.map((scheme) => (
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
              {PASS_TEMPO_BUCKETS.map((bucket) => (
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
              {PROTECTIONS.map((prot) => (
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

      {slide.type === 'play-card' && (
        <div className="space-y-4">
          <div>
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
              {plays.length === 0 && <option value="">No plays in library</option>}
              {plays.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.metadata.name} ({p.metadata.formationName})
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
              placeholder="e.g., Base 3×2 & 3×3 Calls"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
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
                          {play.metadata.formationName} · {play.metadata.tier}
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
