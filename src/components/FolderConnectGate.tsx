import {
  AlertTriangle,
  FolderCheck,
  FolderOpen,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ConnectionStatus } from '../hooks/usePlaybookStore';

interface FolderConnectGateProps {
  status: ConnectionStatus;
  savedHandleName: string | null;
  fsSupported: boolean;
  isLoading: boolean;
  error: string | null;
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
  onSelectFolder,
  onReconnectFolder,
  onUseMemorySession,
}: FolderConnectGateProps) {
  if (status === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B172A] px-6 text-slate-100">
        <div className="flex items-center gap-3 rounded-xl border border-slate-700/70 bg-[#0F223D] px-6 py-4 shadow-2xl">
          <RefreshCw className="h-5 w-5 animate-spin text-red-400" />
          <span className="text-sm font-medium tracking-wide text-slate-200">
            Checking saved MasterPlaybook folder handle...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-y-auto bg-[#0B172A] px-4 py-10 text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(185,28,28,0.12),_transparent_55%)]" />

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
          Zero-backend, local-first playbook library and 12-man designer. Connect your
          local <code className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-xs text-slate-200">MasterPlaybook/</code>{' '}
          folder so every play saves cleanly as one{' '}
          <code className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-xs text-slate-200">.json</code>{' '}
          and one transparent{' '}
          <code className="rounded bg-slate-900/90 px-1.5 py-0.5 font-mono text-xs text-slate-200">.png</code>{' '}
          for conflict-free Google Drive Desktop sync.
        </p>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {!fsSupported && (
          <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Your current browser does not expose the File System Access API
              (<code className="font-mono text-xs">showDirectoryPicker</code>). Use
              Chrome or Edge on desktop for direct local folder sync, or open a temporary
              in-memory session below to test the designer.
            </span>
          </div>
        )}

        <div className="space-y-3">
          {status === 'needs-reconnect' && savedHandleName && fsSupported && (
            <button
              id="btn-reconnect-folder"
              type="button"
              disabled={isLoading}
              onClick={onReconnectFolder}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#B91C1C] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-950/40 transition hover:bg-[#991B1B] disabled:opacity-60"
            >
              {isLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <FolderCheck className="h-4 w-4" />
              )}
              <span>Reconnect &ldquo;{savedHandleName}&rdquo; Folder</span>
            </button>
          )}

          {fsSupported && (
            <button
              id="btn-select-folder"
              type="button"
              disabled={isLoading}
              onClick={onSelectFolder}
              className={
                status === 'needs-reconnect'
                  ? 'flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#2D4A76] bg-[#162C4E] px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-slate-400 hover:bg-[#1E3A64] disabled:opacity-60'
                  : 'flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#B91C1C] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-red-950/40 transition hover:bg-[#991B1B] disabled:opacity-60'
              }
            >
              {isLoading && status !== 'needs-reconnect' ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <FolderOpen className="h-4 w-4" />
              )}
              <span>
                {status === 'needs-reconnect'
                  ? 'Choose Different Local Folder'
                  : 'Select MasterPlaybook/ Folder'}
              </span>
            </button>
          )}

          <button
            id="btn-temp-session"
            type="button"
            disabled={isLoading}
            onClick={onUseMemorySession}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/50 px-5 py-2.5 text-xs font-medium text-slate-300 transition hover:border-slate-500 hover:bg-slate-800/70 hover:text-white disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5 text-slate-400" />
            <span>Open Temporary Session (In-Memory Only — No Files Written)</span>
          </button>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-3 border-t border-slate-700/70 pt-5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-700/60 bg-[#0B172A]/70 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-200">
              <HardDrive className="h-3.5 w-3.5 text-red-400" />
              <span>Auto-Initialized Folder Tree</span>
            </div>
            <p className="font-mono text-[11px] leading-relaxed text-slate-400">
              /brands · /formations · /plays · /installs · config.json
            </p>
          </div>
          <div className="rounded-xl border border-slate-700/60 bg-[#0B172A]/70 p-3.5">
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>100% Local Data Ownership</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-400">
              Nothing leaves your machine. Folder handle is cached in IndexedDB for
              one-click reconnect.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
