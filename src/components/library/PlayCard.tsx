import {
  Check,
  Copy,
  FlipHorizontal2,
  FolderPlus,
  PenTool,
  Star,
  Trash2,
} from 'lucide-react';
import type { PlayDocument } from '../../types/playbook';
import {
  getPlayCategory,
  getShortMotionType,
  getShortRunScheme,
  isRunOptionPlay,
} from '../../utils/defaults';

interface PlayCardProps {
  play: PlayDocument;
  thumbnailUrl?: string;
  selected: boolean;
  isCoachView?: boolean;
  isMasterPlay?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (playId: string) => void;
  onToggleSelect: (playId: string) => void;
  onOpenEditor: (playId: string) => void;
  onDuplicate: (playId: string) => void;
  onFlipCopy: (playId: string) => void;
  onAddToInstall: (playId: string) => void;
  onRequestDelete: (play: PlayDocument) => void;
}

const TEMPO_BADGE_STYLES: Record<string, string> = {
  Run: 'bg-amber-100 text-amber-900 border-amber-300',
  Quick: 'bg-sky-100 text-sky-900 border-sky-300',
  Intermediate: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  Deep: 'bg-red-100 text-red-900 border-red-300',
  Screen: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  RPO: 'bg-teal-100 text-teal-900 border-teal-300',
};

