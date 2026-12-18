import { useState } from 'react';
import { FolderConnectGate } from './components/FolderConnectGate';
import { Header, type AppView } from './components/Header';
import { ToastContainer } from './components/ToastContainer';
import { BrandManagerModal } from './components/brands/BrandManagerModal';
import { PlayEditorView } from './components/editor/PlayEditorView';
import { InstallsView } from './components/installs/InstallsView';
import { MasterLibraryView } from './components/library/MasterLibraryView';
import { usePlaybookStore } from './hooks/usePlaybookStore';
import type { PlayDocument } from './types/playbook';
import { createNewPlay } from './utils/defaults';

export function App() {
  const store = usePlaybookStore();
  const [activeView, setActiveView] = useState<AppView>('library');
  const [editingPlay, setEditingPlay] = useState<PlayDocument>(() => createNewPlay());
  const [editorDirty, setEditorDirty] = useState(false);
  const [selectedInstallId, setSelectedInstallId] = useState<string | null>(null);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);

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

  const handleOpenInstall = (installId: string) => {
    setSelectedInstallId(installId);
    setActiveView('installs');
  };

  const handleActivateBrand = async (brandId: string) => {
    await store.setActiveBrand(brandId);
    const currentInstall =
      store.installs.find((i) => i.id === selectedInstallId) ?? store.installs[0];
    if (currentInstall && currentInstall.brandId !== brandId) {
      await store.saveInstall({ ...currentInstall, brandId }, { silent: true });
    }
  };

  const handleSaveBrand = async (
    profile: Parameters<typeof store.saveBrandProfile>[0],
    options?: Parameters<typeof store.saveBrandProfile>[1],
  ) => {
    const saved = await store.saveBrandProfile(profile, options);
    if (options?.setAsActive) {
      const currentInstall =
        store.installs.find((i) => i.id === selectedInstallId) ?? store.installs[0];
      if (currentInstall && currentInstall.brandId !== saved.id) {
        await store.saveInstall({ ...currentInstall, brandId: saved.id }, { silent: true });
      }
    }
    return saved;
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
        installCount={store.installs.length}
        activeBrand={store.activeBrand}
        hasUnsavedEditorChanges={editorDirty}
        onNewPlay={handleNewPlay}
        onOpenBrands={() => setIsBrandModalOpen(true)}
        onSwitchFolder={() => void store.disconnectFolder()}
      />

      {activeView === 'library' && (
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
          onOpenInstall={handleOpenInstall}
        />
      )}

      {activeView === 'editor' && (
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

      {activeView === 'installs' && (
        <InstallsView
          installs={store.installs}
          selectedInstallId={selectedInstallId}
          onSelectInstallId={setSelectedInstallId}
          plays={store.plays}
          thumbnails={store.thumbnails}
          config={store.config}
          brandLogos={store.brandLogos}
          onSaveInstall={store.saveInstall}
          onCreateInstall={store.createInstall}
          onDeleteInstall={store.deleteInstall}
          onSwitchBrand={handleActivateBrand}
          onOpenBrandsModal={() => setIsBrandModalOpen(true)}
          onOpenPlayInEditor={handleOpenPlayInEditor}
        />
      )}

      {isBrandModalOpen && store.config && (
        <BrandManagerModal
          brands={store.config.brands}
          activeBrandId={store.config.activeBrandId}
          brandLogos={store.brandLogos}
          onClose={() => setIsBrandModalOpen(false)}
          onSaveBrand={handleSaveBrand}
          onDeleteBrand={store.deleteBrandProfile}
          onSetActiveBrand={handleActivateBrand}
        />
      )}

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}

export default App;
