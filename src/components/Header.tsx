import {
  BookOpen,
  Eye,
  FolderCog,
  FolderOpen,
  LayoutGrid,
  Palette,
  PenTool,
  Plus,
  Presentation,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import type { AccessMode } from '../hooks/usePlaybookStore';
import type { BrandProfile } from '../types/playbook';

export type AppView = 'library' | 'editor' | 'playbooks' | 'installs';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  workspaceName: string;
  accessMode: AccessMode;
  hasLocalWorkspaceFolder: boolean;
  localFolderName: string | null;
  fsSupported: boolean;
  isRefreshingMaster: boolean;
  playCount: number;
  playbookCount: number;
  installCount: number;
  activeBrand: BrandProfile;
  hasUnsavedEditorChanges: boolean;
  onNewPlay: () => void;
  onRefreshMaster: () => void;
  onSelectLocalFolder: () => void;
  onOpenBrands: () => void;
  onOpenSettings: () => void;
  onSwitchFolder: () => void;
}

export function Header({
  activeView,
  onChangeView,
  workspaceName,
  accessMode,
  hasLocalWorkspaceFolder,
  localFolderName,
  fsSupported,
  isRefreshingMaster,
  playCount,
  playbookCount,
  installCount,
  activeBrand,
  hasUnsavedEditorChanges,
  onNewPlay,
  onRefreshMaster,
  onSelectLocalFolder,
  onOpenBrands,
  onOpenSettings,
  onSwitchFolder,
}: HeaderProps) {
  const isCoachView = accessMode === 'coach';
  const isOwnerMode = accessMode === 'owner';
  const showMasterRefresh = isCoachView || isOwnerMode;

  return (
    <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-[#253D63] bg-[#0F223D] px-2.5 shadow-sm sm:h-14 sm:px-4">
      <div className="flex items-center gap-3 lg:gap-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#B91C1C] text-white shadow">
            <Shield className="h-4 w-4" />
          </div>
          <div className="hidden xl:block">
            <h1 className="font-display text-lg leading-none font-bold tracking-wide text-white uppercase">
              Master Playbook
            </h1>
            <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
              12-Man Canadian Studio
            </span>
          </div>
        </div>

        {/* Mode Badge */}
        {isCoachView && (
          <span
            data-testid="badge-coach-view"
            className="hidden items-center gap-1.5 rounded-full border border-sky-500/45 bg-sky-950/70 px-2.5 py-1 text-[11px] font-semibold text-sky-200 md:inline-flex"
          >
            <Eye className="h-3 w-3 text-sky-400" />
            <span>Coach View (Read-Only Master)</span>
          </span>
        )}
        {isOwnerMode && (
          <span
            data-testid="badge-owner-mode"
            className="hidden items-center gap-1.5 rounded-full border border-emerald-500/45 bg-emerald-950/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 md:inline-flex"
          >
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            <span>Owner Mode</span>
          </span>
        )}

        <nav className="flex items-center gap-1 rounded-lg bg-[#0B172A] p-1">
          <button
            id="nav-library-tab"
            type="button"
            onClick={() => onChangeView('library')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
              activeView === 'library'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Master Library</span>
            <span className="ml-0.5 rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {playCount}
            </span>
          </button>

          <button
            id="nav-editor-tab"
            type="button"
            onClick={() => onChangeView('editor')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
              activeView === 'editor'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Play Editor</span>
            {hasUnsavedEditorChanges && (
              <span
                title="Unsaved editor changes"
                className="h-2 w-2 rounded-full bg-amber-400"
              />
            )}
          </button>

          <button
            id="nav-playbooks-tab"
            type="button"
            onClick={() => onChangeView('playbooks')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
              activeView === 'playbooks'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Playbooks</span>
            <span className="ml-0.5 rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {playbookCount}
            </span>
          </button>

          <button
            id="nav-installs-tab"
            type="button"
            onClick={() => onChangeView('installs')}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
              activeView === 'installs'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Installs</span>
            <span className="ml-0.5 rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {installCount}
            </span>
          </button>
        </nav>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        {showMasterRefresh && (
          <button
            id="btn-refresh-master"
            type="button"
            disabled={isRefreshingMaster}
            onClick={onRefreshMaster}
            title="Refresh Master Library from Google Drive"
            className="flex items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A]/80 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-sky-400/70 hover:text-white disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-sky-400 ${
                isRefreshingMaster ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden 2xl:inline">Refresh Master</span>
          </button>
        )}

        {isCoachView && fsSupported && (
          <button
            id="btn-header-local-folder"
            type="button"
            onClick={onSelectLocalFolder}
            title={
              hasLocalWorkspaceFolder
                ? `Local folder: ${localFolderName} (click to switch)`
                : 'Select a local folder to save your installs, brands, and play copies'
            }
            className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition lg:flex ${
              hasLocalWorkspaceFolder
                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200 hover:border-emerald-400'
                : 'border-amber-500/45 bg-amber-950/40 text-amber-200 hover:border-amber-400'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5" />
            <span className="max-w-[130px] truncate">
              {hasLocalWorkspaceFolder
                ? (localFolderName ?? 'Local Folder')
                : 'Select Local Folder'}
            </span>
          </button>
        )}

        <button
          id="btn-header-brands"
          type="button"
          onClick={onOpenBrands}
          title="Manage team brand profiles"
          className="hidden items-center gap-2 rounded-lg border border-[#253D63] bg-[#0B172A]/80 px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-slate-500 hover:text-white sm:flex"
        >
          <span
            className="h-3 w-3 rounded-xs border border-white/25"
            style={{ backgroundColor: activeBrand.primaryColor }}
          />
          <span
            className="-ml-1.5 h-3 w-3 rounded-xs border border-white/25"
            style={{ backgroundColor: activeBrand.accentColor }}
          />
          <Palette className="h-3.5 w-3.5 text-slate-300" />
          <span className="hidden max-w-[110px] truncate font-medium 2xl:inline">
            {activeBrand.name}
          </span>
        </button>

        <button
          id="btn-header-settings"
          type="button"
          onClick={onOpenSettings}
          title="Google Drive & Export Settings"
          aria-label="Google Drive & Export Settings"
          className="flex items-center justify-center rounded-lg border border-[#253D63] bg-[#0B172A]/80 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          id="btn-switch-folder"
          type="button"
          onClick={onSwitchFolder}
          title="Switch mode or workspace"
          className="hidden items-center gap-1.5 rounded-lg border border-[#253D63] bg-[#0B172A]/80 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white xl:flex"
        >
          {accessMode === 'local' || accessMode === 'owner' ? (
            <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <FolderCog className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span className="max-w-[120px] truncate font-medium">
            {isCoachView || isOwnerMode ? 'Switch Mode' : workspaceName}
          </span>
        </button>

        <button
          id="btn-header-new-play"
          type="button"
          onClick={onNewPlay}
          aria-label={isCoachView ? 'New Local Play' : 'New Play'}
          className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-2.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-[#991B1B] sm:px-3"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{isCoachView ? 'Local Play' : 'New Play'}</span>
        </button>
      </div>
    </header>
  );
}
