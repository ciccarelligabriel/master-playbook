import {
  Activity,
  BookmarkPlus,
  CircleDot,
  Minus,
  MousePointer2,
  Shield,
  Spline,
  Square,
  Trash2,
  TrendingUp,
  Type,
  Waves,
} from 'lucide-react';
import type {
  CanvasTool,
  LineEnding,
  RouteSegmentStyle,
} from '../../types/playbook';
import { ROUTE_COLOR_SWATCHES } from '../../utils/defaults';

interface ToolPaletteProps {
  activeTool: CanvasTool;
  activeSegmentStyle: RouteSegmentStyle;
  activeColor: string;
  activeEnding: LineEnding;
  activeZoneShape: 'oval' | 'rect';
  hasSelection: boolean;
  canSaveSelectedRoute?: boolean;
  onSelectTool: (tool: CanvasTool) => void;
  onChangeSegmentStyle: (style: RouteSegmentStyle) => void;
  onChangeColor: (color: string) => void;
  onChangeEnding: (ending: LineEnding) => void;
  onChangeZoneShape: (shape: 'oval' | 'rect') => void;
  onSaveSelectedRouteAsTemplate?: () => void;
  onDeleteSelected: () => void;
}

const TOOL_ITEMS: Array<{
  id: CanvasTool;
  label: string;
  shortcut: string;
  icon: typeof MousePointer2;
}> = [
  { id: 'select', label: 'Select / Move', shortcut: 'V', icon: MousePointer2 },
  { id: 'straight', label: 'Straight Route', shortcut: 'R', icon: TrendingUp },
  { id: 'curved', label: 'Curved Route', shortcut: 'C', icon: Spline },
  { id: 'waggle', label: 'Waggle Motion', shortcut: 'M', icon: Waves },
  { id: 'block', label: 'Block Line', shortcut: 'B', icon: Shield },
  { id: 'text', label: 'Text Label', shortcut: 'T', icon: Type },
  { id: 'zone', label: 'Zone Shading', shortcut: 'Z', icon: Square },
];

const SEGMENT_STYLE_ITEMS: Array<{
  id: RouteSegmentStyle;
  label: string;
  shortcut: string;
}> = [
  { id: 'solid', label: 'Solid', shortcut: '1' },
  { id: 'curved', label: 'Curved', shortcut: '2' },
  { id: 'waggle', label: 'Waggle', shortcut: '3' },
  { id: 'dashed', label: 'Dotted', shortcut: '4' },
];

export function ToolPalette({
  activeTool,
  activeSegmentStyle,
  activeColor,
  activeEnding,
  activeZoneShape,
  hasSelection,
  canSaveSelectedRoute,
  onSelectTool,
  onChangeSegmentStyle,
  onChangeColor,
  onChangeEnding,
  onChangeZoneShape,
  onSaveSelectedRouteAsTemplate,
  onDeleteSelected,
}: ToolPaletteProps) {
  const showLineOptions =
    activeTool === 'straight' ||
    activeTool === 'curved' ||
    activeTool === 'waggle' ||
    activeTool === 'block' ||
    hasSelection;

  return (
    <aside
      aria-label="Drawing Tool Palette"
      className="flex w-52 shrink-0 flex-col justify-between overflow-y-auto border-r border-[#253D63] bg-[#0F223D] p-2.5"
    >
      <div className="space-y-2.5">
        <div>
          <p className="mb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Tools
          </p>
          <div className="space-y-0.5">
            {TOOL_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTool === item.id;
              return (
                <button
                  key={item.id}
                  id={`tool-${item.id}`}
                  type="button"
                  onClick={() => onSelectTool(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#B91C1C] text-white shadow'
                      : 'text-slate-300 hover:bg-[#162C4E] hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </span>
                  <kbd
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? 'bg-black/25 text-white' : 'bg-[#0B172A] text-slate-400'
                    }`}
                  >
                    {item.shortcut}
                  </kbd>
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Swatches (6 Distinct Colors) */}
        <div>
          <p className="mb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Read &amp; Route Color
          </p>
          <div className="grid grid-cols-2 gap-1">
            {ROUTE_COLOR_SWATCHES.map((sw) => {
              const selected = activeColor.toUpperCase() === sw.color.toUpperCase();
              return (
                <button
                  key={sw.color}
                  type="button"
                  title={sw.fullLabel}
                  onClick={() => onChangeColor(sw.color)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition ${
                    selected
                      ? 'border-white bg-[#162C4E] text-white shadow'
                      : 'border-[#253D63] bg-[#0B172A]/70 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: sw.color }}
                  />
                  <span className="truncate">{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unified Segment Style (switchable mid-draw) + Line Endings */}
        {showLineOptions && (
          <>
            <div>
              <p className="mb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                Line Style (Mid-Route)
              </p>
              <div className="grid grid-cols-2 gap-1">
                {SEGMENT_STYLE_ITEMS.map((item) => {
                  const active = activeSegmentStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`style-${item.id}`}
                      type="button"
                      onClick={() => onChangeSegmentStyle(item.id)}
                      className={`flex items-center justify-between rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-red-500 bg-[#B91C1C] text-white'
                          : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span>{item.label}</span>
                      <kbd className="font-mono text-[9px] opacity-75">
                        {item.shortcut}
                      </kbd>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                Line Ending
              </p>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'arrow', label: 'Arrow', icon: TrendingUp },
                    { id: 't-cap', label: 'T-Cap', icon: Activity },
                    { id: 'dot', label: 'Dot', icon: CircleDot },
                    { id: 'none', label: 'None', icon: Minus },
                  ] as const
                ).map((end) => {
                  const Icon = end.icon;
                  const active = activeEnding === end.id;
                  return (
                    <button
                      key={end.id}
                      type="button"
                      onClick={() => onChangeEnding(end.id)}
                      className={`flex items-center justify-center gap-1 rounded-md border py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'border-red-500 bg-[#B91C1C] text-white'
                          : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{end.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Zone Shape */}
        {activeTool === 'zone' && (
          <div>
            <p className="mb-1 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              Zone Shape
            </p>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onChangeZoneShape('oval')}
                className={`rounded-md border py-1 text-[11px] font-semibold ${
                  activeZoneShape === 'oval'
                    ? 'border-red-500 bg-[#B91C1C] text-white'
                    : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                }`}
              >
                Oval
              </button>
              <button
                type="button"
                onClick={() => onChangeZoneShape('rect')}
                className={`rounded-md border py-1 text-[11px] font-semibold ${
                  activeZoneShape === 'rect'
                    ? 'border-red-500 bg-[#B91C1C] text-white'
                    : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                }`}
              >
                Rectangle
              </button>
            </div>
          </div>
        )}

        {canSaveSelectedRoute && onSaveSelectedRouteAsTemplate && (
          <button
            id="btn-save-selected-route-template"
            type="button"
            onClick={onSaveSelectedRouteAsTemplate}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-950/50 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-900/60 hover:text-white"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>Save Route Template</span>
          </button>
        )}

        {hasSelection && (
          <button
            id="btn-delete-selected-element"
            type="button"
            onClick={onDeleteSelected}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/50 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-900/60 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete Selected</span>
          </button>
        )}
      </div>

      {/* Compact Tip */}
      <p className="mt-2 border-t border-[#253D63] pt-2 text-[10px] leading-snug text-slate-400">
        Click route stem to branch · Switch 1–4 mid-draw ·{' '}
        <kbd className="rounded bg-[#0B172A] px-1 font-mono">Enter</kbd> finishes.
      </p>
    </aside>
  );
}
