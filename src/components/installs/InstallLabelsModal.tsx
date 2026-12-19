import { Plus, Tag, X } from 'lucide-react';
import { useState } from 'react';
import type { BrandProfile, FilterOptionsConfig } from '../../types/playbook';
import { normalizeLabelList } from '../../utils/installDeck';

export interface InstallLabelsFormValue {
  title: string;
  brandId: string;
  teamLevel: string;
  seasonDate: string;
  teamLabels: string[];
  topics: string[];
}

interface InstallLabelsModalProps {
  mode: 'create' | 'edit';
  brands: BrandProfile[];
  initialValue: InstallLabelsFormValue;
  availableTeams: string[];
  availableTopics: string[];
  filterOptions: FilterOptionsConfig;
  onSaveFilterOptions: (next: FilterOptionsConfig) => Promise<void>;
  onSubmit: (value: InstallLabelsFormValue) => Promise<void>;
  onClose: () => void;
}

interface LabelChipEditorProps {
  id: string;
  label: string;
  labelClassName: string;
  chipClassName: string;
  placeholder: string;
  values: string[];
  suggestions: string[];
  onChange: (next: string[]) => void;
  onPersistSuggestion: (val: string) => Promise<void>;
}

function LabelChipEditor({
  id,
  label,
  labelClassName,
  chipClassName,
  placeholder,
  values,
  suggestions,
  onChange,
  onPersistSuggestion,
}: LabelChipEditorProps) {
  const [input, setInput] = useState('');

  const unusedSuggestions = suggestions.filter(
    (s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()),
  );

  async function addLabel(raw: string) {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (!values.some((v) => v.toLowerCase() === cleaned.toLowerCase())) {
      onChange([...values, cleaned]);
    }
    if (!suggestions.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      await onPersistSuggestion(cleaned);
    }
    setInput('');
  }

  return (
    <div>
      <label
        htmlFor={id}
        className={`mb-1 block text-xs font-semibold ${labelClassName}`}
      >
        {label}
      </label>
      <div className="space-y-2 rounded-lg border border-[#253D63] bg-[#0B172A] p-2.5">
        {values.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {values.map((val) => (
              <span
                key={val}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${chipClassName}`}
              >
                <span>{val}</span>
                <button
                  type="button"
                  aria-label={`Remove ${val}`}
                  onClick={() => onChange(values.filter((v) => v !== val))}
                  className="opacity-75 hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex gap-1.5">
          <input
            id={id}
            type="text"
            value={input}
            onChange={(e) => {
              const next = e.target.value;
              if (next.endsWith(',')) {
                void addLabel(next.slice(0, -1));
              } else {
                setInput(next);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void addLabel(input);
              }
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder-slate-500 outline-none"
          />
          {input.trim() && (
            <button
              type="button"
              onClick={() => void addLabel(input)}
              className="inline-flex items-center gap-0.5 rounded bg-[#162C4E] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#1E3A64]"
            >
              <Plus className="h-3 w-3" />
              <span>Add</span>
            </button>
          )}
        </div>
        {unusedSuggestions.length > 0 && (
          <div className="flex flex-wrap gap-1 border-t border-[#253D63]/70 pt-2">
            {unusedSuggestions.slice(0, 12).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => void addLabel(sug)}
                className="rounded border border-[#253D63] bg-[#0F223D] px-2 py-0.5 text-[10px] font-medium text-slate-300 transition hover:border-slate-400 hover:text-white"
              >
                + {sug}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function InstallLabelsModal({
  mode,
  brands,
  initialValue,
  availableTeams,
  availableTopics,
  filterOptions,
  onSaveFilterOptions,
  onSubmit,
  onClose,
}: InstallLabelsModalProps) {
  const [title, setTitle] = useState(initialValue.title);
  const [brandId, setBrandId] = useState(initialValue.brandId);
  const [teamLevel, setTeamLevel] = useState(initialValue.teamLevel);
  const [seasonDate, setSeasonDate] = useState(initialValue.seasonDate);
  const [teamLabels, setTeamLabels] = useState<string[]>(initialValue.teamLabels);
  const [topics, setTopics] = useState<string[]>(initialValue.topics);
  const [saving, setSaving] = useState(false);

  const persistOption = async (group: 'installTeams' | 'installTopics', val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return;
    const current = filterOptions[group];
    if (current.some((item) => item.toLowerCase() === trimmed.toLowerCase())) return;
    await onSaveFilterOptions({
      ...filterOptions,
      [group]: [...current, trimmed],
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim() || 'Untitled Install',
        brandId,
        teamLevel: teamLevel.trim() || 'Varsity',
        seasonDate,
        teamLabels: normalizeLabelList(teamLabels),
        topics: normalizeLabelList(topics),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-labels-dialog-title"
        onSubmit={(e) => void handleSubmit(e)}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#253D63] px-5 py-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-red-400" />
            <h2 id="install-labels-dialog-title" className="text-base font-bold text-white">
              {mode === 'create' ? 'Create New Install Deck' : 'Install Details & Labels'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div>
            <label
              htmlFor={
                mode === 'create' ? 'input-create-install-title' : 'input-edit-install-title'
              }
              className="mb-1 block text-xs font-semibold text-slate-300"
            >
              Install Title
            </label>
            <input
              id={
                mode === 'create' ? 'input-create-install-title' : 'input-edit-install-title'
              }
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Week 1 — Formations & Motions"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="select-install-modal-brand"
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                Team Brand Profile
              </label>
              <select
                id="select-install-modal-brand"
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-2 text-xs font-semibold text-white outline-none focus:border-[#B91C1C]"
              >
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={
                  mode === 'create'
                    ? 'input-create-install-level'
                    : 'input-edit-install-level'
                }
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                Team Level
              </label>
              <input
                id={
                  mode === 'create'
                    ? 'input-create-install-level'
                    : 'input-edit-install-level'
                }
                type="text"
                value={teamLevel}
                onChange={(e) => setTeamLevel(e.target.value)}
                placeholder="Varsity"
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
              />
            </div>
          </div>

          {mode === 'edit' && (
            <div>
              <label
                htmlFor="input-edit-install-date"
                className="mb-1 block text-xs font-semibold text-slate-300"
              >
                Season / Install Date
              </label>
              <input
                id="input-edit-install-date"
                type="date"
                value={seasonDate}
                onChange={(e) => setSeasonDate(e.target.value)}
                className="rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-2 font-mono text-xs text-slate-200 outline-none focus:border-[#B91C1C]"
              />
            </div>
          )}

          <LabelChipEditor
            id="input-install-team-labels"
            label="Team Labels"
            labelClassName="text-sky-300"
            chipClassName="border-sky-500/50 bg-sky-950/70 text-sky-200"
            placeholder="Add team label (e.g., Barons, U18, Offense)..."
            values={teamLabels}
            suggestions={availableTeams}
            onChange={setTeamLabels}
            onPersistSuggestion={(val) => persistOption('installTeams', val)}
          />

          <LabelChipEditor
            id="input-install-topic-labels"
            label="Topic Labels"
            labelClassName="text-amber-300"
            chipClassName="border-amber-500/50 bg-amber-950/60 text-amber-200"
            placeholder="Add topic (e.g., Formations & Motions, Run Game)..."
            values={topics}
            suggestions={availableTopics}
            onChange={setTopics}
            onPersistSuggestion={(val) => persistOption('installTopics', val)}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-[#253D63] px-5 py-3.5">
          <button
            id={mode === 'create' ? 'btn-cancel-create-install' : 'btn-cancel-edit-install'}
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#253D63] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            id={mode === 'create' ? 'btn-confirm-create-install' : 'btn-confirm-edit-install'}
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#991B1B] disabled:opacity-60"
          >
            {saving
              ? 'Saving...'
              : mode === 'create'
                ? 'Create Deck'
                : 'Save Labels'}
          </button>
        </div>
      </form>
    </div>
  );
}
