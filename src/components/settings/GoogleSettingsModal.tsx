import { Check, Copy, KeyRound, Settings, Trash2, X } from 'lucide-react';
import { useState } from 'react';

interface GoogleSettingsModalProps {
  clientId?: string;
  onSave: (clientId: string) => Promise<void>;
  onClose: () => void;
}

export function GoogleSettingsModal({
  clientId,
  onSave,
  onClose,
}: GoogleSettingsModalProps) {
  const [draftClientId, setDraftClientId] = useState(clientId ?? '');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://12man-playbook.vercel.app';

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(draftClientId);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      setDraftClientId('');
      await onSave('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="google-settings-title"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#253D63] bg-[#0B172A] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B91C1C] text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 id="google-settings-title" className="text-base font-bold text-white">
                Google Slides &amp; Export Settings
              </h2>
              <p className="text-xs text-slate-400">
                Client-side OAuth stored locally in{' '}
                <code className="font-mono text-slate-300">config.json</code> (no backend).
              </p>
            </div>
          </div>
          <button
            id="btn-close-google-settings"
            type="button"
            aria-label="Close settings modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5 p-6">
          {/* Authorized JavaScript Origin helper */}
          <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/80 p-4">
            <div className="mb-1.5 text-xs font-semibold text-slate-300">
              Authorized JavaScript Origin (add to your Google Cloud OAuth client)
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-[#253D63] bg-[#0F223D] px-3 py-2 font-mono text-xs text-emerald-300">
                {currentOrigin}
              </code>
              <button
                id="btn-copy-authorized-origin"
                type="button"
                onClick={() => void handleCopyOrigin()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#1E3A64]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Client ID Input */}
          <div>
            <label
              htmlFor="input-google-oauth-client-id"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-200"
            >
              <KeyRound className="h-3.5 w-3.5 text-red-400" />
              <span>Google Cloud OAuth 2.0 Web Client ID</span>
            </label>
            <input
              id="input-google-oauth-client-id"
              type="text"
              value={draftClientId}
              onChange={(e) => setDraftClientId(e.target.value)}
              placeholder="1234567890-xxxx.apps.googleusercontent.com"
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              Saved under <code className="font-mono text-slate-300">googleOAuthClientId</code>{' '}
              in your local <code className="font-mono text-slate-300">config.json</code>.
              Never committed to Git.
            </p>
          </div>

          {/* Setup Guide */}
          <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/60 p-4 text-xs text-slate-300">
            <div className="mb-2 font-bold text-white">4-Step Setup Guide</div>
            <ol className="list-decimal space-y-1.5 pl-4 text-[11px] leading-relaxed text-slate-300">
              <li>
                In Google Cloud Console, enable <strong>Google Drive API</strong> and{' '}
                <strong>Google Slides API</strong>.
              </li>
              <li>
                Create an <strong>OAuth 2.0 Client ID</strong> (Application type:{' '}
                <em>Web application</em>).
              </li>
              <li>
                Add the origin above to <strong>Authorized JavaScript origins</strong> (add
                your deployed URL and <code className="font-mono">http://localhost:5173</code>{' '}
                for local testing).
              </li>
              <li>
                Required scopes: <code className="font-mono">drive.file</code> and{' '}
                <code className="font-mono">presentations</code>. During export, slide PNGs in{' '}
                <code className="font-mono">_PlaybookSlideExports</code> get temporary
                public-read links that are automatically revoked right after Google Slides
                imports them.
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#253D63] pt-4">
            <button
              id="btn-clear-google-settings"
              type="button"
              disabled={saving || !draftClientId}
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] px-3 py-2 text-xs font-semibold text-slate-300 hover:border-red-500/60 hover:text-red-300 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                id="btn-cancel-google-settings"
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#253D63] px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                id="btn-save-google-settings"
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#991B1B] disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Client ID'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
