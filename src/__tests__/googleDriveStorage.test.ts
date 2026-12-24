import { describe, expect, it, vi } from 'vitest';
import { CoachCompositeStorageAdapter } from '../storage/coachCompositeAdapter';
import { DriveFileCache, MemoryDriveCacheStore } from '../storage/driveCache';
import { GoogleDriveMasterReader } from '../storage/googleDriveAdapter';
import { DRIVE_FOLDER_MIME, verifyDriveFolderAccess } from '../storage/googleDriveClient';
import { MemoryStorageAdapter } from '../storage/memoryAdapter';
import { createDefaultConfig, createNewPlay } from '../utils/defaults';
import {
  extractDriveFolderId,
  resolveGoogleRuntimeConfig,
} from '../utils/googleConfig';
import { createNewInstallManifest } from '../utils/installDeck';
import { createNewPlaybookPlan } from '../utils/playbookBuilder';

describe('Google Drive Coach View & Owner Mode', () => {
  it('extracts folder IDs from raw IDs and Drive share URLs', () => {
    expect(extractDriveFolderId('1AbC_dEf-123')).toBe('1AbC_dEf-123');
    expect(
      extractDriveFolderId(
        'https://drive.google.com/drive/folders/1XyZ987_abcDEF?usp=sharing',
      ),
    ).toBe('1XyZ987_abcDEF');
    expect(
      extractDriveFolderId('https://drive.google.com/open?id=1OpenId_99'),
    ).toBe('1OpenId_99');
  });

  it('resolves runtime config with URL > settings > env priority', () => {
    const resolved = resolveGoogleRuntimeConfig({
      search: '?master=https://drive.google.com/drive/folders/urlFolder123',
      configClientId: 'config-client',
      storedOverride: {
        apiKey: 'stored-key',
        masterFolderId: 'storedFolder',
      },
      envOverride: {
        VITE_GOOGLE_API_KEY: 'env-key',
        VITE_GOOGLE_CLIENT_ID: 'env-client',
        VITE_MASTER_FOLDER_ID: 'envFolder',
      },
    });

    expect(resolved.masterFolderId).toBe('urlFolder123');
    expect(resolved.sources.masterFolderId).toBe('url');
    expect(resolved.apiKey).toBe('stored-key');
    expect(resolved.sources.apiKey).toBe('settings');
    expect(resolved.clientId).toBe('config-client');
    expect(resolved.sources.clientId).toBe('config');
  });

  it('verifies folder canEdit capability accurately', async () => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('owner-folder')) {
        return new Response(
          JSON.stringify({
            id: 'owner-folder',
            name: 'Master Playbook',
            mimeType: DRIVE_FOLDER_MIME,
            capabilities: { canEdit: true },
          }),
          { status: 200 },
        );
      }
      return new Response(
        JSON.stringify({
          id: 'viewer-folder',
          name: 'Master Playbook',
          mimeType: DRIVE_FOLDER_MIME,
          capabilities: { canEdit: false },
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;

    const ownerInfo = await verifyDriveFolderAccess(
      'owner-folder',
      { kind: 'oauth', accessToken: 'tok' },
      mockFetch,
    );
    expect(ownerInfo.canEdit).toBe(true);

    const coachInfo = await verifyDriveFolderAccess(
      'viewer-folder',
      { kind: 'api-key', apiKey: 'key' },
      mockFetch,
    );
    expect(coachInfo.canEdit).toBe(false);
  });

  it('caches Master JSON & PNG in DriveFileCache keyed by modifiedTime', async () => {
    const masterPlay = createNewPlay();
    masterPlay.id = 'master-p1';
    masterPlay.metadata.name = '64 Stick';
    const masterConfig = createDefaultConfig();
    masterConfig.filterOptions!.formationTags = ['Bunch'];
    const masterInstall = createNewInstallManifest({
      title: 'Master Week 1 Install',
      teamLevel: 'Varsity',
      brandId: masterConfig.brands[0].id,
      includeCover: true,
    });
    masterInstall.id = 'master-inst-1';
    const masterPlaybook = createNewPlaybookPlan({
      title: '2026 Master Offensive Plan',
      season: '2026 Fall',
      teamLevel: 'Varsity',
      brandId: masterConfig.brands[0].id,
      phaseCount: 2,
    });
    masterPlaybook.id = 'master-pb-1';

    let playModified = '2026-12-01T10:00:00.000Z';
    let installModified = '2026-12-01T10:00:00.000Z';
    let playbookModified = '2026-12-01T10:00:00.000Z';
    let jsonDownloads = 0;
    let pngDownloads = 0;
    let installDownloads = 0;
    let playbookDownloads = 0;

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      expect(url).toContain('key=test-api-key');

      if (url.includes("'root-id'%20in%20parents")) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'plays-dir',
                name: 'plays',
                mimeType: DRIVE_FOLDER_MIME,
                modifiedTime: '2026-12-01T00:00:00.000Z',
              },
              {
                id: 'installs-dir',
                name: 'installs',
                mimeType: DRIVE_FOLDER_MIME,
                modifiedTime: '2026-12-01T00:00:00.000Z',
              },
              {
                id: 'playbooks-dir',
                name: 'playbooks',
                mimeType: DRIVE_FOLDER_MIME,
                modifiedTime: '2026-12-01T00:00:00.000Z',
              },
              {
                id: 'cfg-file',
                name: 'config.json',
                mimeType: 'application/json',
                modifiedTime: '2026-12-01T00:00:00.000Z',
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("'plays-dir'%20in%20parents")) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'p1-json',
                name: 'master-p1.json',
                mimeType: 'application/json',
                modifiedTime: playModified,
              },
              {
                id: 'p1-png',
                name: 'master-p1.png',
                mimeType: 'image/png',
                modifiedTime: playModified,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("'installs-dir'%20in%20parents")) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'inst1-json',
                name: 'master-inst-1.json',
                mimeType: 'application/json',
                modifiedTime: installModified,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes("'playbooks-dir'%20in%20parents")) {
        return new Response(
          JSON.stringify({
            files: [
              {
                id: 'pb1-json',
                name: 'master-pb-1.json',
                mimeType: 'application/json',
                modifiedTime: playbookModified,
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('/files/cfg-file?alt=media')) {
        return new Response(JSON.stringify(masterConfig), { status: 200 });
      }
      if (url.includes('/files/p1-json?alt=media')) {
        jsonDownloads += 1;
        return new Response(JSON.stringify(masterPlay), { status: 200 });
      }
      if (url.includes('/files/p1-png?alt=media')) {
        pngDownloads += 1;
        return new Response(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { 'Content-Type': 'image/png' },
        });
      }
      if (url.includes('/files/inst1-json?alt=media')) {
        installDownloads += 1;
        return new Response(JSON.stringify(masterInstall), { status: 200 });
      }
      if (url.includes('/files/pb1-json?alt=media')) {
        playbookDownloads += 1;
        return new Response(JSON.stringify(masterPlaybook), { status: 200 });
      }
      throw new Error(`Unexpected Drive fetch: ${url}`);
    }) as unknown as typeof fetch;

    const cache = new DriveFileCache(new MemoryDriveCacheStore());
    const reader = new GoogleDriveMasterReader({
      folderId: 'root-id',
      folderName: 'Master Playbook',
      auth: { kind: 'api-key', apiKey: 'test-api-key' },
      cache,
      fetchFn: mockFetch,
    });

    // First load downloads JSON, PNG, and install manifest
    const snap1 = await reader.loadMasterSnapshot();
    expect(snap1.plays).toHaveLength(1);
    expect(snap1.plays[0].metadata.name).toBe('64 Stick');
    expect(snap1.playPngBlobs['master-p1']).toBeInstanceOf(Blob);
    expect(snap1.installs).toHaveLength(1);
    expect(snap1.installs[0].id).toBe('master-inst-1');
    expect(snap1.playbooks).toHaveLength(1);
    expect(snap1.playbooks[0].id).toBe('master-pb-1');
    expect(jsonDownloads).toBe(1);
    expect(pngDownloads).toBe(1);
    expect(installDownloads).toBe(1);
    expect(playbookDownloads).toBe(1);

    // Second load with unchanged modifiedTime hits IndexedDB cache (0 extra downloads)
    const snap2 = await reader.loadMasterSnapshot();
    expect(snap2.plays).toHaveLength(1);
    expect(snap2.installs).toHaveLength(1);
    expect(snap2.playbooks).toHaveLength(1);
    expect(jsonDownloads).toBe(1);
    expect(pngDownloads).toBe(1);
    expect(installDownloads).toBe(1);
    expect(playbookDownloads).toBe(1);

    // Updating modifiedTime triggers refetch
    playModified = '2026-12-02T10:00:00.000Z';
    masterPlay.metadata.name = '64 Stick Updated';
    installModified = '2026-12-02T11:00:00.000Z';
    masterInstall.title = 'Master Week 1 Install Updated';
    playbookModified = '2026-12-02T12:00:00.000Z';
    masterPlaybook.title = '2026 Master Offensive Plan Updated';
    const snap3 = await reader.loadMasterSnapshot();
    expect(snap3.plays[0].metadata.name).toBe('64 Stick Updated');
    expect(snap3.installs[0].title).toBe('Master Week 1 Install Updated');
    expect(snap3.playbooks[0].title).toBe('2026 Master Offensive Plan Updated');
    expect(jsonDownloads).toBe(2);
    expect(pngDownloads).toBe(2);
    expect(installDownloads).toBe(2);
    expect(playbookDownloads).toBe(2);

    // Composite adapter guards Master plays, installs & playbooks from overwrite/delete while saving local copies
    const local = new MemoryStorageAdapter();
    const composite = new CoachCompositeStorageAdapter(reader, local);
    const mergedCfg = await composite.initStructure();
    expect(mergedCfg.filterOptions?.formationTags).toContain('Bunch');
    expect(composite.masterInstallIds.has('master-inst-1')).toBe(true);
    expect(composite.masterPlaybookIds.has('master-pb-1')).toBe(true);

    await expect(
      composite.savePlay(masterPlay, new Blob(['x'], { type: 'image/png' })),
    ).rejects.toThrow(/read-only/i);
    await expect(composite.deletePlay('master-p1')).rejects.toThrow(/read-only/i);

    await expect(composite.saveInstall(masterInstall)).rejects.toThrow(/read-only/i);
    await expect(composite.deleteInstall('master-inst-1')).rejects.toThrow(/read-only/i);

    await expect(composite.savePlaybook(masterPlaybook)).rejects.toThrow(/read-only/i);
    await expect(composite.deletePlaybook('master-pb-1')).rejects.toThrow(/read-only/i);

    const localCopy = createNewPlay();
    localCopy.id = 'local-copy-1';
    localCopy.metadata.name = '64 Stick (Local Copy)';
    await composite.savePlay(localCopy, new Blob(['copy'], { type: 'image/png' }));
    expect((await composite.listPlays()).map((p) => p.id).sort()).toEqual([
      'local-copy-1',
      'master-p1',
    ]);

    const install = createNewInstallManifest({
      title: 'My Local Install',
      teamLevel: 'Varsity',
      brandId: 'default-studio',
    });
    await composite.saveInstall(install);
    expect((await composite.listInstalls()).map((i) => i.id).sort()).toEqual(
      [install.id, 'master-inst-1'].sort(),
    );

    // Local copy can be updated and deleted without affecting Master install
    await composite.saveInstall({ ...install, title: 'My Local Install (Edited)' });
    await composite.deleteInstall(install.id);
    expect((await composite.listInstalls()).map((i) => i.id)).toEqual(['master-inst-1']);

    const localPlaybook = createNewPlaybookPlan({
      title: 'My Local Playbook',
      season: '2026 Fall',
      teamLevel: 'Varsity',
      brandId: 'default-studio',
      phaseCount: 1,
    });
    await composite.savePlaybook(localPlaybook);
    expect((await composite.listPlaybooks()).map((p) => p.id).sort()).toEqual(
      [localPlaybook.id, 'master-pb-1'].sort(),
    );

    // Local playbook copy can be updated and deleted without affecting Master playbook
    await composite.savePlaybook({ ...localPlaybook, title: 'My Local Playbook (Edited)' });
    await composite.deletePlaybook(localPlaybook.id);
    expect((await composite.listPlaybooks()).map((p) => p.id)).toEqual(['master-pb-1']);
  });
});
