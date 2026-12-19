import { FolderPlus, X } from 'lucide-react';
import { useState } from 'react';
import type { AddToInstallTarget } from '../../hooks/usePlaybookStore';
import type { BrandProfile, InstallManifest } from '../../types/playbook';
import { normalizeLabelList } from '../../utils/installDeck';

interface AddToInstallModalProps {
  playCount: number;
  installs: InstallManifest[];
  brands?: BrandProfile[];
  activeBrandId?: string;
  topicSuggestions?: string[];
  onClose: () => void;
  onConfirm: (target: AddToInstallTarget, openAfterSave?: boolean) => Promise<void>;
}

export function AddToInstallModal({
  playCount,
  installs,
  brands = [],
  activeBrandId,
  topicSuggestions = [],
  onClose,
  onConfirm,
}: AddToInstallModalProps) {
  const [mode, setMode] = useState<'existing' | 'new'>(
    installs.length > 0 ? 'existing' : 'new',
  );
  const [selectedInstallId, setSelectedInstallId] = useState<string>(
    installs[0]?.id ?? '',
  );
  const [newTitle, setNewTitle] = useState('');
  const [teamLevel, setTeamLevel] = useState('Varsity');
  const [brandId, setBrandId] = useState(
    activeBrandId ?? brands[0]?.id ?? 'default-studio',
  );
  const [teamLabelsInput, setTeamLabelsInput] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  async function submitWithOption(openAfterSave: boolean) {
    setSaving(true);
    try {
      if (mode === 'existing' && selectedInstallId) {
        await onConfirm({ mode: 'existing', installId: selectedInstallId }, openAfterSave);
      } else {
        const teamLabels = normalizeLabelList(teamLabelsInput.split(','));
        await onConfirm(
          {
            mode: 'new',
            title: newTitle.trim() || 'Week 1 Install',
            teamLevel: teamLevel.trim() || 'Varsity',
            brandId,
            teamLabels,
            topics: selectedTopics,
          },
          openAfterSave,
        );
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitWithOption(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-modal-title"
        className="w-full max-w-md rounded-2xl border border-[#253D63] bg-[#0F223D] p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-red-400" />
            <h2 id="install-modal-title" className="text-base font-bold text-white">
              Add {playCount} Play{playCount === 1 ? '' : 's'} to Install
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {installs.length > 0 && (
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#0B172A] p-1">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`rounded-md py-1.5 text-xs font-semibold transition ${
                  mode === 'existing'
                    ? 'bg-[#162C4E] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Existing Install
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`rounded-md py-1.5 text-xs font-semibold transition ${
                  mode === 'new'
                    ? 'bg-[#162C4E] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                New Install
              </button>
            </div>
          )}

          {mode === 'existing' && installs.length > 0 ? (
            <div>
              <label
                htmlFor="select-existing-install"
                className="mb-1.5 block text-xs font-semibold text-slate-300"
              >
                Select Install Manifest (/installs/)
              </label>
              <select
                id="select-existing-install"
                value={selectedInstallId}
                onChange={(e) => setSelectedInstallId(e.target.value)}
                className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white outline-none focus:border-red-500"
              >
                {installs.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.title} ({inst.teamLevel} · {inst.slides.length} slides)
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="input-new-install-title"
                  className="mb-1.5 block text-xs font-semibold text-slate-300"
                >
                  New Install Title
                </label>
                <input
                  id="input-new-install-title"
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Week 1 — Base Pass & RPO"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-red-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {brands.length > 0 && (
                  <div>
                    <label
                      htmlFor="select-new-install-brand"
                      className="mb-1.5 block text-xs font-semibold text-slate-300"
                    >
                      Team Brand
                    </label>
                    <select
                      id="select-new-install-brand"
                      value={brandId}
                      onChange={(e) => setBrandId(e.target.value)}
                      className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-2.5 py-2 text-xs text-white outline-none focus:border-red-500"
                    >
                      {brands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label
                    htmlFor="input-new-install-level"
                    className="mb-1.5 block text-xs font-semibold text-slate-300"
                  >
                    Team Level
                  </label>
                  <input
                    id="input-new-install-level"
                    type="text"
                    value={teamLevel}
                    onChange={(e) => setTeamLevel(e.target.value)}
                    placeholder="Varsity / Junior"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-red-500"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="input-new-install-team-labels"
                  className="mb-1 block text-xs font-semibold text-sky-300"
                >
                  Team Labels (optional, comma-separated)
                </label>
                <input
                  id="input-new-install-team-labels"
                  type="text"
                  value={teamLabelsInput}
                  onChange={(e) => setTeamLabelsInput(e.target.value)}
                  placeholder="e.g., Barons, U18"
                  className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-red-500"
                />
              </div>
              {topicSuggestions.length > 0 && (
                <div>
                  <span className="mb-1 block text-xs font-semibold text-amber-300">
                    Topics (optional)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {topicSuggestions.map((topic) => {
                      const active = selectedTopics.includes(topic);
                      return (
                        <button
                          key={topic}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setSelectedTopics((prev) =>
                              prev.includes(topic)
                                ? prev.filter((t) => t !== topic)
                                : [...prev, topic],
                            )
                          }
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                            active
                              ? 'border-amber-500 bg-amber-600 text-white'
                              : 'border-[#253D63] bg-[#0B172A] text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {topic}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-slate-400">
            Saves play references into <code className="font-mono text-slate-300">/installs/</code>{' '}
            for the 16:9 Install Deck Builder.
          </p>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <button
              id="btn-cancel-add-install"
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#253D63] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Cancel
            </button>
            <button
              id="btn-confirm-add-install"
              type="submit"
              disabled={saving}
              className="rounded-lg border border-[#253D63] bg-[#162C4E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A64] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Add to Install'}
            </button>
            <button
              id="btn-confirm-add-open-install"
              type="button"
              disabled={saving}
              onClick={() => void submitWithOption(true)}
              className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#991B1B] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Add & Open Install'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
