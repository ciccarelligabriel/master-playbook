import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlaybookStorageAdapter } from '../storage/adapter';
import { CoachCompositeStorageAdapter } from '../storage/coachCompositeAdapter';
import {
  GoogleDriveMasterReader,
  GoogleDriveStorageAdapter,
} from '../storage/googleDriveAdapter';
import {
  clearCachedOwnerAccessToken,
  getCachedOwnerAccessToken,
  requestOwnerGoogleAccessToken,
  verifyDriveFolderAccess,
} from '../storage/googleDriveClient';
import {
  LocalFolderStorageAdapter,
  checkHandlePermission,
  clearSavedDirectoryHandle,
  getSavedDirectoryHandle,
  isFileSystemAccessSupported,
  pickAndSaveDirectory,
  requestHandlePermission,
} from '../storage/localFolderAdapter';
import { MemoryStorageAdapter } from '../storage/memoryAdapter';
import type {
  BrandProfile,
  DefenseTemplate,
  FilterOptionsConfig,
  FormationTemplate,
  InstallManifest,
  InstallSlidePlayCard,
  PlayDocument,
  PlayTemplate,
  PlaybookConfig,
  PlaybookPlan,
} from '../types/playbook';
import {
  createStarterDefenseTemplates,
  resolveFilterOptions,
} from '../utils/defaults';
import { exportInstallSlidesAsPngs } from '../utils/exportInstallPngs';
import { mirrorPlayDocument } from '../utils/fieldGeometry';
import {
  extractDriveFolderId,
  loadStoredGoogleSettings,
  resolveGoogleRuntimeConfig,
  saveStoredGoogleSettings,
  type StoredGoogleSettings,
} from '../utils/googleConfig';
import {
  createNewInstallManifest,
  createPlayCardSlide,
  resolveBrandForInstall,
  sanitizeBrandLogoFileName,
} from '../utils/installDeck';
import {
  createNewPlaybookPlan,
  type PlaybookStarterPreset,
} from '../utils/playbookBuilder';
import { createStarterTemplates } from '../utils/templates';

export type ConnectionStatus =
  | 'checking'
  | 'needs-folder'
  | 'needs-reconnect'
  | 'connected';

export type AccessMode = 'coach' | 'owner' | 'local' | 'memory' | null;

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type AddToInstallTarget =
  | { mode: 'existing'; installId: string }
  | {
      mode: 'new';
      title: string;
      teamLevel: string;
      brandId?: string;
      teamLabels?: string[];
      topics?: string[];
    };

