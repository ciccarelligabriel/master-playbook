import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlaybookStorageAdapter } from '../storage/adapter';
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
  FormationTemplate,
  InstallManifest,
  PlayDocument,
  PlaybookConfig,
} from '../types/playbook';
import { renderPlayToPngBlob } from '../utils/exportCanvasPng';
import { mirrorPlayDocument } from '../utils/fieldGeometry';

export type ConnectionStatus =
  | 'checking'
  | 'needs-folder'
  | 'needs-reconnect'
  | 'connected';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type AddToInstallTarget =
  | { mode: 'existing'; installId: string }
  | { mode: 'new'; title: string; teamLevel: string };

export function usePlaybookStore() {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('checking');
  const [savedHandleName, setSavedHandleName] = useState<string | null>(null);
  const [savedHandle, setSavedHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [adapter, setAdapter] = useState<PlaybookStorageAdapter | null>(null);
  const [fsSupported] = useState<boolean>(() => isFileSystemAccessSupported());

  const [config, setConfig] = useState<PlaybookConfig | null>(null);
  const [plays, setPlays] = useState<PlayDocument[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [formations, setFormations] = useState<FormationTemplate[]>([]);
  const [installs, setInstalls] = useState<InstallManifest[]>([]);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const thumbnailsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    thumbnailsRef.current = thumbnails;
  }, [thumbnails]);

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

  useEffect(() => {
    return () => {
      Object.values(thumbnailsRef.current).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const hydrateFromAdapter = useCallback(
    async (nextAdapter: PlaybookStorageAdapter) => {
      setIsLoadingWorkspace(true);
      setConnectionError(null);
      try {
        const loadedConfig = await nextAdapter.initStructure();
        const [loadedPlays, loadedFormations, loadedInstalls] = await Promise.all([
          nextAdapter.listPlays(),
          nextAdapter.listFormations(),
          nextAdapter.listInstalls(),
        ]);

        const nextThumbs: Record<string, string> = {};
        await Promise.all(
          loadedPlays.map(async (play) => {
            try {
              const blob = await nextAdapter.getPlayPngBlob(play.id);
              if (blob) {
                nextThumbs[play.id] = URL.createObjectURL(blob);
              }
            } catch {
              // Ignore missing thumbnail so card displays fallback cleanly
            }
          }),
        );

        revokeAllThumbnails();
        setAdapter(nextAdapter);
        setConfig(loadedConfig);
        setPlays(loadedPlays);
        setThumbnails(nextThumbs);
        setFormations(loadedFormations);
        setInstalls(loadedInstalls);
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
    [pushToast, revokeAllThumbnails],
  );

  // Check IndexedDB on mount for a persisted directory handle
  useEffect(() => {
    let active = true;
    async function checkSaved() {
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

      try {
        const perm = await checkHandlePermission(handle);
        if (!active) return;
        if (perm === 'granted') {
          await hydrateFromAdapter(new LocalFolderStorageAdapter(handle));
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

  const disconnectFolder = useCallback(async () => {
    revokeAllThumbnails();
    setAdapter(null);
    setPlays([]);
    setFormations([]);
    setInstalls([]);
    setConfig(null);
    await clearSavedDirectoryHandle().catch(() => undefined);
    setSavedHandle(null);
    setSavedHandleName(null);
    setConnectionStatus('needs-folder');
  }, [revokeAllThumbnails]);

  const savePlayWithPng = useCallback(
    async (play: PlayDocument): Promise<PlayDocument> => {
      if (!adapter) {
        throw new Error('No workspace connected.');
      }
      const nextPlay: PlayDocument = {
        ...structuredClone(play),
        updatedAt: new Date().toISOString(),
      };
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
      pushToast('info', `Deleted "${target?.metadata.name ?? 'play'}"`);
    },
    [adapter, plays, pushToast],
  );

  const saveFormation = useCallback(
    async (formation: FormationTemplate) => {
      if (!adapter) return;
      await adapter.saveFormation(formation);
      setFormations((prev) => {
        const exists = prev.some((f) => f.id === formation.id);
        const next = exists
          ? prev.map((f) => (f.id === formation.id ? formation : f))
          : [...prev, formation];
        return next.sort((a, b) => a.name.localeCompare(b.name));
      });
      pushToast('success', `Saved formation "${formation.name}"`);
    },
    [adapter, pushToast],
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

  const addPlaysToInstall = useCallback(
    async (playIds: string[], target: AddToInstallTarget) => {
      if (!adapter || playIds.length === 0) return;
      const now = new Date().toISOString();

      let manifest: InstallManifest;
      if (target.mode === 'existing') {
        const existing = installs.find((i) => i.id === target.installId);
        if (!existing) {
          throw new Error('Selected install manifest was not found.');
        }
        const existingPlayIds = new Set(existing.slides.map((s) => s.playId));
        const newSlides = playIds
          .filter((id) => !existingPlayIds.has(id))
          .map((playId) => ({
            id: crypto.randomUUID(),
            type: 'play-card' as const,
            playId,
          }));
        manifest = {
          ...existing,
          updatedAt: now,
          slides: [...existing.slides, ...newSlides],
        };
      } else {
        manifest = {
          schemaVersion: 1,
          id: crypto.randomUUID(),
          title: target.title.trim() || 'Untitled Install',
          teamLevel: target.teamLevel.trim() || 'Varsity',
          brandId: config?.activeBrandId ?? 'default-studio',
          seasonDate: now.slice(0, 10),
          slides: playIds.map((playId) => ({
            id: crypto.randomUUID(),
            type: 'play-card' as const,
            playId,
          })),
          createdAt: now,
          updatedAt: now,
        };
      }

      await adapter.saveInstall(manifest);
      setInstalls((prev) => {
        const exists = prev.some((i) => i.id === manifest.id);
        const next = exists
          ? prev.map((i) => (i.id === manifest.id ? manifest : i))
          : [manifest, ...prev];
        return next.sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });

      pushToast(
        'success',
        `Added ${playIds.length} play${playIds.length === 1 ? '' : 's'} to "${manifest.title}"`,
      );
    },
    [adapter, config?.activeBrandId, installs, pushToast],
  );

  return {
    connectionStatus,
    savedHandleName,
    fsSupported,
    adapter,
    config,
    plays,
    thumbnails,
    formations,
    installs,
    isLoadingWorkspace,
    connectionError,
    toasts,
    dismissToast,
    pushToast,
    connectNewFolder,
    reconnectSavedFolder,
    connectMemorySession,
    disconnectFolder,
    savePlayWithPng,
    duplicatePlay,
    flipCopyPlay,
    deletePlay,
    saveFormation,
    deleteFormation,
    addPlaysToInstall,
  };
}
