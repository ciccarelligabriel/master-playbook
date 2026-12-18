import { useState } from 'react';
import { FolderConnectGate } from './components/FolderConnectGate';
import { Header, type AppView } from './components/Header';
import { ToastContainer } from './components/ToastContainer';
import { PlayEditorView } from './components/editor/PlayEditorView';
import { MasterLibraryView } from './components/library/MasterLibraryView';
import { usePlaybookStore } from './hooks/usePlaybookStore';
import type { PlayDocument } from './types/playbook';
import { createNewPlay } from './utils/defaults';

export function App() {
  const store = usePlaybookStore();
  const [activeView, setActiveView] = useState<AppView>('library');
  const [editingPlay, setEditingPlay] = useState<PlayDocument>(() => createNewPlay());
  const [editorDirty, setEditorDirty] = useState(false);

  const handleNewPlay = () => {
    const fresh = createNewPlay(store.config?.editorDefaults);
    setEditingPlay(fresh);
    setActiveView('editor');
  };

  const handleOpenPlayInEditor = (playId: string) => {
    const found = store.plays.find((p) => p.id === playId);
    if (!found) return;
    setEditingPlay(structuredClone(found));
    setActiveView('editor');
  };

  if (store.connectionStatus !== 'connected' || !store.adapter) {
    return (
      <>
        <FolderConnectGate
          status={store.connectionStatus}
          savedHandleName={store.savedHandleName}
          fsSupported={store.fsSupported}
          isLoading={store.isLoadingWorkspace}
          error={store.connectionError}
          onSelectFolder={() => void store.connectNewFolder()}
          onReconnectFolder={() => void store.reconnectSavedFolder()}
          onUseMemorySession={() => void store.connectMemorySession()}
        />
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
      </>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0B172A] text-slate-100">
      <Header
        activeView={activeView}
        onChangeView={setActiveView}
        workspaceName={store.adapter.workspaceName}
        workspaceMode={store.adapter.mode}
        playCount={store.plays.length}
        hasUnsavedEditorChanges={editorDirty}
        onNewPlay={handleNewPlay}
        onSwitchFolder={() => void store.disconnectFolder()}
      />

      {activeView === 'library' ? (
        <MasterLibraryView
          plays={store.plays}
          thumbnails={store.thumbnails}
          installs={store.installs}
          onNewPlay={handleNewPlay}
          onOpenEditor={handleOpenPlayInEditor}
          onDuplicatePlay={async (id) => {
            await store.duplicatePlay(id);
          }}
          onFlipCopyPlay={async (id) => {
            await store.flipCopyPlay(id);
          }}
          onDeletePlay={store.deletePlay}
          onAddPlaysToInstall={store.addPlaysToInstall}
        />
      ) : (
        <PlayEditorView
          key={editingPlay.id}
          play={editingPlay}
          formations={store.formations}
          onSavePlay={async (nextPlay) => {
            const saved = await store.savePlayWithPng(nextPlay);
            setEditingPlay(saved);
            return saved;
          }}
          onSaveFormation={store.saveFormation}
          onDeleteFormation={store.deleteFormation}
          onDirtyChange={setEditorDirty}
        />
      )}

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}

export default App;
