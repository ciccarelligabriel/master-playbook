import { Check, Copy, Eye, Folder, KeyRound, Settings, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type {
  ResolvedGoogleConfig,
  StoredGoogleSettings,
} from '../../utils/googleConfig';

interface GoogleSettingsModalProps {
  resolvedConfig: ResolvedGoogleConfig;
  storedSettings: StoredGoogleSettings;
  onSaveSettings: (next: StoredGoogleSettings) => Promise<void>;
  onClose: () => void;
}

function SourceBadge({ source }: { source: 'url' | 'settings' | 'config' | 'env' | 'none' }) {
  if (source === 'url') {
    return (
      <span className="rounded border border-sky-500/40 bg-sky-950/60 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-sky-200 uppercase">
        URL ?master=
      </span>
    );
  }
  if (source === 'env') {
    return (
      <span className="rounded border border-emerald-500/40 bg-emerald-950/60 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-200 uppercase">
        Env Var Active
      </span>
    );
  }
  if (source === 'settings' || source === 'config') {
    return (
      <span className="rounded border border-amber-500/40 bg-amber-950/60 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-200 uppercase">
        Saved Override
      </span>
    );
  }
  return null;
}

export function GoogleSettingsModal({
  resolvedConfig,
  storedSettings,
  onSaveSettings,
  onClose,
}: GoogleSettingsModalProps) {
  const [draftFolderId, setDraftFolderId] = useState(
    storedSettings.masterFolderId ?? '',
  );
  const [draftApiKey, setDraftApiKey] = useState(storedSettings.apiKey ?? '');
  const [draftClientId, setDraftClientId] = useState(storedSettings.clientId ?? '');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const currentOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://12man-playbook.vercel.app';

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        masterFolderId: draftFolderId.trim() || undefined,
        apiKey: draftApiKey.trim() || undefined,
        clientId: draftClientId.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setSaving(true);
    try {
      setDraftFolderId('');
      setDraftApiKey('');
      setDraftClientId('');
      await onSaveSettings({});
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
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#253D63] bg-[#0B172A] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B91C1C] text-white">
              <Settings className="h-4 w-4" />
            </div>
            <div>
              <h2 id="google-settings-title" className="text-base font-bold text-white">
                Google Drive &amp; Export Settings
              </h2>
              <p className="text-xs text-slate-400">
                Optional browser overrides for{' '}
                <code className="font-mono text-slate-300">VITE_*</code> environment
                variables.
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

        <form onSubmit={handleSave} className="flex-1 space-y-4 overflow-y-auto p-6">
          {/* Authorized Origin helper */}
          <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/80 p-3.5">
            <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
              Authorized JavaScript Origin (for Owner OAuth &amp; API Key HTTP referrer restriction)
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-[#253D63] bg-[#0F223D] px-3 py-1.5 font-mono text-xs text-emerald-300">
                {currentOrigin}
              </code>
              <button
                id="btn-copy-authorized-origin"
                type="button"
                onClick={() => void handleCopyOrigin()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#162C4E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1E3A64]"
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

          {/* Master Folder ID */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="input-google-master-folder-id"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
              >
                <Folder className="h-3.5 w-3.5 text-sky-400" />
                <span>Master Drive Folder ID or Share URL</span>
              </label>
              <SourceBadge source={resolvedConfig.sources.masterFolderId} />
            </div>
            <input
              id="input-google-master-folder-id"
              type="text"
              value={draftFolderId}
              onChange={(e) => setDraftFolderId(e.target.value)}
              placeholder={
                resolvedConfig.masterFolderId
                  ? `Using: ${resolvedConfig.masterFolderId}`
                  : 'https://drive.google.com/drive/folders/...'
              }
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Fallback for <code className="font-mono text-slate-300">VITE_MASTER_FOLDER_ID</code>{' '}
              or URL param <code className="font-mono text-slate-300">?master=&lt;ID&gt;</code>.
            </p>
          </div>

          {/* Read-Only API Key */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="input-google-api-key"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
              >
                <Eye className="h-3.5 w-3.5 text-sky-400" />
                <span>Google Drive API Key (Coach View — Read-Only)</span>
              </label>
              <SourceBadge source={resolvedConfig.sources.apiKey} />
            </div>
            <input
              id="input-google-api-key"
              type="password"
              value={draftApiKey}
              onChange={(e) => setDraftApiKey(e.target.value)}
              placeholder={
                resolvedConfig.sources.apiKey === 'env'
                  ? 'Configured via VITE_GOOGLE_API_KEY'
                  : 'AIzaSy...'
              }
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Used for zero-login Coach View on the link-shared Master folder.
            </p>
          </div>

          {/* OAuth Client ID */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label
                htmlFor="input-google-oauth-client-id"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
              >
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" />
                <span>Google OAuth 2.0 Web Client ID (Owner Mode &amp; Slides)</span>
              </label>
              <SourceBadge source={resolvedConfig.sources.clientId} />
            </div>
            <input
              id="input-google-oauth-client-id"
              type="text"
              value={draftClientId}
              onChange={(e) => setDraftClientId(e.target.value)}
              placeholder={
                resolvedConfig.sources.clientId === 'env'
                  ? 'Configured via VITE_GOOGLE_CLIENT_ID'
                  : '1234567890-xxxx.apps.googleusercontent.com'
              }
              className="w-full rounded-lg border border-[#253D63] bg-[#0B172A] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Scopes: <code className="font-mono text-slate-300">drive</code> and{' '}
              <code className="font-mono text-slate-300">presentations</code>. Only
              required for Owner Mode editing and Google Slides export.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#253D63] pt-4">
            <button
              id="btn-clear-google-settings"
              type="button"
              disabled={saving || (!draftFolderId && !draftApiKey && !draftClientId)}
              onClick={() => void handleClear()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] px-3 py-2 text-xs font-semibold text-slate-300 hover:border-red-500/60 hover:text-red-300 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Overrides</span>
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
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
