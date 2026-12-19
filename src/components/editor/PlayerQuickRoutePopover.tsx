import {
  BookmarkPlus,
  FlipHorizontal2,
  Pencil,
  Search,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  TEMPLATE_POSITIONS,
  type PlayPlayer,
  type RouteTemplate,
  type TemplatePosition,
} from '../../types/playbook';
import {
  ROUTE_TEMPLATE_CATEGORIES,
  getRouteTemplatePositions,
  inferPlayerTemplatePosition,
} from '../../utils/templates';

interface PlayerQuickRoutePopoverProps {
  player: PlayPlayer;
  anchorX: number;
  anchorY: number;
  containerWidth: number;
  containerHeight: number;
  routeTemplates: RouteTemplate[];
  hasExistingRoute: boolean;
  onApplyRoute: (template: RouteTemplate, flipHorizontal: boolean) => void;
  onDeleteRouteTemplate: (templateId: string) => void;
  onClearPlayerRoutes: () => void;
  onSavePlayerRouteAsTemplate: () => void;
  onStartDrawRoute?: () => void;
  onEditPlayer: () => void;
  onClose: () => void;
}

export function PlayerQuickRoutePopover({
  player,
  anchorX,
  anchorY,
  containerWidth,
  containerHeight,
  routeTemplates,
  hasExistingRoute,
  onApplyRoute,
  onDeleteRouteTemplate,
  onClearPlayerRoutes,
  onSavePlayerRouteAsTemplate,
  onStartDrawRoute,
  onEditPlayer,
  onClose,
}: PlayerQuickRoutePopoverProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [positionFilter, setPositionFilter] = useState<TemplatePosition | 'All'>(() =>
    inferPlayerTemplatePosition(player),
  );
  const [flipHorizontal, setFlipHorizontal] = useState(false);

  const isCoarsePointer =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(pointer: coarse)').matches);

  const popoverW = Math.min(284, Math.max(220, containerWidth - 16));
  const popoverH = Math.min(330, Math.max(220, containerHeight - 16));
  const left = Math.max(
    8,
    Math.min(anchorX + 20, Math.max(8, containerWidth - popoverW - 8)),
  );
  const top = Math.max(
    8,
    Math.min(anchorY - 40, Math.max(8, containerHeight - popoverH - 8)),
  );

  const categories = useMemo(() => {
    const set = new Set<string>(ROUTE_TEMPLATE_CATEGORIES);
    for (const tpl of routeTemplates) {
      if (tpl.category.trim()) set.add(tpl.category.trim());
    }
    return ['All', ...Array.from(set)];
  }, [routeTemplates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return routeTemplates.filter((tpl) => {
      if (positionFilter !== 'All') {
        const positions = getRouteTemplatePositions(tpl);
        if (!positions.includes(positionFilter)) return false;
      }
      if (category !== 'All' && tpl.category !== category) return false;
      if (!q) return true;
      const posText = getRouteTemplatePositions(tpl).join(' ').toLowerCase();
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        posText.includes(q)
      );
    });
  }, [routeTemplates, positionFilter, category, search]);

  return (
    <div
      data-testid="player-quick-route-popover"
      style={{ left, top, width: popoverW }}
      className="absolute z-30 flex max-h-[min(340px,calc(100%-1rem))] flex-col overflow-hidden rounded-xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#253D63] bg-[#0B172A]/80 px-2.5 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-white/30 bg-[#162C4E] px-1.5 text-[10px] font-bold text-white">
            {player.label}
          </span>
          <span className="truncate text-[11px] font-bold text-slate-100">
            Quick Route
          </span>
        </div>
        <div className="flex items-center gap-1">
          {onStartDrawRoute && (
            <button
              id="btn-quick-draw-route"
              type="button"
              title="Draw route from this player"
              aria-label="Draw route from this player"
              onClick={onStartDrawRoute}
              className="flex items-center gap-1 rounded-md bg-[#B91C1C] px-2 py-1 text-[10px] font-bold text-white transition hover:bg-[#991B1B]"
            >
              <TrendingUp className="h-3 w-3" />
              <span>Draw</span>
            </button>
          )}
          <button
            type="button"
            title="Edit player label / shape / color"
            aria-label="Edit player"
            onClick={onEditPlayer}
            className="rounded p-1 text-slate-300 hover:bg-[#162C4E] hover:text-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {hasExistingRoute && (
            <>
              <button
                type="button"
                title="Save this player's route as a reusable template"
                aria-label="Save player route as template"
                onClick={onSavePlayerRouteAsTemplate}
                className="rounded p-1 text-sky-300 hover:bg-[#162C4E] hover:text-sky-200"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Clear this player's route"
                aria-label="Clear player route"
                onClick={onClearPlayerRoutes}
                className="rounded p-1 text-red-300 hover:bg-red-950/70 hover:text-red-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Close quick route picker"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-[#162C4E] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Search + Flip */}
      <div className="space-y-1.5 border-b border-[#253D63] p-2">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus={!isCoarsePointer}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search routes..."
              className="w-full rounded-md border border-[#253D63] bg-[#0B172A] py-1 pr-2 pl-6 text-[11px] text-white placeholder-slate-400 outline-none focus:border-red-500"
            />
          </div>
          <button
            type="button"
            aria-pressed={flipHorizontal}
            title="Flip route left/right when inserting"
            onClick={() => setFlipHorizontal((v) => !v)}
            className={`flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
              flipHorizontal
                ? 'border-amber-400 bg-amber-600 text-white'
                : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:text-white'
            }`}
          >
            <FlipHorizontal2 className="h-3 w-3" />
            <span>Flip</span>
          </button>
        </div>

        {/* Position Pills (auto-filtered to tapped player's position) */}
        <div className="flex flex-wrap gap-1">
          {(['All', ...TEMPLATE_POSITIONS] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPositionFilter(pos)}
              className={`rounded border px-1.5 py-0.5 text-[9px] font-bold transition ${
                positionFilter === pos
                  ? 'border-sky-400 bg-sky-600 text-white'
                  : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:text-white'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                category === cat
                  ? 'bg-[#B91C1C] text-white'
                  : 'bg-[#0B172A] text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Route Grid */}
      <div className="flex-1 overflow-y-auto p-2">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-slate-400">
            No matching route templates.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {filtered.map((tpl) => (
              <div
                key={tpl.id}
                className="group relative flex items-center rounded-lg border border-[#253D63] bg-[#0B172A]/85 transition hover:border-red-500/70 hover:bg-[#162C4E]"
              >
                <button
                  type="button"
                  onClick={() => onApplyRoute(tpl, flipHorizontal)}
                  className="min-w-0 flex-1 px-2 py-1.5 pr-6 text-left"
                >
                  <div className="truncate text-[11px] font-semibold text-white">
                    {tpl.name}
                  </div>
                  <div className="truncate text-[9px] text-slate-400">
                    {tpl.category} · {getRouteTemplatePositions(tpl).join('/')}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete route template ${tpl.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteRouteTemplate(tpl.id);
                  }}
                  className="absolute right-1 rounded p-0.5 text-slate-500 opacity-0 transition hover:bg-red-950 hover:text-red-300 group-hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