export function usePlaybookStore() {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('checking');
  const [accessMode, setAccessMode] = useState<AccessMode>(null);
  const [savedHandleName, setSavedHandleName] = useState<string | null>(null);
  const [savedHandle, setSavedHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [adapter, setAdapter] = useState<PlaybookStorageAdapter | null>(null);
  const [fsSupported] = useState<boolean>(() => isFileSystemAccessSupported());

  const [storedGoogleSettings, setStoredGoogleSettings] = useState<StoredGoogleSettings>(
    () => loadStoredGoogleSettings(),
  );
  const [masterFolderName, setMasterFolderName] = useState<string | null>(null);
  const [localFolderName, setLocalFolderName] = useState<string | null>(null);
  const [ownerAccessToken, setOwnerAccessToken] = useState<string | null>(null);
  const [isRefreshingMaster, setIsRefreshingMaster] = useState(false);

  const [masterPlayIds, setMasterPlayIds] = useState<Set<string>>(() => new Set());
  const [masterFormationIds, setMasterFormationIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [masterDefenseIds, setMasterDefenseIds] = useState<Set<string>>(() => new Set());
  const [masterTemplateIds, setMasterTemplateIds] = useState<Set<string>>(() => new Set());
  const [masterInstallIds, setMasterInstallIds] = useState<Set<string>>(() => new Set());
  const [masterPlaybookIds, setMasterPlaybookIds] = useState<Set<string>>(() => new Set());
  const [masterBrands, setMasterBrands] = useState<BrandProfile[]>([]);

  const [config, setConfig] = useState<PlaybookConfig | null>(null);
  const [plays, setPlays] = useState<PlayDocument[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [brandLogos, setBrandLogos] = useState<Record<string, string>>({});
  const [formations, setFormations] = useState<FormationTemplate[]>([]);
  const [defenses, setDefenses] = useState<DefenseTemplate[]>([]);
  const [templates, setTemplates] = useState<PlayTemplate[]>([]);
  const [installs, setInstalls] = useState<InstallManifest[]>([]);
  const [playbooks, setPlaybooks] = useState<PlaybookPlan[]>([]);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const thumbnailsRef = useRef<Record<string, string>>({});
  const brandLogosRef = useRef<Record<string, string>>({});
  const configRef = useRef<PlaybookConfig | null>(null);
  const connectGenerationRef = useRef(0);
  const defenseRefreshPromiseRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    thumbnailsRef.current = thumbnails;
  }, [thumbnails]);

  useEffect(() => {
    brandLogosRef.current = brandLogos;
  }, [brandLogos]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (type: ToastItem['type'], message: string) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  const revokeAllThumbnails = useCallback(() => {
    Object.values(thumbnailsRef.current).forEach((url) => URL.revokeObjectURL(url));
    setThumbnails({});
  }, []);

  const revokeAllBrandLogos = useCallback(() => {
    Object.values(brandLogosRef.current).forEach((url) => URL.revokeObjectURL(url));
    setBrandLogos({});
  }, []);

  useEffect(() => {
    return () => {
      Object.values(thumbnailsRef.current).forEach((url) => URL.revokeObjectURL(url));
      Object.values(brandLogosRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const syncMasterIdSets = useCallback((nextAdapter: PlaybookStorageAdapter) => {
    if (nextAdapter instanceof CoachCompositeStorageAdapter) {
      setMasterPlayIds(new Set(nextAdapter.masterPlayIds));
      setMasterFormationIds(new Set(nextAdapter.masterFormationIds));
      setMasterDefenseIds(new Set(nextAdapter.masterDefenseIds));
      setMasterTemplateIds(new Set(nextAdapter.masterTemplateIds));
      setMasterInstallIds(new Set(nextAdapter.masterInstallIds));
      setMasterPlaybookIds(new Set(nextAdapter.masterPlaybookIds));
      setMasterBrands(nextAdapter.getMasterBrands());
      setLocalFolderName(
        nextAdapter.hasLocalFolder() ? nextAdapter.getLocalAdapter().workspaceName : null,
      );
    } else {
      setMasterPlayIds(new Set());
      setMasterFormationIds(new Set());
      setMasterDefenseIds(new Set());
      setMasterTemplateIds(new Set());
      setMasterInstallIds(new Set());
      setMasterPlaybookIds(new Set());
      setMasterBrands([]);
      setLocalFolderName(
        nextAdapter.mode === 'local-folder' ? nextAdapter.workspaceName : null,
      );
    }
  }, []);

  const hydrateFromAdapter = useCallback(
    async (
      nextAdapter: PlaybookStorageAdapter,
      options?: { mode?: AccessMode; skipSeed?: boolean },
    ) => {
      setIsLoadingWorkspace(true);
      setConnectionError(null);
      try {
        let loadedConfig = await nextAdapter.initStructure();
        const [
          loadedPlays,
          loadedFormations,
          initialDefenses,
          initialTemplates,
          loadedInstalls,
          loadedPlaybooks,
        ] = await Promise.all([
          nextAdapter.listPlays(),
          nextAdapter.listFormations(),
          nextAdapter.listDefenses(),
          nextAdapter.listTemplates(),
          nextAdapter.listInstalls(),
          nextAdapter.listPlaybooks(),
        ]);

        let loadedDefenses = initialDefenses;
        let loadedTemplates = initialTemplates;
        let configNeedsSave = false;
        const nextSeeded = { ...(loadedConfig.seededDefaults ?? {}) };

        const shouldSeed = !options?.skipSeed && nextAdapter.mode !== 'coach-drive';
        if (shouldSeed && !nextSeeded.defenses && loadedDefenses.length === 0) {
          const starterDefenses = createStarterDefenseTemplates();
          await Promise.all(starterDefenses.map((d) => nextAdapter.saveDefense(d)));
          loadedDefenses = starterDefenses.sort((a, b) => a.name.localeCompare(b.name));
          nextSeeded.defenses = true;
          configNeedsSave = true;
        }

        if (shouldSeed && !nextSeeded.templates && loadedTemplates.length === 0) {
          const starterTemplates = createStarterTemplates();
          await Promise.all(starterTemplates.map((t) => nextAdapter.saveTemplate(t)));
          loadedTemplates = starterTemplates.sort((a, b) => a.name.localeCompare(b.name));
          nextSeeded.templates = true;
          configNeedsSave = true;
        }

        const resolvedFilterOptions = resolveFilterOptions(loadedConfig);
        if (!loadedConfig.filterOptions && shouldSeed) {
          configNeedsSave = true;
        }

        if (configNeedsSave) {
          loadedConfig = {
            ...loadedConfig,
            filterOptions: resolvedFilterOptions,
            seededDefaults: nextSeeded,
            updatedAt: new Date().toISOString(),
          };
          await nextAdapter.saveConfig(loadedConfig);
        }

        const nextThumbs: Record<string, string> = {};
        const nextLogos: Record<string, string> = {};
        await Promise.all([
          ...loadedPlays.map(async (play) => {
            try {
              const blob = await nextAdapter.getPlayPngBlob(play.id);
              if (blob) {
                nextThumbs[play.id] = URL.createObjectURL(blob);
              }
            } catch {
              // Ignore missing thumbnail so card displays fallback cleanly
            }
          }),
          ...loadedConfig.brands.map(async (brand) => {
            if (!brand.logoFileName) return;
            try {
              const blob = await nextAdapter.getBrandLogoBlob(brand.logoFileName);
              if (blob) {
                nextLogos[brand.id] = URL.createObjectURL(blob);
              }
            } catch {
              // Ignore missing logo file cleanly
            }
          }),
        ]);

        if (nextAdapter instanceof CoachCompositeStorageAdapter) {
          for (const [brandId, blob] of Object.entries(nextAdapter.getMasterBrandLogoBlobs())) {
            if (!nextLogos[brandId]) {
              nextLogos[brandId] = URL.createObjectURL(blob);
            }
          }
        }

        connectGenerationRef.current += 1;
        const connectGen = connectGenerationRef.current;

        revokeAllThumbnails();
        revokeAllBrandLogos();
        configRef.current = loadedConfig;
        setAdapter(nextAdapter);
        setConfig(loadedConfig);
        setPlays(loadedPlays);
        setThumbnails(nextThumbs);
        setBrandLogos(nextLogos);
        setFormations(loadedFormations);
        setDefenses(loadedDefenses);
        setTemplates(loadedTemplates);
        setInstalls(loadedInstalls);
        setPlaybooks(loadedPlaybooks);
        syncMasterIdSets(nextAdapter);

        const staleDefensePlays = loadedPlays.filter(
          (p) =>
            p.canvas.showDefense &&
            p.canvas.defense.length > 0 &&
            !p.canvas.includeDefenseInExport,
        );
        if (staleDefensePlays.length > 0) {
          defenseRefreshPromiseRef.current = (async () => {
            try {
              const { renderPlayToPngBlob } = await import('../utils/exportCanvasPng');
              for (const stalePlay of staleDefensePlays) {
                if (connectGenerationRef.current !== connectGen) return;
                try {
                  const blob = await renderPlayToPngBlob(stalePlay);
                  if (connectGenerationRef.current !== connectGen) return;
                  const nextUrl = URL.createObjectURL(blob);
                  setThumbnails((prev) => {
                    if (prev[stalePlay.id]) {
                      URL.revokeObjectURL(prev[stalePlay.id]);
                    }
                    const next = { ...prev, [stalePlay.id]: nextUrl };
                    thumbnailsRef.current = next;
                    return next;
                  });
                } catch {
                  continue;
                }
              }
            } catch {
              // Keep existing thumbnails if background refresh fails
            }
          })();
        } else {
          defenseRefreshPromiseRef.current = Promise.resolve();
        }

        if (options?.mode) {
          setAccessMode(options.mode);
        } else if (nextAdapter.mode === 'coach-drive') {
          setAccessMode('coach');
        } else if (nextAdapter.mode === 'google-drive-owner') {
          setAccessMode('owner');
        } else if (nextAdapter.mode === 'local-folder') {
          setAccessMode('local');
        } else {
          setAccessMode('memory');
        }
        setConnectionStatus('connected');
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to initialize workspace folder.';
        setConnectionError(message);
        pushToast('error', message);
        throw err;
      } finally {
        setIsLoadingWorkspace(false);
      }
    },
    [pushToast, revokeAllBrandLogos, revokeAllThumbnails, syncMasterIdSets],
  );

  // Check IndexedDB on mount for a persisted directory handle
  useEffect(() => {
    let active = true;
    async function checkSaved() {
      const runtime = resolveGoogleRuntimeConfig({
        storedOverride: loadStoredGoogleSettings(),
      });
      const hasDriveEntryConfig = Boolean(
        runtime.masterFolderId && (runtime.apiKey || runtime.clientId),
      );

      if (!isFileSystemAccessSupported()) {
        if (active) setConnectionStatus('needs-folder');
        return;
      }
      const handle = await getSavedDirectoryHandle();
      if (!active) return;

      if (!handle) {
        setConnectionStatus('needs-folder');
        return;
      }

      setSavedHandle(handle);
      setSavedHandleName(handle.name);

      // When Drive Master is configured (env var or ?master= URL), present the dual-entry Landing Screen
      if (hasDriveEntryConfig) {
        setConnectionStatus('needs-folder');
        return;
      }

      try {
        const perm = await checkHandlePermission(handle);
        if (!active) return;
        if (perm === 'granted') {
          await hydrateFromAdapter(new LocalFolderStorageAdapter(handle), {
            mode: 'local',
          });
        } else {
          setConnectionStatus('needs-reconnect');
        }
      } catch {
        if (active) setConnectionStatus('needs-reconnect');
      }
    }

    void checkSaved();
    return () => {
      active = false;
    };
  }, [hydrateFromAdapter]);

  const connectNewFolder = useCallback(async () => {
    setConnectionError(null);
    try {
      const handle = await pickAndSaveDirectory();
      const granted = await requestHandlePermission(handle);
      if (!granted) {
        setConnectionError('Read/write permission is required for your MasterPlaybook folder.');
        return;
      }
      setSavedHandle(handle);
      setSavedHandleName(handle.name);
      await hydrateFromAdapter(new LocalFolderStorageAdapter(handle));
      pushToast('success', `Connected to local folder "${handle.name}"`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Could not open directory picker.';
      setConnectionError(message);
    }
  }, [hydrateFromAdapter, pushToast]);

  const reconnectSavedFolder = useCallback(async () => {
    if (!savedHandle) {
      await connectNewFolder();
      return;
    }
    setConnectionError(null);
    try {
      const granted = await requestHandlePermission(savedHandle);
      if (!granted) {
        setConnectionError(
          `Permission to "${savedHandle.name}" was declined. Grant access or pick another folder.`,
        );
        return;
      }
      await hydrateFromAdapter(new LocalFolderStorageAdapter(savedHandle));
      pushToast('success', `Reconnected "${savedHandle.name}"`);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Saved folder handle is no longer accessible. Please select your folder again.';
      setConnectionError(message);
      setConnectionStatus('needs-folder');
    }
  }, [connectNewFolder, hydrateFromAdapter, pushToast, savedHandle]);

  const connectMemorySession = useCallback(async () => {
    const memoryAdapter = new MemoryStorageAdapter();
    await hydrateFromAdapter(memoryAdapter);
    pushToast('info', 'Temporary session active — plays are kept in memory only.');
  }, [hydrateFromAdapter, pushToast]);

  const saveGoogleSettings = useCallback(
    async (next: StoredGoogleSettings) => {
      const cleaned: StoredGoogleSettings = {
        apiKey: next.apiKey?.trim() || undefined,
        clientId: next.clientId?.trim() || undefined,
        masterFolderId: next.masterFolderId
          ? extractDriveFolderId(next.masterFolderId) || undefined
          : undefined,
      };
      saveStoredGoogleSettings(cleaned);
      setStoredGoogleSettings(cleaned);
      pushToast('success', 'Saved Google Drive settings');
    },
    [pushToast],
  );

  const enterCoachView = useCallback(
    async (overrides?: { apiKey?: string; masterFolderId?: string }) => {
      setConnectionError(null);
      const mergedStored: StoredGoogleSettings = {
        ...storedGoogleSettings,
        ...(overrides?.apiKey?.trim() ? { apiKey: overrides.apiKey.trim() } : {}),
        ...(overrides?.masterFolderId?.trim()
          ? { masterFolderId: extractDriveFolderId(overrides.masterFolderId) }
          : {}),
      };
      if (overrides?.apiKey?.trim() || overrides?.masterFolderId?.trim()) {
        saveStoredGoogleSettings(mergedStored);
        setStoredGoogleSettings(mergedStored);
      }

      const resolved = resolveGoogleRuntimeConfig({
        configClientId: configRef.current?.googleOAuthClientId,
        storedOverride: mergedStored,
      });

      if (!resolved.masterFolderId) {
        const msg =
          'Enter a Master Google Drive Folder ID or share link (or set VITE_MASTER_FOLDER_ID).';
        setConnectionError(msg);
        return;
      }
      if (!resolved.apiKey) {
        const msg =
          'Enter a Google Drive API Key for read-only Coach View (or set VITE_GOOGLE_API_KEY).';
        setConnectionError(msg);
        return;
      }

      setIsLoadingWorkspace(true);
      try {
        const folderInfo = await verifyDriveFolderAccess(resolved.masterFolderId, {
          kind: 'api-key',
          apiKey: resolved.apiKey,
        });

        let localAdapter: PlaybookStorageAdapter = new MemoryStorageAdapter();
        if (isFileSystemAccessSupported()) {
          const handle = await getSavedDirectoryHandle();
          if (handle) {
            const perm = await checkHandlePermission(handle).catch(() => 'prompt');
            if (perm === 'granted') {
              localAdapter = new LocalFolderStorageAdapter(handle);
              setSavedHandle(handle);
              setSavedHandleName(handle.name);
            }
          }
        }

        const reader = new GoogleDriveMasterReader({
          folderId: folderInfo.id,
          folderName: folderInfo.name,
          auth: { kind: 'api-key', apiKey: resolved.apiKey },
        });
        const composite = new CoachCompositeStorageAdapter(reader, localAdapter);

        setMasterFolderName(folderInfo.name);
        setOwnerAccessToken(null);
        await hydrateFromAdapter(composite, { mode: 'coach', skipSeed: true });
        pushToast(
          'success',
          localAdapter.mode === 'local-folder'
            ? `Coach View ready · Master "${folderInfo.name}" + Local "${localAdapter.workspaceName}"`
            : `Coach View ready · Master "${folderInfo.name}" (read-only)`,
        );
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to connect to the shared Master Drive folder.';
        setConnectionError(message);
        pushToast('error', message);
      } finally {
        setIsLoadingWorkspace(false);
      }
    },
    [hydrateFromAdapter, pushToast, storedGoogleSettings],
  );

  const attachCoachLocalFolder = useCallback(async () => {
    if (!(adapter instanceof CoachCompositeStorageAdapter)) {
      await connectNewFolder();
      return;
    }
    try {
      const handle = await pickAndSaveDirectory();
      const granted = await requestHandlePermission(handle);
      if (!granted) {
        pushToast('error', 'Read/write permission is required for your local workspace folder.');
        return;
      }

      const prevLocal = adapter.getLocalAdapter();
      const nextLocal = new LocalFolderStorageAdapter(handle);
      await nextLocal.initStructure();

      // Migrate any in-memory local installs/playbooks/plays created during this session
      if (prevLocal.mode === 'memory') {
        const [
          prevConfig,
          nextConfig,
          memPlays,
          memInstalls,
          memPlaybooks,
          memFormations,
          memDefenses,
          memTemplates,
        ] = await Promise.all([
          prevLocal.initStructure(),
          nextLocal.initStructure(),
          prevLocal.listPlays(),
          prevLocal.listInstalls(),
          prevLocal.listPlaybooks(),
          prevLocal.listFormations(),
          prevLocal.listDefenses(),
          prevLocal.listTemplates(),
        ]);
        const memFavs = prevConfig.favoritePlayIds ?? [];
        if (memFavs.length > 0) {
          const mergedFavs = Array.from(
            new Set([...(nextConfig.favoritePlayIds ?? []), ...memFavs]),
          );
          await nextLocal.saveConfig({
            ...nextConfig,
            favoritePlayIds: mergedFavs,
            updatedAt: new Date().toISOString(),
          });
        }
        for (const p of memPlays) {
          const blob = (await prevLocal.getPlayPngBlob(p.id)) ?? new Blob([], { type: 'image/png' });
          await nextLocal.savePlay(p, blob);
        }
        for (const inst of memInstalls) await nextLocal.saveInstall(inst);
        for (const pb of memPlaybooks) await nextLocal.savePlaybook(pb);
        for (const f of memFormations) await nextLocal.saveFormation(f);
        for (const d of memDefenses) await nextLocal.saveDefense(d);
        for (const t of memTemplates) await nextLocal.saveTemplate(t);
      }

      adapter.attachLocalAdapter(nextLocal);
      setSavedHandle(handle);
      setSavedHandleName(handle.name);
      await hydrateFromAdapter(adapter, { mode: 'coach', skipSeed: true });
      pushToast('success', `Local workspace "${handle.name}" connected for your installs & copies`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const message = err instanceof Error ? err.message : 'Could not select local folder.';
      pushToast('error', message);
    }
  }, [adapter, connectNewFolder, hydrateFromAdapter, pushToast]);

  const signInOwnerMode = useCallback(
    async (overrides?: { clientId?: string; masterFolderId?: string }) => {
      setConnectionError(null);
      const mergedStored: StoredGoogleSettings = {
        ...storedGoogleSettings,
        ...(overrides?.clientId?.trim() ? { clientId: overrides.clientId.trim() } : {}),
        ...(overrides?.masterFolderId?.trim()
          ? { masterFolderId: extractDriveFolderId(overrides.masterFolderId) }
          : {}),
      };
      if (overrides?.clientId?.trim() || overrides?.masterFolderId?.trim()) {
        saveStoredGoogleSettings(mergedStored);
        setStoredGoogleSettings(mergedStored);
      }

      const resolved = resolveGoogleRuntimeConfig({
        configClientId: configRef.current?.googleOAuthClientId,
        storedOverride: mergedStored,
      });

      if (!resolved.clientId) {
        setConnectionError(
          'Owner Mode requires a Google OAuth 2.0 Web Client ID (set VITE_GOOGLE_CLIENT_ID or add it in Settings).',
        );
        return;
      }
      if (!resolved.masterFolderId) {
        setConnectionError(
          'Enter your Master Google Drive Folder ID or share link (or set VITE_MASTER_FOLDER_ID).',
        );
        return;
      }

      setIsLoadingWorkspace(true);
      try {
        const token = await requestOwnerGoogleAccessToken(resolved.clientId);
        const folderInfo = await verifyDriveFolderAccess(resolved.masterFolderId, {
          kind: 'oauth',
          accessToken: token,
        });

        if (!folderInfo.canEdit) {
          clearCachedOwnerAccessToken();
          setOwnerAccessToken(null);
          throw new Error(
            'This Google account does not have edit permission on the Master Folder. Use Coach View instead.',
          );
        }

        const driveAdapter = new GoogleDriveStorageAdapter({
          folderId: folderInfo.id,
          folderName: folderInfo.name,
          accessToken: token,
        });
        setOwnerAccessToken(token);
        setMasterFolderName(folderInfo.name);
        await hydrateFromAdapter(driveAdapter, { mode: 'owner' });
        pushToast('success', `Owner Mode unlocked for "${folderInfo.name}"`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Owner Sign-In failed.';
        setConnectionError(message);
        pushToast('error', message);
      } finally {
        setIsLoadingWorkspace(false);
      }
    },
    [hydrateFromAdapter, pushToast, storedGoogleSettings],
  );

  const refreshMasterLibrary = useCallback(async () => {
    if (!adapter) return;
    setIsRefreshingMaster(true);
    try {
      if (adapter instanceof CoachCompositeStorageAdapter) {
        const snap = await adapter.refreshMaster();
        await hydrateFromAdapter(adapter, { mode: 'coach', skipSeed: true });
        const parts = [`${snap.plays.length} plays`];
        if (snap.installs.length > 0) parts.push(`${snap.installs.length} installs`);
        if (snap.playbooks.length > 0) parts.push(`${snap.playbooks.length} playbooks`);
        pushToast('success', `Master Library refreshed (${parts.join(', ')})`);
      } else if (adapter instanceof GoogleDriveStorageAdapter) {
        await hydrateFromAdapter(adapter, { mode: 'owner' });
        pushToast('success', 'Master Library refreshed from Google Drive');
      } else {
        await hydrateFromAdapter(adapter);
        pushToast('success', 'Workspace refreshed');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to refresh Master Library.';
      pushToast('error', msg);
    } finally {
      setIsRefreshingMaster(false);
    }
  }, [adapter, hydrateFromAdapter, pushToast]);

  const disconnectFolder = useCallback(async () => {
    connectGenerationRef.current += 1;
    defenseRefreshPromiseRef.current = Promise.resolve();
    revokeAllThumbnails();
    revokeAllBrandLogos();
    setAdapter(null);
    setAccessMode(null);
    setPlays([]);
    setFormations([]);
    setDefenses([]);
    setTemplates([]);
    setInstalls([]);
    setPlaybooks([]);
    setMasterFolderName(null);
    setLocalFolderName(null);
    setMasterPlayIds(new Set());
    setMasterFormationIds(new Set());
    setMasterDefenseIds(new Set());
    setMasterTemplateIds(new Set());
    setMasterInstallIds(new Set());
    setMasterPlaybookIds(new Set());
    setMasterBrands([]);
    configRef.current = null;
    setConfig(null);
    if (accessMode === 'local') {
      await clearSavedDirectoryHandle().catch(() => undefined);
      setSavedHandle(null);
      setSavedHandleName(null);
    }
    setOwnerAccessToken(null);
    setConnectionStatus('needs-folder');
  }, [accessMode, revokeAllBrandLogos, revokeAllThumbnails]);

  const savePlayWithPng = useCallback(
    async (play: PlayDocument): Promise<PlayDocument> => {
      if (!adapter) {
        throw new Error('No workspace connected.');
      }
      const cloned = structuredClone(play);
      cloned.canvas.includeDefenseInExport = cloned.canvas.showDefense;
      const nextPlay: PlayDocument = {
        ...cloned,
        updatedAt: new Date().toISOString(),
      };
      const { renderPlayToPngBlob } = await import('../utils/exportCanvasPng');
      const pngBlob = await renderPlayToPngBlob(nextPlay);
      await adapter.savePlay(nextPlay, pngBlob);

      const nextThumbUrl = URL.createObjectURL(pngBlob);
      setThumbnails((prev) => {
        if (prev[nextPlay.id]) {
          URL.revokeObjectURL(prev[nextPlay.id]);
        }
        return { ...prev, [nextPlay.id]: nextThumbUrl };
      });

      setPlays((prev) => {
        const exists = prev.some((p) => p.id === nextPlay.id);
        const updated = exists
          ? prev.map((p) => (p.id === nextPlay.id ? nextPlay : p))
          : [nextPlay, ...prev];
        return updated.sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });

      pushToast('success', `Saved "${nextPlay.metadata.name}" (.json + 2x .png)`);
      return nextPlay;
    },
    [adapter, pushToast],
  );

  const savePlayAsLocalCopy = useCallback(
    async (play: PlayDocument): Promise<PlayDocument> => {
      if (!adapter) {
        throw new Error('No workspace connected.');
      }
      const now = new Date().toISOString();
      const baseName = play.metadata.name.trim() || 'Untitled Play';
      const copyName = baseName.endsWith('(Local Copy)')
        ? baseName
        : `${baseName} (Local Copy)`;
      const copy: PlayDocument = {
        ...structuredClone(play),
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
        metadata: {
          ...play.metadata,
          name: copyName,
        },
      };
      const saved = await savePlayWithPng(copy);
      return saved;
    },
    [adapter, savePlayWithPng],
  );

  const exportInstallPngs = useCallback(
    async (opts: {
      manifest: InstallManifest;
      brand: BrandProfile;
      brandLogoUrl?: string;
      playsById: Record<string, PlayDocument>;
      onProgress?: (current: number, total: number) => void;
    }) => {
      const localExporter = adapter?.exportSlidePngs
        ? (folder: string, slides: Array<{ fileName: string; blob: Blob }>) =>
            adapter.exportSlidePngs!(folder, slides)
        : undefined;
      await defenseRefreshPromiseRef.current.catch(() => undefined);
      return exportInstallSlidesAsPngs({
        manifest: opts.manifest,
        brand: opts.brand,
        brandLogoUrl: opts.brandLogoUrl,
        playsById: opts.playsById,
        thumbnails: thumbnailsRef.current,
        localExporter,
        onProgress: opts.onProgress,
      });
    },
    [adapter],
  );

  const duplicatePlay = useCallback(
    async (playId: string): Promise<PlayDocument | null> => {
      const source = plays.find((p) => p.id === playId);
      if (!source || !adapter) return null;

      const now = new Date().toISOString();
      const copy: PlayDocument = {
        ...structuredClone(source),
        id: crypto.randomUUID(),
        createdAt: now,
        updatedAt: now,
        metadata: {
          ...source.metadata,
          name: `${source.metadata.name} (Copy)`,
        },
      };
      return savePlayWithPng(copy);
    },
    [adapter, plays, savePlayWithPng],
  );

  const flipCopyPlay = useCallback(
    async (playId: string): Promise<PlayDocument | null> => {
      const source = plays.find((p) => p.id === playId);
      if (!source || !adapter) return null;

      const flipped = mirrorPlayDocument(source, { asCopy: true });
      return savePlayWithPng(flipped);
    },
    [adapter, plays, savePlayWithPng],
  );

  const deletePlay = useCallback(
    async (playId: string) => {
      if (!adapter) return;
      const target = plays.find((p) => p.id === playId);
      await adapter.deletePlay(playId);
      setPlays((prev) => prev.filter((p) => p.id !== playId));
      setThumbnails((prev) => {
        if (prev[playId]) {
          URL.revokeObjectURL(prev[playId]);
        }
        const next = { ...prev };
        delete next[playId];
        return next;
      });
      const currentConfig = configRef.current;
      if (currentConfig?.favoritePlayIds?.includes(playId)) {
        try {
          const nextConfig: PlaybookConfig = {
            ...structuredClone(currentConfig),
            favoritePlayIds: currentConfig.favoritePlayIds.filter((id) => id !== playId),
            updatedAt: new Date().toISOString(),
          };
          await adapter.saveConfig(nextConfig);
          configRef.current = nextConfig;
          setConfig(nextConfig);
        } catch {
          // Non-fatal: play itself is already deleted
        }
      }
      pushToast('info', `Deleted "${target?.metadata.name ?? 'play'}"`);
    },
    [adapter, plays, pushToast],
  );

  const saveFormation = useCallback(
    async (formation: FormationTemplate) => {
      if (!adapter) return;
      const stamped: FormationTemplate = {
        ...structuredClone(formation),
        updatedAt: new Date().toISOString(),
      };
      await adapter.saveFormation(stamped);
      setFormations((prev) => {
        const exists = prev.some((f) => f.id === stamped.id);
        const next = exists
          ? prev.map((f) => (f.id === stamped.id ? stamped : f))
          : [...prev, stamped];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      pushToast('success', `Saved formation "${stamped.name}"`);
    },
    [adapter, pushToast],
  );

  const duplicateFormation = useCallback(
    async (formationId: string): Promise<FormationTemplate | null> => {
      const source = formations.find((f) => f.id === formationId);
      if (!source || !adapter) return null;
      const isMasterCopy =
        adapter instanceof CoachCompositeStorageAdapter &&
        adapter.masterFormationIds.has(formationId);
      const now = new Date().toISOString();
      const cloned: FormationTemplate = {
        ...structuredClone(source),
        id: crypto.randomUUID(),
        name: isMasterCopy ? `${source.name} (Local Copy)` : `${source.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
      };
      await saveFormation(cloned);
      return cloned;
    },
    [adapter, formations, saveFormation],
  );

  const deleteFormation = useCallback(
    async (formationId: string) => {
      if (!adapter) return;
      await adapter.deleteFormation(formationId);
      setFormations((prev) => prev.filter((f) => f.id !== formationId));
      pushToast('info', 'Removed saved formation');
    },
    [adapter, pushToast],
  );

  const saveDefense = useCallback(
    async (defense: DefenseTemplate) => {
      if (!adapter) return;
      const stamped: DefenseTemplate = {
        ...structuredClone(defense),
        updatedAt: new Date().toISOString(),
      };
      await adapter.saveDefense(stamped);
      setDefenses((prev) => {
        const exists = prev.some((d) => d.id === stamped.id);
        const next = exists
          ? prev.map((d) => (d.id === stamped.id ? stamped : d))
          : [...prev, stamped];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      pushToast('success', `Saved defense "${stamped.name}"`);
    },
    [adapter, pushToast],
  );

  const deleteDefense = useCallback(
    async (defenseId: string) => {
      if (!adapter) return;
      await adapter.deleteDefense(defenseId);
      setDefenses((prev) => prev.filter((d) => d.id !== defenseId));
      pushToast('info', 'Removed saved defense');
    },
    [adapter, pushToast],
  );

  const saveTemplate = useCallback(
    async (template: PlayTemplate) => {
      if (!adapter) return;
      const stamped: PlayTemplate = {
        ...structuredClone(template),
        updatedAt: new Date().toISOString(),
      };
      await adapter.saveTemplate(stamped);
      setTemplates((prev) => {
        const exists = prev.some((t) => t.id === stamped.id);
        const next = exists
          ? prev.map((t) => (t.id === stamped.id ? stamped : t))
          : [...prev, stamped];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      pushToast(
        'success',
        stamped.kind === 'blocking'
          ? `Saved blocking scheme "${stamped.name}"`
          : `Saved route template "${stamped.name}"`,
      );
    },
    [adapter, pushToast],
  );

  const deleteTemplate = useCallback(
    async (templateId: string) => {
      if (!adapter) return;
      await adapter.deleteTemplate(templateId);
      setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      pushToast('info', 'Removed template');
    },
    [adapter, pushToast],
  );

  const persistConfig = useCallback(
    async (nextConfig: PlaybookConfig) => {
      if (!adapter) {
        throw new Error('No workspace connected.');
      }
      const updated: PlaybookConfig = {
        ...structuredClone(nextConfig),
        updatedAt: new Date().toISOString(),
      };
      await adapter.saveConfig(updated);
      configRef.current = updated;
      setConfig(updated);
      return updated;
    },
    [adapter],
  );

  const favoritePlayIds = useMemo(
    () => new Set(config?.favoritePlayIds ?? []),
    [config?.favoritePlayIds],
  );

  const toggleFavoritePlay = useCallback(
    async (playId: string) => {
      const currentConfig = configRef.current;
      if (!currentConfig) return;
      const existing = currentConfig.favoritePlayIds ?? [];
      const nextFavoriteIds = existing.includes(playId)
        ? existing.filter((id) => id !== playId)
        : [...existing, playId];
      await persistConfig({
        ...currentConfig,
        favoritePlayIds: nextFavoriteIds,
      });
    },
    [persistConfig],
  );

  const saveBrandProfile = useCallback(
    async (
      profile: BrandProfile,
      options?: {
        logoFile?: Blob;
        logoFileName?: string;
        removeLogo?: boolean;
        setAsActive?: boolean;
      },
    ): Promise<BrandProfile> => {
      const currentConfig = configRef.current;
      if (!adapter || !currentConfig) {
        throw new Error('No workspace connected.');
      }

      const existing = currentConfig.brands.find((b) => b.id === profile.id);
      let nextLogoFileName = profile.logoFileName;

      if (options?.removeLogo) {
        if (existing?.logoFileName) {
          await adapter.deleteBrandLogo(existing.logoFileName);
        }
        nextLogoFileName = undefined;
        setBrandLogos((prev) => {
          if (prev[profile.id]) {
            URL.revokeObjectURL(prev[profile.id]);
          }
          const next = { ...prev };
          delete next[profile.id];
          return next;
        });
      } else if (options?.logoFile) {
        const nextFileName = sanitizeBrandLogoFileName(
          profile.id,
          options.logoFileName ?? 'logo.png',
        );
        if (existing?.logoFileName && existing.logoFileName !== nextFileName) {
          await adapter.deleteBrandLogo(existing.logoFileName);
        }
        await adapter.saveBrandLogo(nextFileName, options.logoFile);
        nextLogoFileName = nextFileName;
        const nextLogoUrl = URL.createObjectURL(options.logoFile);
        setBrandLogos((prev) => {
          if (prev[profile.id]) {
            URL.revokeObjectURL(prev[profile.id]);
          }
          return { ...prev, [profile.id]: nextLogoUrl };
        });
      }

      const savedProfile: BrandProfile = {
        ...profile,
        name: profile.name.trim() || 'Team Profile',
        logoFileName: nextLogoFileName,
      };

      const nextBrands = existing
        ? currentConfig.brands.map((b) => (b.id === savedProfile.id ? savedProfile : b))
        : [...currentConfig.brands, savedProfile];

      await persistConfig({
        ...currentConfig,
        activeBrandId: options?.setAsActive
          ? savedProfile.id
          : currentConfig.activeBrandId,
        brands: nextBrands,
      });

      pushToast(
        'success',
        options?.setAsActive
          ? `Saved & activated "${savedProfile.name}"`
          : `Saved brand profile "${savedProfile.name}"`,
      );
      return savedProfile;
    },
    [adapter, persistConfig, pushToast],
  );

  const deleteBrandProfile = useCallback(
    async (brandId: string) => {
      const currentConfig = configRef.current;
      if (!adapter || !currentConfig) return;
      if (currentConfig.brands.length <= 1) {
        pushToast('error', 'At least one team brand profile must remain.');
        return;
      }
      const target = currentConfig.brands.find((b) => b.id === brandId);
      if (!target) return;

      if (target.logoFileName) {
        await adapter.deleteBrandLogo(target.logoFileName);
      }

      setBrandLogos((prev) => {
        if (prev[brandId]) {
          URL.revokeObjectURL(prev[brandId]);
        }
        const next = { ...prev };
        delete next[brandId];
        return next;
      });

      const remaining = currentConfig.brands.filter((b) => b.id !== brandId);
      const nextActiveBrandId =
        currentConfig.activeBrandId === brandId
          ? remaining[0].id
          : currentConfig.activeBrandId;

      await persistConfig({
        ...currentConfig,
        activeBrandId: nextActiveBrandId,
        brands: remaining,
      });
      pushToast('info', `Deleted brand profile "${target.name}"`);
    },
    [adapter, persistConfig, pushToast],
  );

  const setActiveBrand = useCallback(
    async (brandId: string) => {
      const currentConfig = configRef.current;
      if (!currentConfig) return;
      const target = currentConfig.brands.find((b) => b.id === brandId);
      if (!target) return;
      if (currentConfig.activeBrandId === brandId) return;
      await persistConfig({
        ...currentConfig,
        activeBrandId: brandId,
      });
      pushToast('success', `Active brand set to "${target.name}"`);
    },
    [persistConfig, pushToast],
  );

  const saveGoogleOAuthClientId = useCallback(
    async (clientId: string) => {
      const currentConfig = configRef.current;
      if (!currentConfig) {
        throw new Error('No workspace connected.');
      }
      const trimmed = clientId.trim();
      await persistConfig({
        ...currentConfig,
        googleOAuthClientId: trimmed || undefined,
      });
      pushToast(
        trimmed ? 'success' : 'info',
        trimmed
          ? 'Saved Google OAuth Client ID to config.json'
          : 'Cleared Google OAuth Client ID',
      );
    },
    [persistConfig, pushToast],
  );

  const saveFilterOptions = useCallback(
    async (nextOptions: FilterOptionsConfig) => {
      const currentConfig = configRef.current;
      if (!currentConfig) {
        throw new Error('No workspace connected.');
      }
      await persistConfig({
        ...currentConfig,
        filterOptions: nextOptions,
      });
    },
    [persistConfig],
  );

  const saveInstall = useCallback(
    async (
      manifest: InstallManifest,
      options?: { silent?: boolean },
    ): Promise<InstallManifest> => {
      if (!adapter) {
        throw new Error('No workspace connected.');
      }
      const nextManifest: InstallManifest = {
        ...structuredClone(manifest),
        updatedAt: new Date().toISOString(),
      };
      await adapter.saveInstall(nextManifest);
      setInstalls((prev) => {
        const exists = prev.some((i) => i.id === nextManifest.id);
        const next = exists
          ? prev.map((i) => (i.id === nextManifest.id ? nextManifest : i))
          : [nextManifest, ...prev];
        return next.sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });
      if (!options?.silent) {
        pushToast('success', `Saved install "${nextManifest.title}"`);
      }
      return nextManifest;
    },
    [adapter, pushToast],
  );

  const createInstall = useCallback(
    async (opts: {
      title: string;
      teamLevel: string;
      brandId?: string;
      teamLabels?: string[];
      topics?: string[];
    }): Promise<InstallManifest> => {
      const manifest = createNewInstallManifest({
        title: opts.title,
        teamLevel: opts.teamLevel,
        brandId: opts.brandId ?? config?.activeBrandId ?? 'default-studio',
        teamLabels: opts.teamLabels,
        topics: opts.topics,
        includeCover: true,
      });
      return saveInstall(manifest);
    },
    [config?.activeBrandId, saveInstall],
  );

  const duplicateInstall = useCallback(
    async (installId: string): Promise<InstallManifest | null> => {
      const source = installs.find((i) => i.id === installId);
      if (!source || !adapter) return null;
      const isMasterCopy =
        adapter instanceof CoachCompositeStorageAdapter &&
        adapter.masterInstallIds.has(installId);
      const localBrands = configRef.current?.brands ?? [];
      const resolvedBrandId = localBrands.some((b) => b.id === source.brandId)
        ? source.brandId
        : (configRef.current?.activeBrandId ?? localBrands[0]?.id ?? 'default-studio');
      const now = new Date().toISOString();
      const cloned: InstallManifest = {
        ...structuredClone(source),
        id: crypto.randomUUID(),
        title: isMasterCopy ? `${source.title} (Local Copy)` : `${source.title} (Copy)`,
        brandId: resolvedBrandId,
        presentationId: undefined,
        slides: source.slides.map((slide) => ({
          ...structuredClone(slide),
          id: crypto.randomUUID(),
        })),
        createdAt: now,
        updatedAt: now,
      };
      return saveInstall(cloned);
    },
    [adapter, installs, saveInstall],
  );

  const deleteInstall = useCallback(
    async (installId: string) => {
      if (!adapter) return;
      const target = installs.find((i) => i.id === installId);
      await adapter.deleteInstall(installId);
      setInstalls((prev) => prev.filter((i) => i.id !== installId));
      pushToast('info', `Deleted install "${target?.title ?? 'deck'}"`);
    },
    [adapter, installs, pushToast],
  );

  const savePlaybook = useCallback(
    async (
      playbook: PlaybookPlan,
      options?: { silent?: boolean },
    ): Promise<PlaybookPlan> => {
      if (!adapter) {
        throw new Error('No workspace connected.');
      }
      const nextPlan: PlaybookPlan = {
        ...structuredClone(playbook),
        updatedAt: new Date().toISOString(),
      };
      await adapter.savePlaybook(nextPlan);
      setPlaybooks((prev) => {
        const exists = prev.some((p) => p.id === nextPlan.id);
        const next = exists
          ? prev.map((p) => (p.id === nextPlan.id ? nextPlan : p))
          : [nextPlan, ...prev];
        return next.sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });
      if (!options?.silent) {
        pushToast('success', `Saved playbook "${nextPlan.title}"`);
      }
      return nextPlan;
    },
    [adapter, pushToast],
  );

  const createPlaybook = useCallback(
    async (opts: {
      title: string;
      season: string;
      teamLevel: string;
      brandId?: string;
      selectedFormations?: string[];
      starterPreset?: PlaybookStarterPreset;
      phaseCount?: number;
    }): Promise<PlaybookPlan> => {
      const plan = createNewPlaybookPlan({
        title: opts.title,
        season: opts.season,
        teamLevel: opts.teamLevel,
        brandId: opts.brandId ?? config?.activeBrandId ?? 'default-studio',
        selectedFormations: opts.selectedFormations,
        starterPreset: opts.starterPreset,
        phaseCount: opts.phaseCount,
      });
      return savePlaybook(plan);
    },
    [config?.activeBrandId, savePlaybook],
  );

  const duplicatePlaybook = useCallback(
    async (playbookId: string): Promise<PlaybookPlan | null> => {
      const source = playbooks.find((p) => p.id === playbookId);
      if (!source || !adapter) return null;
      const isMasterCopy =
        adapter instanceof CoachCompositeStorageAdapter &&
        adapter.masterPlaybookIds.has(playbookId);
      const localBrands = configRef.current?.brands ?? [];
      const resolvedBrandId = localBrands.some((b) => b.id === source.brandId)
        ? source.brandId
        : (configRef.current?.activeBrandId ?? localBrands[0]?.id ?? 'default-studio');
      const now = new Date().toISOString();
      const cloned: PlaybookPlan = {
        ...structuredClone(source),
        id: crypto.randomUUID(),
        title: isMasterCopy ? `${source.title} (Local Copy)` : `${source.title} (Copy)`,
        brandId: resolvedBrandId,
        fullPlaybookInstallId: undefined,
        phases: source.phases.map((phase) => ({
          ...structuredClone(phase),
          id: crypto.randomUUID(),
          linkedInstallId: undefined,
          sections: phase.sections.map((section) => ({
            ...structuredClone(section),
            id: crypto.randomUUID(),
          })),
        })),
        createdAt: now,
        updatedAt: now,
      };
      return savePlaybook(cloned);
    },
    [adapter, playbooks, savePlaybook],
  );

  const deletePlaybook = useCallback(
    async (playbookId: string) => {
      if (!adapter) return;
      const target = playbooks.find((p) => p.id === playbookId);
      await adapter.deletePlaybook(playbookId);
      setPlaybooks((prev) => prev.filter((p) => p.id !== playbookId));
      pushToast('info', `Deleted playbook "${target?.title ?? 'plan'}"`);
    },
    [adapter, playbooks, pushToast],
  );

  const addPlaysToInstall = useCallback(
    async (playIds: string[], target: AddToInstallTarget): Promise<InstallManifest | null> => {
      if (!adapter || playIds.length === 0) return null;
      const now = new Date().toISOString();

      let manifest: InstallManifest;
      if (target.mode === 'existing') {
        if (
          adapter instanceof CoachCompositeStorageAdapter &&
          adapter.masterInstallIds.has(target.installId)
        ) {
          throw new Error(
            'Master installs are read-only in Coach View. Duplicate the install first or create a new local install.',
          );
        }
        const existing = installs.find((i) => i.id === target.installId);
        if (!existing) {
          throw new Error('Selected install manifest was not found.');
        }
        const existingPlayIds = new Set(
          existing.slides
            .filter((s): s is InstallSlidePlayCard => s.type === 'play-card')
            .map((s) => s.playId),
        );
        const newSlides = playIds
          .filter((id) => !existingPlayIds.has(id))
          .map((playId) => createPlayCardSlide(playId));
        manifest = {
          ...existing,
          updatedAt: now,
          slides: [...existing.slides, ...newSlides],
        };
      } else {
        manifest = createNewInstallManifest({
          title: target.title.trim() || 'Untitled Install',
          teamLevel: target.teamLevel.trim() || 'Varsity',
          brandId: target.brandId ?? config?.activeBrandId ?? 'default-studio',
          teamLabels: target.teamLabels,
          topics: target.topics,
          playIds,
          includeCover: true,
        });
      }

      const saved = await saveInstall(manifest, { silent: true });

      pushToast(
        'success',
        `Added ${playIds.length} play${playIds.length === 1 ? '' : 's'} to "${saved.title}"`,
      );
      return saved;
    },
    [adapter, config?.activeBrandId, installs, pushToast, saveInstall],
  );

  const activeBrand = resolveBrandForInstall(config);
  const googleSettings = useMemo(
    () =>
      resolveGoogleRuntimeConfig({
        configClientId: config?.googleOAuthClientId,
        storedOverride: storedGoogleSettings,
      }),
    [config?.googleOAuthClientId, storedGoogleSettings],
  );
  const isCoachView = accessMode === 'coach';
  const isOwnerMode = accessMode === 'owner';
  const hasLocalWorkspaceFolder =
    accessMode === 'local' ||
    (adapter instanceof CoachCompositeStorageAdapter && adapter.hasLocalFolder());
  const effectiveOwnerToken =
    ownerAccessToken ?? getCachedOwnerAccessToken(googleSettings.clientId);

  return {
    connectionStatus,
    accessMode,
    isCoachView,
    isOwnerMode,
    hasLocalWorkspaceFolder,
    localFolderName,
    masterFolderName,
    masterPlayIds,
    masterFormationIds,
    masterDefenseIds,
    masterTemplateIds,
    masterInstallIds,
    masterPlaybookIds,
    masterBrands,
    isRefreshingMaster,
    googleSettings,
    storedGoogleSettings,
    ownerAccessToken: effectiveOwnerToken,
    savedHandleName,
    fsSupported,
    adapter,
    config,
    activeBrand,
    plays,
    favoritePlayIds,
    thumbnails,
    brandLogos,
    formations,
    defenses,
    templates,
    installs,
    playbooks,
    isLoadingWorkspace,
    connectionError,
    toasts,
    dismissToast,
    pushToast,
    connectNewFolder,
    reconnectSavedFolder,
    connectMemorySession,
    enterCoachView,
    attachCoachLocalFolder,
    signInOwnerMode,
    refreshMasterLibrary,
    disconnectFolder,
    savePlayWithPng,
    savePlayAsLocalCopy,
    duplicatePlay,
    flipCopyPlay,
    deletePlay,
    toggleFavoritePlay,
    saveFormation,
    duplicateFormation,
    deleteFormation,
    saveDefense,
    deleteDefense,
    saveTemplate,
    deleteTemplate,
    saveBrandProfile,
    deleteBrandProfile,
    setActiveBrand,
    saveGoogleOAuthClientId,
    saveGoogleSettings,
    saveFilterOptions,
    saveInstall,
    createInstall,
    duplicateInstall,
    deleteInstall,
    savePlaybook,
    createPlaybook,
    duplicatePlaybook,
    deletePlaybook,
    addPlaysToInstall,
    exportInstallPngs,
  };
}
