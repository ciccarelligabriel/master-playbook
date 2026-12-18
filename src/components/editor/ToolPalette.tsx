import {
  Activity,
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
import type { CanvasTool, LineEnding, WaggleStyle } from '../../types/playbook';
import { ROUTE_COLOR_SWATCHES } from '../../utils/defaults';

interface ToolPaletteProps {
  activeTool: CanvasTool;
  activeColor: string;
  activeEnding: LineEnding;
  activeWaggleStyle: WaggleStyle;
  activeZoneShape: 'oval' | 'rect';
  hasSelection: boolean;
  onSelectTool: (tool: CanvasTool) => void;
  onChangeColor: (color: string) => void;
  onChangeEnding: (ending: LineEnding) => void;
  onChangeWaggleStyle: (style: WaggleStyle) => void;
  onChangeZoneShape: (shape: 'oval' | 'rect') => void;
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

export function ToolPalette({
  activeTool,
  activeColor,
  activeEnding,
  activeWaggleStyle,
  activeZoneShape,
  hasSelection,
  onSelectTool,
  onChangeColor,
  onChangeEnding,
  onChangeWaggleStyle,
  onChangeZoneShape,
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
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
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

        {/* Color Swatches */}
        <div>
          <p className="mb-1.5 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Read &amp; Route Color
          </p>
          <div className="space-y-1">
            {ROUTE_COLOR_SWATCHES.map((sw) => {
              const selected = activeColor.toUpperCase() === sw.color.toUpperCase();
              return (
                <button
                  key={sw.color}
                  type="button"
                  onClick={() => onChangeColor(sw.color)}
                  className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-[11px] font-medium transition ${
                    selected
                      ? 'border-white bg-[#162C4E] text-white'
                      : 'border-[#253D63] bg-[#0B172A]/70 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: sw.color }}
                  />
                  <span>{sw.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Line Endings */}
        {showLineOptions && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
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
        )}

        {/* Waggle Motion Style */}
        {activeTool === 'waggle' && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              Waggle Line Style
            </p>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => onChangeWaggleStyle('zigzag')}
                className={`rounded-md border py-1 text-[11px] font-semibold ${
                  activeWaggleStyle === 'zigzag'
                    ? 'border-red-500 bg-[#B91C1C] text-white'
                    : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                }`}
              >
                Zigzag
              </button>
              <button
                type="button"
                onClick={() => onChangeWaggleStyle('dashed')}
                className={`rounded-md border py-1 text-[11px] font-semibold ${
                  activeWaggleStyle === 'dashed'
                    ? 'border-red-500 bg-[#B91C1C] text-white'
                    : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                }`}
              >
                Dashed
              </button>
            </div>
          </div>
        )}

        {/* Zone Shape */}
        {activeTool === 'zone' && (
          <div>
            <p className="mb-1.5 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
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
        Dbl-click or <kbd className="rounded bg-[#0B172A] px-1 font-mono">Enter</kbd> to
        finish line. Dbl-click player to edit.
      </p>
    </aside>
  );
}
