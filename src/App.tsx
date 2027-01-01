import { Loader2 } from 'lucide-react';
import { Suspense, lazy, useState } from 'react';
import { FolderConnectGate } from './components/FolderConnectGate';
import { Header, type AppView } from './components/Header';
import { ToastContainer } from './components/ToastContainer';
import { BrandManagerModal } from './components/brands/BrandManagerModal';
import { MasterLibraryView } from './components/library/MasterLibraryView';
import { GoogleSettingsModal } from './components/settings/GoogleSettingsModal';
import { usePlaybookStore } from './hooks/usePlaybookStore';
import type { FormationTemplate, PlayDocument } from './types/playbook';
import { createNewPlay, resolveFilterOptions } from './utils/defaults';
import {
  convertFormationPlayToTemplate,
  createEditablePlayFromFormationTemplate,
  createPlayFromFormation,
} from './utils/formations';

const PlayEditorView = lazy(() =>
  import('./components/editor/PlayEditorView').then((m) => ({
    default: m.PlayEditorView,
  })),
);

const InstallsView = lazy(() =>
  import('./components/installs/InstallsView').then((m) => ({
    default: m.InstallsView,
  })),
);

const PlaybookBuilderView = lazy(() =>
  import('./components/playbooks/PlaybookBuilderView').then((m) => ({
    default: m.PlaybookBuilderView,
  })),
);