export function PlayCard({
  play,
  thumbnailUrl,
  selected,
  isCoachView,
  isMasterPlay,
  isFavorite = false,
  onToggleFavorite,
  onToggleSelect,
  onOpenEditor,
  onDuplicate,
  onFlipCopy,
  onAddToInstall,
  onRequestDelete,
}: PlayCardProps) {
  const m = play.metadata;
  const category = getPlayCategory(m);
  const isRun = category === 'Run';
  const isFlip = m.direction === 'Flip (Boundary)';
  const formTags = (m.formationTags ?? []).slice(0, 3);
  const conceptTags = (m.conceptTags ?? []).slice(0, 2);
  const isReadOnlyMaster = Boolean(isCoachView && isMasterPlay);

  return (
    <article
      data-testid={`play-card-${play.id}`}
      className={`group relative flex flex-col overflow-hidden rounded-xl border bg-[#0F223D] shadow-md transition ${
        selected
          ? 'border-[#B91C1C] ring-2 ring-[#B91C1C]/60'
          : 'border-[#253D63] hover:border-slate-400/70'
      }`}
    >
      {/* Crisp White PNG Diagram Preview framed on dark surface */}
      <div className="relative aspect-[1300/720] w-full overflow-hidden border-b border-[#253D63] bg-[#0B172A]">
        <button
          type="button"
          onClick={() => onOpenEditor(play.id)}
          aria-label={`Open ${m.name} in editor`}
          className="block h-full w-full p-1.5 focus:outline-none"
        >
          {thumbnailUrl ? (
            <img
              src={thumbnailUrl}
              alt={`${m.name} diagram`}
              className="h-full w-full rounded-md object-contain shadow-sm transition duration-200 group-hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded border border-dashed border-slate-600 bg-slate-900/50 text-xs font-medium text-slate-400">
              No PNG preview yet
            </div>
          )}
        </button>

        {/* Bulk-selection checkbox */}
        <button
          type="button"
          aria-label={`Select ${m.name}`}
          aria-pressed={selected}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect(play.id);
          }}
          className={`absolute top-2.5 left-2.5 flex h-6 w-6 items-center justify-center rounded-md border shadow-sm transition ${
            selected
              ? 'border-[#B91C1C] bg-[#B91C1C] text-white opacity-100'
              : 'border-slate-300 bg-white/95 text-transparent opacity-85 hover:border-slate-500 group-hover:opacity-100'
          }`}
        >
          <Check className="h-3.5 w-3.5 stroke-[3]" />
        </button>

        {/* Direction Pill & optional Master/Local badge */}
        <div className="pointer-events-none absolute top-2.5 right-2.5 flex items-center gap-1">
          {isCoachView && (
            <span
              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                isMasterPlay
                  ? 'border-sky-300 bg-sky-100 text-sky-900'
                  : 'border-emerald-300 bg-emerald-100 text-emerald-900'
              }`}
            >
              {isMasterPlay ? 'Master' : 'Local'}
            </span>
          )}
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
              isFlip
                ? 'border border-amber-300 bg-amber-100 text-amber-900'
                : 'border border-slate-300 bg-slate-100 text-slate-700'
            }`}
          >
            {isFlip ? 'Flip' : 'Base'}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenEditor(play.id)}
              className="text-left text-sm font-bold leading-snug text-white hover:text-red-300"
            >
              {m.name}
            </button>
            {onToggleFavorite && (
              <button
                id={`btn-favorite-play-${play.id}`}
                type="button"
                aria-label={
                  isFavorite ? `Remove ${m.name} from favorites` : `Favorite ${m.name}`
                }
                aria-pressed={isFavorite}
                title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(play.id);
                }}
                className={`shrink-0 rounded-md border p-1 transition ${
                  isFavorite
                    ? 'border-amber-400/60 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    : 'border-transparent text-slate-400 hover:border-[#253D63] hover:bg-[#162C4E] hover:text-amber-300'
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
                />
              </button>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-400">
            {[m.formationName || 'Custom Alignment', m.family].filter(Boolean).join(' · ')}
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {isRun ? (
              <>
                <span className="rounded border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900 uppercase">
                  {getShortRunScheme(m.runScheme)}
                </span>
                {isRunOptionPlay(m.runOption) && (
                  <span className="rounded border border-teal-300 bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-900 uppercase">
                    {m.runOption}
                  </span>
                )}
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.personnel}
                </span>
              </>
            ) : category === 'Formation' ? (
              <>
                <span className="rounded border border-sky-300 bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-900 uppercase">
                  Formation
                </span>
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.routeStructure}
                </span>
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.personnel}
                </span>
              </>
            ) : category === 'Motion' ? (
              <>
                <span className="rounded border border-violet-300 bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-900 uppercase">
                  Motion
                </span>
                <span className="rounded border border-violet-500/40 bg-violet-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                  {getShortMotionType(m.motionType)}
                </span>
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.personnel}
                </span>
              </>
            ) : category === 'Pass Protection' ? (
              <>
                <span className="rounded border border-emerald-300 bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900 uppercase">
                  Protection
                </span>
                <span className="rounded border border-emerald-500/40 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                  {m.protection}
                </span>
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.personnel}
                </span>
              </>
            ) : (
              <>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                    TEMPO_BADGE_STYLES[m.tempoBucket] ?? 'bg-slate-100 text-slate-800 border-slate-300'
                  }`}
                >
                  {m.tempoBucket}
                </span>
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.routeStructure}
                </span>
                <span className="rounded border border-[#253D63] bg-[#0B172A] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-200">
                  {m.personnel}
                </span>
              </>
            )}
            {formTags.map((tag) => (
              <span
                key={`ft-${tag}`}
                className="rounded border border-sky-500/40 bg-sky-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200"
              >
                {tag}
              </span>
            ))}
            {conceptTags.map((tag) => (
              <span
                key={`ct-${tag}`}
                className="rounded border border-indigo-500/40 bg-indigo-950/70 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-200"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Quick Action Row */}
        <div className="flex items-center justify-between gap-1 border-t border-[#253D63]/80 pt-2.5">
            <button
              type="button"
              onClick={() => onOpenEditor(play.id)}
              title={isReadOnlyMaster ? 'Open in Editor (save copy locally)' : 'Open in Play Editor'}
              className="flex items-center gap-1 rounded-md bg-[#162C4E] px-2.5 py-1.5 text-[11px] font-semibold text-slate-100 transition hover:bg-[#1E3A64]"
            >
              <PenTool className="h-3 w-3" />
              <span>{isReadOnlyMaster ? 'View / Copy' : 'Edit'}</span>
            </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onDuplicate(play.id)}
              title="Duplicate play"
              aria-label={`Duplicate ${m.name}`}
              className="rounded-md p-1.5 text-slate-300 transition hover:bg-[#162C4E] hover:text-white"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onFlipCopy(play.id)}
              title="1-Click Mirror / Flip (Create Flip Copy)"
              aria-label={`Create Flip copy of ${m.name}`}
              className="rounded-md p-1.5 text-slate-300 transition hover:bg-[#162C4E] hover:text-amber-300"
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onAddToInstall(play.id)}
              title="Add to Install Deck"
              aria-label={`Add ${m.name} to Install`}
              className="rounded-md p-1.5 text-slate-300 transition hover:bg-[#162C4E] hover:text-emerald-300"
            >
              <FolderPlus className="h-3.5 w-3.5" />
            </button>
            {!isReadOnlyMaster && (
              <button
                type="button"
                onClick={() => onRequestDelete(play)}
                title="Delete play"
                aria-label={`Delete ${m.name}`}
                className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-950/70 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
