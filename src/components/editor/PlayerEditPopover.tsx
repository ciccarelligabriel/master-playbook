import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { PLAYER_COLOR_SWATCHES } from '../../utils/defaults';

export interface EditingPlayerTarget {
  kind: 'offense' | 'defense';
  id: string;
  label: string;
  shape?: 'square' | 'circle';
  fill: string;
  stroke: string;
  textColor: string;
}

interface PlayerEditPopoverProps {
  target: EditingPlayerTarget;
  onSave: (updates: {
    label: string;
    shape?: 'square' | 'circle';
    fill: string;
    stroke: string;
    textColor: string;
  }) => void;
  onClose: () => void;
}

export function PlayerEditPopover({ target, onSave, onClose }: PlayerEditPopoverProps) {
  const [label, setLabel] = useState(target.label);
  const [shape, setShape] = useState<'square' | 'circle'>(target.shape ?? 'circle');
  const [isFilled, setIsFilled] = useState(target.fill !== '#FFFFFF');
  const [accentColor, setAccentColor] = useState(
    target.fill === '#FFFFFF' ? target.stroke : target.fill,
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanedLabel = label.trim().slice(0, 6) || target.label;
    const nextFill = isFilled ? accentColor : '#FFFFFF';
    const nextStroke = accentColor;
    const nextTextColor = isFilled ? '#FFFFFF' : accentColor;
    onSave({
      label: cleanedLabel,
      shape: target.kind === 'offense' ? shape : undefined,
      fill: nextFill,
      stroke: nextStroke,
      textColor: nextTextColor,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-player-title"
        className="w-full max-w-xs rounded-2xl border border-[#253D63] bg-[#0F223D] p-5 shadow-2xl"
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 id="edit-player-title" className="text-sm font-bold text-white">
            Edit {target.kind === 'offense' ? 'Offensive' : 'Defensive'} Player
          </h2>
          <button
            type="button"
            aria-label="Close player editor"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="input-player-label"
              className="mb-1 block text-xs font-semibold text-slate-300"
            >
              Player Label
            </label>
            <input
              id="input-player-label"
              type="text"
              maxLength={6}
              autoFocus
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm font-bold text-white outline-none focus:border-red-500"
            />
          </div>

          {target.kind === 'offense' && (
            <>
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Icon Shape
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShape('circle')}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                      shape === 'circle'
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                    }`}
                  >
                    Circle (Skill)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShape('square')}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                      shape === 'square'
                        ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                        : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                    }`}
                  >
                    Square (OL)
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Fill Style &amp; Color
                </span>
                <div className="mb-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsFilled(false)}
                    className={`rounded-lg border py-1 text-xs font-semibold ${
                      !isFilled
                        ? 'border-white bg-white text-[#0F223D]'
                        : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                    }`}
                  >
                    Outline
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFilled(true)}
                    className={`rounded-lg border py-1 text-xs font-semibold ${
                      isFilled
                        ? 'border-white bg-white text-[#0F223D]'
                        : 'border-[#253D63] bg-[#0B172A] text-slate-300'
                    }`}
                  >
                    Solid Fill
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {PLAYER_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Color ${swatch}`}
                      onClick={() => setAccentColor(swatch)}
                      style={{ backgroundColor: swatch }}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition ${
                        accentColor === swatch ? 'border-white scale-110' : 'border-transparent'
                      }`}
                    >
                      {accentColor === swatch && <Check className="h-3.5 w-3.5 text-white" />}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#253D63] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              id="btn-save-player-edit"
              type="submit"
              className="rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B]"
            >
              Apply
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
