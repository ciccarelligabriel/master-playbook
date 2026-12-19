import {
  AlertTriangle,
  Eye,
  FolderCheck,
  FolderOpen,
  HardDrive,
  Lock,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type { ConnectionStatus } from '../hooks/usePlaybookStore';
import type { ResolvedGoogleConfig } from '../utils/googleConfig';

interface FolderConnectGateProps {
  status: ConnectionStatus;
  savedHandleName: string | null;
  fsSupported: boolean;
  isLoading: boolean;
  error: string | null;
  googleSettings: ResolvedGoogleConfig;
  onEnterCoachView: (overrides?: { apiKey?: string; masterFolderId?: string }) => void;
  onOwnerSignIn: (overrides?: { clientId?: string; masterFolderId?: string }) => void;
  onOpenSettings: () => void;
  onSelectFolder: () => void;
  onReconnectFolder: () => void;
  onUseMemorySession: () => void;
}

export function FolderConnectGate({
  status,
  savedHandleName,
  fsSupported,
  isLoading,
  error,
  googleSettings,
  onEnterCoachView,
  onOwnerSignIn,
  onOpenSettings,
  onSelectFolder,
  onReconnectFolder,
  onUseMemorySession,
}: FolderConnectGateProps) {
  const [folderInput, setFolderInput] = useState(googleSettings.masterFolderId);
  const [apiKeyInput, setApiKeyInput] = useState(googleSettings.apiKey);

  const needsCoachInputs = !googleSettings.masterFolderId || !googleSettings.apiKey;

  if (status === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B172A] px-6 text-slate-100">
        <div className="flex items-center gap-3 rounded-xl border border-slate-700/70 bg-[#0F223D] px-6 py-4 shadow-2xl">
          <RefreshCw className="h-5 w-5 animate-spin text-red-400" />
          <span className="text-sm font-medium tracking-wide text-slate-200">
            Loading Master Playbook...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-y-auto bg-[#0B172A] px-4 py-12 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(185,28,28,0.14),_transparent_58%)]" />

      {/* Subtle Top-Right Corner: Settings & Owner Sign-In */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <button
          id="btn-landing-settings"
          type="button"
          onClick={onOpenSettings}
          title="Google Drive API & OAuth Settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-[#0F223D]/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur transition hover:border-slate-500 hover:text-white"
        >
          <Settings className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Settings</span>
        </button>

        <button
          id="btn-owner-sign-in"
          type="button"
          disabled={isLoading}
          onClick={() => {
            if (!googleSettings.clientId || (!googleSettings.masterFolderId && !folderInput.trim())) {
              onOpenSettings();
              return;
            }
            onOwnerSignIn({
              masterFolderId: folderInput.trim() || undefined,
            });
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-[#0F223D]/80 px-3 py-1.5 text-xs font-semibold text-emerald-300 backdrop-blur transition hover:border-emerald-400/70 hover:bg-emerald-950/50 hover:text-emerald-200 disabled:opacity-50"
        >
          <Lock className="h-3.5 w-3.5" />
          <span>Owner Sign-In</span>
        </button>
      </div>

      <main className="relative z-10 w-full max-w-2xl rounded-2xl border border-[#253D63] bg-[#0F223D]/95 p-8 shadow-2xl backdrop-blur">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B91C1C] text-white shadow-lg shadow-red-950/50">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-widest text-red-400 uppercase">
              Canadian 12-Man Coaching Studio
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-white">
              Master Playbook
            </h1>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-slate-300">
          Browse the shared <strong className="text-white">Master Playbook</strong> with
          zero login, build custom 16:9 install decks and PDFs, and optionally attach a
          local folder on your PC to save your own copies, brands, and slide exports.
        </p>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* PRIMARY ENTRY: Zero-Login Coach View */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onEnterCoachView({
              apiKey: apiKeyInput.trim() || undefined,
              masterFolderId: folderInput.trim() || undefined,
            });
          }}
          className="space-y-3"
        >
          {needsCoachInputs && (
            <div className="space-y-3 rounded-xl border border-[#253D63] bg-[#0B172A]/80 p-4">
              <p className="text-[11px] font-semibold text-slate-300">
                Configure your read-only Master Drive link &amp; API Key (or set{' '}
                <code className="font-mono text-slate-200">VITE_MASTER_FOLDER_ID</code>{' '}
                &amp;{' '}
                <code className="font-mono text-slate-200">VITE_GOOGLE_API_KEY</code> in
                Vercel):
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="input-landing-master-folder"
                    className="mb-1 block text-[11px] font-medium text-slate-400"
                  >
                    Master Folder ID or Share URL
                  </label>
                  <input
                    id="input-landing-master-folder"
                    type="text"
                    value={folderInput}
                    onChange={(e) => setFolderInput(e.target.value)}
                    placeholder="Paste Drive folder link or ID"
                    className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="input-landing-api-key"
                    className="mb-1 block text-[11px] font-medium text-slate-400"
                  >
                    Google API Key (Read-Only)
                  </label>
                  <input
                    id="input-landing-api-key"
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full rounded-lg border border-[#253D63] bg-[#0F223D] px-3 py-2 font-mono text-xs text-white placeholder-slate-500 outline-none focus:border-[#B91C1C]"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            id="btn-enter-coach-view"
            type="submit"
            disabled={isLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#B91C1C] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-red-950/40 transition hover:bg-[#991B1B] disabled:opacity-60"
          >
            {isLoading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
            <span>Enter Coach View</span>
            <span className="rounded bg-black/25 px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase">
              Zero Login
            </span>
          </button>
        </form>

        {/* Secondary Local-Only / Offline Options */}
        <div className="mt-4 space-y-2 border-t border-slate-700/60 pt-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {status === 'needs-reconnect' && savedHandleName && fsSupported ? (
              <button
                id="btn-reconnect-folder"
                type="button"
                disabled={isLoading}
                onClick={onReconnectFolder}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2D4A76] bg-[#162C4E] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-slate-400 hover:bg-[#1E3A64] disabled:opacity-60"
              >
                <FolderCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span className="truncate">Reconnect &ldquo;{savedHandleName}&rdquo;</span>
              </button>
            ) : (
              fsSupported && (
                <button
                  id="btn-select-folder"
                  type="button"
                  disabled={isLoading}
                  onClick={onSelectFolder}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#2D4A76] bg-[#162C4E] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-slate-400 hover:bg-[#1E3A64] disabled:opacity-60"
                >
                  <FolderOpen className="h-3.5 w-3.5 text-sky-400" />
                  <span>Open Local Folder Only</span>
                </button>
              )
            )}

            <button
              id="btn-temp-session"
              type="button"
              disabled={isLoading}
              onClick={onUseMemorySession}
              className={`flex items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/50 px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:bg-slate-800/70 hover:text-white disabled:opacity-60 ${
                !fsSupported ? 'sm:col-span-2' : ''
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-slate-400" />
              <span>Temporary In-Memory Session</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-700/70 pt-5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-700/60 bg-[#0B172A]/70 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Eye className="h-3.5 w-3.5 text-sky-400" />
              <span>Coach View (Read-Only Master)</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Instant read access cached in IndexedDB by Drive timestamp. Save your own
              Installs, Brand Profiles, Copies &amp; PDFs locally — works even on tablets.
            </p>
          </div>
          <div className="rounded-xl border border-slate-700/60 bg-[#0B172A]/70 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-200">
              <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
              <span>Owner Mode (Google OAuth)</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Verifies edit permission on the Master Drive folder to unlock full
              read/write/delete plus direct 16:9 Google Slides export.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