function ViewLoadingFallback({ label }: { label: string }) {
  return (
    <div className="flex flex-1 items-center justify-center bg-[#0B172A] text-sm text-slate-300">
      <div className="flex items-center gap-2.5 rounded-xl border border-[#253D63] bg-[#0F223D] px-5 py-3 shadow-lg">
        <Loader2 className="h-4 w-4 animate-spin text-red-400" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export function App() {
  const store = usePlaybookStore();
  const [activeView, setActiveView] = useState<AppView>('library');
  const [editingPlay, setEditingPlay] = useState<PlayDocument>(() => createNewPlay());
  const [formationBuilderMode, setFormationBuilderMode] = useState(false);
  const [editingFormation, setEditingFormation] = useState<FormationTemplate | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [selectedInstallId, setSelectedInstallId] = useState<string | null>(null);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  const handleNewPlay = () => {
    const fresh = createNewPlay(store.config?.editorDefaults);
    setFormationBuilderMode(false);
    setEditingFormation(null);
    setEditingPlay(fresh);
    setActiveView('editor');
  };

  const handleNewPlayFromFormation = (formation: FormationTemplate) => {
    const fresh = createPlayFromFormation(formation, store.config?.editorDefaults);
    setFormationBuilderMode(false);
    setEditingFormation(null);
    setEditingPlay(fresh);
    setActiveView('editor');
  };

  const handleNewFormation = () => {
    const fresh = createNewPlay(store.config?.editorDefaults);
    fresh.metadata.playCategory = 'Formation';
    fresh.metadata.name = '';
    setEditingFormation(null);
    setFormationBuilderMode(true);
    setEditingPlay(fresh);
    setActiveView('editor');
  };

  const handleEditFormation = (formation: FormationTemplate) => {
    const editable = createEditablePlayFromFormationTemplate(
      formation,
      store.config?.editorDefaults,
    );
    setEditingFormation(formation);
    setFormationBuilderMode(true);
    setEditingPlay(editable);
    setActiveView('editor');
  };

  const handleImportLegacyFormationPlays = async (legacyPlays: PlayDocument[]) => {
    let imported = 0;
    for (const lp of legacyPlays) {
      const template = convertFormationPlayToTemplate(lp);
      await store.saveFormation(template);
      imported += 1;
    }
    if (imported > 0) {
      store.pushToast(
        'success',
        `Imported ${imported} legacy formation play${imported === 1 ? '' : 's'} into Saved Formations.`,
      );
    }
  };

  const handleOpenPlayInEditor = (playId: string) => {
    const found = store.plays.find((p) => p.id === playId);
    if (!found) return;
    setFormationBuilderMode(false);
    setEditingFormation(null);
    setEditingPlay(structuredClone(found));
    setActiveView('editor');
  };

  const handleOpenInstall = (installId: string) => {
    setSelectedInstallId(installId);
    setActiveView('installs');
  };

  const handleActivateBrand = async (brandId: string) => {
    await store.setActiveBrand(brandId);
    const currentInstall = selectedInstallId
      ? store.installs.find((i) => i.id === selectedInstallId)
      : undefined;
    const isMasterInstall =
      Boolean(currentInstall) &&
      store.isCoachView &&
      store.masterInstallIds.has(currentInstall!.id);
    if (currentInstall && !isMasterInstall && currentInstall.brandId !== brandId) {
      await store.saveInstall({ ...currentInstall, brandId }, { silent: true });
    }
  };

  const handleSaveBrand = async (
    profile: Parameters<typeof store.saveBrandProfile>[0],
    options?: Parameters<typeof store.saveBrandProfile>[1],
  ) => {
    const saved = await store.saveBrandProfile(profile, options);
    if (options?.setAsActive) {
      const currentInstall = selectedInstallId
        ? store.installs.find((i) => i.id === selectedInstallId)
        : undefined;
      const isMasterInstall =
        Boolean(currentInstall) &&
        store.isCoachView &&
        store.masterInstallIds.has(currentInstall!.id);
      if (currentInstall && !isMasterInstall && currentInstall.brandId !== saved.id) {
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
          googleSettings={store.googleSettings}
          onEnterCoachView={(overrides) => void store.enterCoachView(overrides)}
          onOwnerSignIn={(overrides) => void store.signInOwnerMode(overrides)}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          onSelectFolder={() => void store.connectNewFolder()}
          onReconnectFolder={() => void store.reconnectSavedFolder()}
          onUseMemorySession={() => void store.connectMemorySession()}
        />
        {isSettingsModalOpen && (
          <GoogleSettingsModal
            resolvedConfig={store.googleSettings}
            storedSettings={store.storedGoogleSettings}
            onSaveSettings={store.saveGoogleSettings}
            onClose={() => setIsSettingsModalOpen(false)}
          />
        )}
        <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
      </>
    );
  }

  const filterOptions = resolveFilterOptions(store.config);
  const isEditingMasterPlay =
    store.isCoachView && store.masterPlayIds.has(editingPlay.id);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#0B172A] text-slate-100">
      <Header
        activeView={activeView}
        onChangeView={(view) => {
          if (view === 'installs') {
            setSelectedInstallId(null);
          }
          setActiveView(view);
        }}
        workspaceName={store.adapter.workspaceName}
        accessMode={store.accessMode}
        hasLocalWorkspaceFolder={store.hasLocalWorkspaceFolder}
        localFolderName={store.localFolderName}
        fsSupported={store.fsSupported}
        isRefreshingMaster={store.isRefreshingMaster}
        playCount={store.plays.length}
        playbookCount={store.playbooks.length}
        installCount={store.installs.length}
        activeBrand={store.activeBrand}
        hasUnsavedEditorChanges={editorDirty}
        onNewPlay={handleNewPlay}
        onRefreshMaster={() => void store.refreshMasterLibrary()}
        onSelectLocalFolder={() => void store.attachCoachLocalFolder()}
        onOpenBrands={() => setIsBrandModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onSwitchFolder={() => void store.disconnectFolder()}
      />

      {activeView === 'library' && (
        <MasterLibraryView
          plays={store.plays}
          formations={store.formations}
          thumbnails={store.thumbnails}
          installs={store.installs}
          brands={store.config?.brands ?? []}
          activeBrandId={store.config?.activeBrandId}
          filterOptions={filterOptions}
          isCoachView={store.isCoachView}
          masterPlayIds={store.masterPlayIds}
          masterFormationIds={store.masterFormationIds}
          masterInstallIds={store.masterInstallIds}
          hasLocalWorkspaceFolder={store.hasLocalWorkspaceFolder}
          fsSupported={store.fsSupported}
          onSelectLocalFolder={() => void store.attachCoachLocalFolder()}
          onSaveFilterOptions={store.saveFilterOptions}
          onNewPlay={handleNewPlay}
          onOpenEditor={handleOpenPlayInEditor}
          onDuplicatePlay={async (id) => {
            await store.duplicatePlay(id);
          }}
          onFlipCopyPlay={async (id) => {
            await store.flipCopyPlay(id);
          }}
          onDeletePlay={store.deletePlay}
          favoritePlayIds={store.favoritePlayIds}
          onToggleFavoritePlay={store.toggleFavoritePlay}
          onNewFormation={handleNewFormation}
          onNewPlayFromFormation={handleNewPlayFromFormation}
          onEditFormation={handleEditFormation}
          onDuplicateFormation={async (id) => {
            await store.duplicateFormation(id);
          }}
          onDeleteFormation={store.deleteFormation}
          onImportLegacyFormationPlays={handleImportLegacyFormationPlays}
          onAddPlaysToInstall={store.addPlaysToInstall}
          onOpenInstall={handleOpenInstall}
        />
      )}

      {activeView === 'editor' && (
        <Suspense fallback={<ViewLoadingFallback label="Loading Play Editor..." />}>
          <PlayEditorView
            key={editingPlay.id}
            play={editingPlay}
            formations={store.formations}
            defenses={store.defenses}
            templates={store.templates}
            filterOptions={filterOptions}
            isCoachView={store.isCoachView}
            isEditingMasterPlay={isEditingMasterPlay}
            hasLocalWorkspaceFolder={store.hasLocalWorkspaceFolder}
            masterFormationIds={store.masterFormationIds}
            masterDefenseIds={store.masterDefenseIds}
            masterTemplateIds={store.masterTemplateIds}
            formationBuilderMode={formationBuilderMode}
            editingFormation={editingFormation}
            onExitFormationBuilder={() => {
              setFormationBuilderMode(false);
              setEditingFormation(null);
              setActiveView('library');
            }}
            onSavePlay={async (nextPlay) => {
              const saved = await store.savePlayWithPng(nextPlay);
              setEditingPlay(saved);
              return saved;
            }}
            onSaveLocalCopy={async (nextPlay) => {
              const saved = await store.savePlayAsLocalCopy(nextPlay);
              setEditingPlay(saved);
              return saved;
            }}
            isFavorite={store.favoritePlayIds.has(editingPlay.id)}
            onToggleFavorite={store.toggleFavoritePlay}
            onSaveFormation={store.saveFormation}
            onDeleteFormation={store.deleteFormation}
            onSaveDefense={store.saveDefense}
            onDeleteDefense={store.deleteDefense}
            onSaveTemplate={store.saveTemplate}
            onDeleteTemplate={store.deleteTemplate}
            onSaveFilterOptions={store.saveFilterOptions}
            onDirtyChange={setEditorDirty}
          />
        </Suspense>
      )}

      {activeView === 'playbooks' && (
        <Suspense fallback={<ViewLoadingFallback label="Loading Playbook Builder..." />}>
          <PlaybookBuilderView
            playbooks={store.playbooks}
            plays={store.plays}
            formations={store.formations}
            thumbnails={store.thumbnails}
            installs={store.installs}
            config={store.config}
            brandLogos={store.brandLogos}
            onSavePlaybook={store.savePlaybook}
            onCreatePlaybook={store.createPlaybook}
            onDuplicatePlaybook={store.duplicatePlaybook}
            onDeletePlaybook={store.deletePlaybook}
            onSaveInstall={store.saveInstall}
            onOpenInstall={handleOpenInstall}
            onOpenPlayInEditor={handleOpenPlayInEditor}
            isCoachView={store.isCoachView}
            masterPlaybookIds={store.masterPlaybookIds}
            masterBrands={store.masterBrands}
            hasLocalWorkspaceFolder={store.hasLocalWorkspaceFolder}
            onNotify={store.pushToast}
          />
        </Suspense>
      )}

      {activeView === 'installs' && (
        <Suspense fallback={<ViewLoadingFallback label="Loading Install Builder..." />}>
          <InstallsView
            installs={store.installs}
            selectedInstallId={selectedInstallId}
            onSelectInstallId={setSelectedInstallId}
            plays={store.plays}
            thumbnails={store.thumbnails}
            favoritePlayIds={store.favoritePlayIds}
            config={store.config}
            brandLogos={store.brandLogos}
            filterOptions={filterOptions}
            onSaveFilterOptions={store.saveFilterOptions}
            onSaveInstall={store.saveInstall}
            onCreateInstall={store.createInstall}
            onDuplicateInstall={store.duplicateInstall}
            onDeleteInstall={store.deleteInstall}
            onSwitchBrand={handleActivateBrand}
            onOpenBrandsModal={() => setIsBrandModalOpen(true)}
            onOpenPlayInEditor={handleOpenPlayInEditor}
            isCoachView={store.isCoachView}
            masterInstallIds={store.masterInstallIds}
            masterBrands={store.masterBrands}
            hasLocalWorkspaceFolder={store.hasLocalWorkspaceFolder}
            ownerAccessToken={store.ownerAccessToken}
            googleOAuthClientId={store.googleSettings.clientId}
            onExportSlidePngs={store.exportInstallPngs}
            onOpenGoogleSettings={() => setIsSettingsModalOpen(true)}
            onNotify={store.pushToast}
          />
        </Suspense>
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

      {isSettingsModalOpen && (
        <GoogleSettingsModal
          resolvedConfig={store.googleSettings}
          storedSettings={store.storedGoogleSettings}
          onSaveSettings={async (next) => {
            await store.saveGoogleSettings(next);
            if (!store.isCoachView && store.config && next.clientId !== undefined) {
              await store.saveGoogleOAuthClientId(next.clientId);
            }
          }}
          onClose={() => setIsSettingsModalOpen(false)}
        />
      )}

      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}

export default App;
