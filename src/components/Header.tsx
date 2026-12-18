import {
  FolderCog,
  FolderOpen,
  LayoutGrid,
  Palette,
  PenTool,
  Plus,
  Presentation,
  Settings,
  Shield,
} from 'lucide-react';
import type { BrandProfile } from '../types/playbook';

export type AppView = 'library' | 'editor' | 'installs';

interface HeaderProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  workspaceName: string;
  workspaceMode: 'local-folder' | 'memory';
  playCount: number;
  installCount: number;
  activeBrand: BrandProfile;
  hasUnsavedEditorChanges: boolean;
  onNewPlay: () => void;
  onOpenBrands: () => void;
  onOpenSettings: () => void;
  onSwitchFolder: () => void;
}

export function Header({
  activeView,
  onChangeView,
  workspaceName,
  workspaceMode,
  playCount,
  installCount,
  activeBrand,
  hasUnsavedEditorChanges,
  onNewPlay,
  onOpenBrands,
  onOpenSettings,
  onSwitchFolder,
}: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#253D63] bg-[#0F223D] px-4 shadow-sm">
      <div className="flex items-center gap-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#B91C1C] text-white shadow">
            <Shield className="h-4 w-4" />
          </div>
          <div className="hidden sm:block">
            <h1 className="font-display text-lg leading-none font-bold tracking-wide text-white uppercase">
              Master Playbook
            </h1>
            <span className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
              12-Man Canadian Studio
            </span>
          </div>
        </div>

        <nav className="flex items-center gap-1 rounded-lg bg-[#0B172A] p-1">
          <button
            id="nav-library-tab"
            type="button"
            onClick={() => onChangeView('library')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeView === 'library'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Master Library</span>
            <span className="ml-0.5 rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {playCount}
            </span>
          </button>

          <button
            id="nav-editor-tab"
            type="button"
            onClick={() => onChangeView('editor')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeView === 'editor'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            <span>Play Editor</span>
            {hasUnsavedEditorChanges && (
              <span
                title="Unsaved editor changes"
                className="h-2 w-2 rounded-full bg-amber-400"
              />
            )}
          </button>

          <button
            id="nav-installs-tab"
            type="button"
            onClick={() => onChangeView('installs')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              activeView === 'installs'
                ? 'bg-[#162C4E] text-white shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Presentation className="h-3.5 w-3.5" />
            <span>Installs</span>
            <span className="ml-0.5 rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {installCount}
            </span>
          </button>
        </nav>
      </div>

      <div className="flex items-center gap-2.5">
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
          <span className="max-w-[130px] truncate font-medium">{activeBrand.name}</span>
        </button>

        <button
          id="btn-header-settings"
          type="button"
          onClick={onOpenSettings}
          title="Google Slides & Export Settings"
          aria-label="Google Slides & Export Settings"
          className="flex items-center justify-center rounded-lg border border-[#253D63] bg-[#0B172A]/80 p-1.5 text-slate-300 transition hover:border-slate-500 hover:text-white"
        >
          <Settings className="h-4 w-4" />
        </button>

        <button
          id="btn-switch-folder"
          type="button"
          onClick={onSwitchFolder}
          title="Switch or reconnect local MasterPlaybook folder"
          className="hidden items-center gap-2 rounded-lg border border-[#253D63] bg-[#0B172A]/80 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-500 hover:text-white md:flex"
        >
          {workspaceMode === 'local-folder' ? (
            <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <FolderCog className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span className="max-w-[180px] truncate font-medium">{workspaceName}</span>
        </button>

        <button
          id="btn-header-new-play"
          type="button"
          onClick={onNewPlay}
          className="flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-[#991B1B]"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Play</span>
        </button>
      </div>
    </header>
  );
}
