import { Plus, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import type { EditableFilterGroupKey, FilterOptionsConfig } from '../../types/playbook';
import { createDefaultFilterOptions } from '../../utils/defaults';

interface FilterManagerModalProps {
  filterOptions: FilterOptionsConfig;
  onSave: (next: FilterOptionsConfig) => Promise<void>;
  onClose: () => void;
}

const FILTER_GROUPS: Array<{
  key: EditableFilterGroupKey;
  label: string;
  placeholder: string;
  description: string;
}> = [
  {
    key: 'formationTags',
    label: 'Formation Tags',
    placeholder: 'e.g., Bunch, Stack, Empty, Trips',
    description: 'Manual tags you can assign to any play or formation (replaces rigid Formation Type).',
  },
  {
    key: 'conceptTags',
    label: 'Concept Tags',
    placeholder: 'e.g., Stick, Mesh, Flood, Duo',
    description: 'Manual tags for passing, run, or protection concepts.',
  },
  {
    key: 'runSchemes',
    label: 'Run Scheme',
    placeholder: 'e.g., Inside Zone, Power, Counter',
    description: 'Options shown in the Run Scheme dropdown and filter bar.',
  },
  {
    key: 'runOptions',
    label: 'Run Option',
    placeholder: 'e.g., Zone Read, RPO, Glitch',
    description: 'Active option tags (shown alongside "None (Base Run)" in the editor).',
  },
  {
    key: 'motionTypes',
    label: 'Motion Type',
    placeholder: 'e.g., Waggle, Jet, Orbit',
    description: 'Options shown for Motion plays.',
  },
  {
    key: 'passTempos',
    label: 'Pass Tempo',
    placeholder: 'e.g., Quick, Dropback, Shot',
    description: 'Options shown for Pass Concept plays.',
  },
  {
    key: 'readFilters',
    label: 'Read Filter',
    placeholder: 'e.g., Pure Progression, Half-Field',
    description: 'QB read structures for Pass Concept plays.',
  },
  {
    key: 'routeStructures',
    label: 'Structure',
    placeholder: 'e.g., 3x2, 3x3, 4x1',
    description: 'Receiver distribution structures.',
  },
  {
    key: 'protections',
    label: 'Protection',
    placeholder: 'e.g., 6-Man, Half-Slide, MAX',
    description: 'Pass protection families.',
  },
  {
    key: 'personnel',
    label: 'Personnel',
    placeholder: 'e.g., 10P, 11P, 21P, 12P',
    description: 'Personnel groupings.',
  },
  {
    key: 'directions',
    label: 'Direction',
    placeholder: 'e.g., Base (Field), Flip (Boundary)',
    description: 'Field / boundary direction labels.',
  },
  {
    key: 'installTeams',
    label: 'Install Teams',
    placeholder: 'e.g., Barons, U18, Varsity',
    description: 'Team labels shown in the Installs Library.',
  },
  {
    key: 'installTopics',
    label: 'Install Topics',
    placeholder: 'e.g., Formations & Motions, Run Game',
    description: 'Topic labels shown in the Installs Library.',
  },
];

export function FilterManagerModal({
  filterOptions,
  onSave,
  onClose,
}: FilterManagerModalProps) {
  const [activeKey, setActiveKey] = useState<EditableFilterGroupKey>('formationTags');
  const [newValue, setNewValue] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const activeGroup =
    FILTER_GROUPS.find((g) => g.key === activeKey) ?? FILTER_GROUPS[0];
  const currentItems = filterOptions[activeKey];

  async function persist(next: FilterOptionsConfig) {
    setIsSaving(true);
    try {
      await onSave(next);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAdd(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = newValue.trim();
    if (!trimmed) return;
    if (currentItems.some((item) => item.toLowerCase() === trimmed.toLowerCase())) {
      setNewValue('');
      return;
    }
    const next: FilterOptionsConfig = {
      ...filterOptions,
      [activeKey]: [...currentItems, trimmed],
    };
    setNewValue('');
    await persist(next);
  }

  async function handleRemove(itemToRemove: string) {
    const next: FilterOptionsConfig = {
      ...filterOptions,
      [activeKey]: currentItems.filter((item) => item !== itemToRemove),
    };
    await persist(next);
  }

  async function handleResetGroup() {
    const defaults = createDefaultFilterOptions();
    const next: FilterOptionsConfig = {
      ...filterOptions,
      [activeKey]: [...defaults[activeKey]],
    };
    await persist(next);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-manager-title"
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#253D63] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-red-400" />
            <div>
              <h2 id="filter-manager-title" className="text-base font-bold text-white">
                Manage Filters &amp; Tags
              </h2>
              <p className="text-[11px] text-slate-400">
                Customize the options saved in <code className="font-mono">config.json</code>.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close filter manager"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          {/* Category List */}
          <div className="w-48 shrink-0 space-y-0.5 overflow-y-auto border-r border-[#253D63] bg-[#0B172A]/60 p-2">
            {FILTER_GROUPS.map((group) => {
              const active = group.key === activeKey;
              return (
                <button
                  key={group.key}
                  id={`filter-manager-tab-${group.key}`}
                  type="button"
                  onClick={() => {
                    setActiveKey(group.key);
                    setNewValue('');
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? 'bg-[#B91C1C] text-white shadow'
                      : 'text-slate-300 hover:bg-[#162C4E] hover:text-white'
                  }`}
                >
                  <span className="truncate">{group.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? 'bg-black/25 text-white' : 'bg-[#0F223D] text-slate-400'
                    }`}
                  >
                    {filterOptions[group.key].length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Category Editor */}
          <div className="flex min-w-0 flex-1 flex-col p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">{activeGroup.label}</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {activeGroup.description}
                </p>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleResetGroup()}
                title="Reset this list to starter defaults"
                className="flex shrink-0 items-center gap-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>

            <form onSubmit={(e) => void handleAdd(e)} className="mb-4 flex gap-2">
              <input
                id="input-filter-manager-add"
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder={activeGroup.placeholder}
                className="min-w-0 flex-1 rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-red-500"
              />
              <button
                id="btn-filter-manager-add"
                type="submit"
                disabled={isSaving || !newValue.trim()}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#991B1B] disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </form>

            <div className="flex-1 overflow-y-auto rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-3">
              {currentItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No options yet. Add your first {activeGroup.label.toLowerCase()} option above.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {currentItems.map((item) => (
                    <span
                      key={item}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-2.5 py-1 text-xs font-medium text-white"
                    >
                      <span>{item}</span>
                      <button
                        type="button"
                        disabled={isSaving}
                        aria-label={`Remove ${item}`}
                        onClick={() => void handleRemove(item)}
                        className="rounded p-0.5 text-slate-400 hover:bg-red-900/50 hover:text-red-200 disabled:opacity-50"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#253D63] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#162C4E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3A64]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
