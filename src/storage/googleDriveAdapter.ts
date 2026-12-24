import type {
  DefenseTemplate,
  FormationTemplate,
  InstallManifest,
  PlayDocument,
  PlayTemplate,
  PlaybookConfig,
  PlaybookPlan,
} from '../types/playbook';
import { createDefaultConfig, resolveFilterOptions } from '../utils/defaults';
import type { PlaybookStorageAdapter } from './adapter';
import { sharedDriveFileCache, type DriveFileCache } from './driveCache';
import {
  DRIVE_FOLDER_MIME,
  deleteDriveFile,
  downloadDriveBlob,
  downloadDriveJson,
  findOrCreateDriveSubfolder,
  listDriveFolderChildren,
  upsertDriveFile,
  type DriveAuth,
  type DriveFileMeta,
} from './googleDriveClient';

const SUBFOLDERS = [
  'brands',
  'formations',
  'defenses',
  'templates',
  'plays',
  'installs',
  'playbooks',
] as const;

type SubfolderName = (typeof SUBFOLDERS)[number];

export interface MasterDriveSnapshot {
  folderName: string;
  config: PlaybookConfig | null;
  plays: PlayDocument[];
  playPngBlobs: Record<string, Blob>;
  formations: FormationTemplate[];
  defenses: DefenseTemplate[];
  templates: PlayTemplate[];
  installs: InstallManifest[];
  playbooks: PlaybookPlan[];
  brandLogos: Record<string, Blob>;
}

/**
 * Read-only reader for a link-shared Google Drive Master Playbook folder (used in Coach View
 * with a Google API Key — zero login required). All JSONs & PNG thumbnails are cached in
 * IndexedDB keyed by Drive `modifiedTime`.
 */
export class GoogleDriveMasterReader {
  readonly folderId: string;
  readonly folderName: string;
  private readonly auth: DriveAuth;
  private readonly cache: DriveFileCache;
  private readonly fetchFn: typeof fetch;

  constructor(opts: {
    folderId: string;
    folderName: string;
    auth: DriveAuth;
    cache?: DriveFileCache;
    fetchFn?: typeof fetch;
  }) {
    this.folderId = opts.folderId;
    this.folderName = opts.folderName;
    this.auth = opts.auth;
    this.cache = opts.cache ?? sharedDriveFileCache;
    this.fetchFn = opts.fetchFn ?? fetch;
  }

  async loadMasterSnapshot(): Promise<MasterDriveSnapshot> {
    const rootChildren = await listDriveFolderChildren(
      this.folderId,
      this.auth,
      this.fetchFn,
    );

    const foldersByName = new Map<string, DriveFileMeta>();
    let configMeta: DriveFileMeta | undefined;
    for (const child of rootChildren) {
      if (child.mimeType === DRIVE_FOLDER_MIME) {
        foldersByName.set(child.name, child);
      } else if (child.name === 'config.json') {
        configMeta = child;
      }
    }

    let config: PlaybookConfig | null = null;
    if (configMeta) {
      try {
        const parsed = await downloadDriveJson<PlaybookConfig>(
          configMeta,
          this.auth,
          this.cache,
          this.fetchFn,
        );
        if (parsed && Array.isArray(parsed.brands) && parsed.brands.length > 0) {
          config = {
            ...parsed,
            filterOptions: resolveFilterOptions(parsed),
          };
        }
      } catch (err) {
        console.warn('Could not read Master config.json; continuing with defaults:', err);
      }
    }

    const loadJsonSubfolder = async <T>(name: string): Promise<T[]> => {
      const folder = foldersByName.get(name);
      if (!folder) return [];
      const files = await listDriveFolderChildren(folder.id, this.auth, this.fetchFn);
      const jsonFiles = files.filter(
        (f) => f.mimeType !== DRIVE_FOLDER_MIME && f.name.endsWith('.json'),
      );
      const out: T[] = [];
      await Promise.all(
        jsonFiles.map(async (f) => {
          try {
            out.push(
              await downloadDriveJson<T>(f, this.auth, this.cache, this.fetchFn),
            );
          } catch (err) {
            console.warn(`Skipping unreadable Master file "${name}/${f.name}":`, err);
          }
        }),
      );
      return out;
    };

    const playsFolder = foldersByName.get('plays');
    const brandsFolder = foldersByName.get('brands');

    const [playsResult, formations, defenses, templates, installs, playbooks, brandLogos] = await Promise.all([
      (async () => {
        if (!playsFolder) {
          return { plays: [] as PlayDocument[], playPngBlobs: {} as Record<string, Blob> };
        }
        const files = await listDriveFolderChildren(
          playsFolder.id,
          this.auth,
          this.fetchFn,
        );
        const jsonFiles = files.filter(
          (f) => f.mimeType !== DRIVE_FOLDER_MIME && f.name.endsWith('.json'),
        );
        const pngById = new Map<string, DriveFileMeta>();
        for (const f of files) {
          if (f.mimeType !== DRIVE_FOLDER_MIME && f.name.endsWith('.png')) {
            pngById.set(f.name.slice(0, -4), f);
          }
        }

        const plays: PlayDocument[] = [];
        const playPngBlobs: Record<string, Blob> = {};

        await Promise.all(
          jsonFiles.map(async (f) => {
            try {
              const doc = await downloadDriveJson<PlayDocument>(
                f,
                this.auth,
                this.cache,
                this.fetchFn,
              );
              plays.push(doc);
              const pngMeta = pngById.get(doc.id) ?? pngById.get(f.name.slice(0, -5));
              if (pngMeta) {
                try {
                  playPngBlobs[doc.id] = await downloadDriveBlob(
                    pngMeta,
                    this.auth,
                    this.cache,
                    this.fetchFn,
                  );
                } catch {
                  // Leave missing thumbnail graceful
                }
              }
            } catch (err) {
              console.warn(`Skipping unreadable Master play "${f.name}":`, err);
            }
          }),
        );

        plays.sort(
          (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
        return { plays, playPngBlobs };
      })(),
      loadJsonSubfolder<FormationTemplate>('formations'),
      loadJsonSubfolder<DefenseTemplate>('defenses'),
      loadJsonSubfolder<PlayTemplate>('templates'),
      loadJsonSubfolder<InstallManifest>('installs'),
      loadJsonSubfolder<PlaybookPlan>('playbooks'),
      (async () => {
        const out: Record<string, Blob> = {};
        if (!brandsFolder || !config) return out;
        const files = await listDriveFolderChildren(
          brandsFolder.id,
          this.auth,
          this.fetchFn,
        );
        const byName = new Map<string, DriveFileMeta>();
        for (const f of files) {
          if (f.mimeType !== DRIVE_FOLDER_MIME) {
            byName.set(f.name, f);
          }
        }
        await Promise.all(
          config.brands.map(async (brand) => {
            if (!brand.logoFileName) return;
            const meta = byName.get(brand.logoFileName);
            if (!meta) return;
            try {
              out[brand.id] = await downloadDriveBlob(
                meta,
                this.auth,
                this.cache,
                this.fetchFn,
              );
            } catch {
              // Ignore missing brand logo
            }
          }),
        );
        return out;
      })(),
    ]);

    return {
      folderName: this.folderName,
      config,
      plays: playsResult.plays,
      playPngBlobs: playsResult.playPngBlobs,
      formations: formations.sort((a, b) => a.name.localeCompare(b.name)),
      defenses: defenses.sort((a, b) => a.name.localeCompare(b.name)),
      templates: templates.sort((a, b) => a.name.localeCompare(b.name)),
      installs: installs.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
      playbooks: playbooks.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      ),
      brandLogos,
    };
  }
}

/**
 * Full read/write/delete Google Drive storage adapter for Owner Mode (requires verified
 * `capabilities.canEdit === true` on the Master folder with OAuth `drive` scope).
 */
export class GoogleDriveStorageAdapter implements PlaybookStorageAdapter {
  readonly mode = 'google-drive-owner' as const;
  readonly workspaceName: string;
  readonly folderId: string;

  private readonly accessToken: string;
  private readonly auth: DriveAuth;
  private readonly cache: DriveFileCache;
  private readonly fetchFn: typeof fetch;

  private rootFiles = new Map<string, DriveFileMeta>();
  private subfolderIds = new Map<SubfolderName, string>();
  private subfolderFiles = new Map<SubfolderName, Map<string, DriveFileMeta>>();

  constructor(opts: {
    folderId: string;
    folderName: string;
    accessToken: string;
    cache?: DriveFileCache;
    fetchFn?: typeof fetch;
  }) {
    this.folderId = opts.folderId;
    this.workspaceName = opts.folderName;
    this.accessToken = opts.accessToken;
    this.auth = { kind: 'oauth', accessToken: opts.accessToken };
    this.cache = opts.cache ?? sharedDriveFileCache;
    this.fetchFn = opts.fetchFn ?? fetch;
  }

  private async indexSubfolder(name: SubfolderName): Promise<string> {
    let subId = this.subfolderIds.get(name);
    if (!subId) {
      subId = await findOrCreateDriveSubfolder(
        this.folderId,
        name,
        this.accessToken,
        this.fetchFn,
      );
      this.subfolderIds.set(name, subId);
    }
    const children = await listDriveFolderChildren(subId, this.auth, this.fetchFn);
    const map = new Map<string, DriveFileMeta>();
    for (const c of children) {
      if (c.mimeType !== DRIVE_FOLDER_MIME) {
        map.set(c.name, c);
      }
    }
    this.subfolderFiles.set(name, map);
    return subId;
  }

  private getFileMap(name: SubfolderName): Map<string, DriveFileMeta> {
    let map = this.subfolderFiles.get(name);
    if (!map) {
      map = new Map<string, DriveFileMeta>();
      this.subfolderFiles.set(name, map);
    }
    return map;
  }

  private async ensureSubfolderId(name: SubfolderName): Promise<string> {
    const existing = this.subfolderIds.get(name);
    if (existing) return existing;
    return this.indexSubfolder(name);
  }

  async initStructure(): Promise<PlaybookConfig> {
    const rootChildren = await listDriveFolderChildren(
      this.folderId,
      this.auth,
      this.fetchFn,
    );
    this.rootFiles.clear();
    this.subfolderIds.clear();

    for (const child of rootChildren) {
      if (child.mimeType === DRIVE_FOLDER_MIME) {
        if ((SUBFOLDERS as readonly string[]).includes(child.name)) {
          this.subfolderIds.set(child.name as SubfolderName, child.id);
        }
      } else {
        this.rootFiles.set(child.name, child);
      }
    }

    await Promise.all(
      SUBFOLDERS.map(async (sub) => {
        if (!this.subfolderIds.has(sub)) {
          const createdId = await findOrCreateDriveSubfolder(
            this.folderId,
            sub,
            this.accessToken,
            this.fetchFn,
          );
          this.subfolderIds.set(sub, createdId);
          this.subfolderFiles.set(sub, new Map());
        }
      }),
    );

    const configMeta = this.rootFiles.get('config.json');
    if (configMeta) {
      try {
        const parsed = await downloadDriveJson<PlaybookConfig>(
          configMeta,
          this.auth,
          this.cache,
          this.fetchFn,
        );
        if (parsed && Array.isArray(parsed.brands) && parsed.brands.length > 0) {
          return {
            ...parsed,
            filterOptions: resolveFilterOptions(parsed),
          };
        }
      } catch (err) {
        console.warn('Malformed Drive config.json; recreating defaults.', err);
      }
    }

    const defaultConfig = createDefaultConfig();
    await this.saveConfig(defaultConfig);
    return defaultConfig;
  }

  async saveConfig(config: PlaybookConfig): Promise<void> {
    const nextConfig: PlaybookConfig = {
      ...config,
      updatedAt: new Date().toISOString(),
    };
    const meta = await upsertDriveFile({
      parentId: this.folderId,
      name: 'config.json',
      existingFileId: this.rootFiles.get('config.json')?.id,
      content: JSON.stringify(nextConfig, null, 2),
      mimeType: 'application/json',
      accessToken: this.accessToken,
      cache: this.cache,
      fetchFn: this.fetchFn,
    });
    this.rootFiles.set('config.json', meta);
  }

  private async listJsonSubfolder<T>(sub: SubfolderName): Promise<T[]> {
    await this.indexSubfolder(sub);
    const map = this.getFileMap(sub);
    const jsonMetas = Array.from(map.values()).filter((m) => m.name.endsWith('.json'));
    const out: T[] = [];
    await Promise.all(
      jsonMetas.map(async (m) => {
        try {
          out.push(
            await downloadDriveJson<T>(m, this.auth, this.cache, this.fetchFn),
          );
        } catch (err) {
          console.warn(`Skipping malformed Drive file "${sub}/${m.name}":`, err);
        }
      }),
    );
    return out;
  }

  private async saveJsonInSubfolder(
    sub: SubfolderName,
    fileName: string,
    payload: unknown,
  ): Promise<void> {
    const parentId = await this.ensureSubfolderId(sub);
    const map = this.getFileMap(sub);
    const meta = await upsertDriveFile({
      parentId,
      name: fileName,
      existingFileId: map.get(fileName)?.id,
      content: JSON.stringify(payload, null, 2),
      mimeType: 'application/json',
      accessToken: this.accessToken,
      cache: this.cache,
      fetchFn: this.fetchFn,
    });
    map.set(fileName, meta);
  }

  private async deleteInSubfolder(sub: SubfolderName, fileName: string): Promise<void> {
    const map = this.getFileMap(sub);
    const existing = map.get(fileName);
    if (!existing) return;
    await deleteDriveFile(existing.id, this.accessToken, this.cache, this.fetchFn);
    map.delete(fileName);
  }

  async listPlays(): Promise<PlayDocument[]> {
    const plays = await this.listJsonSubfolder<PlayDocument>('plays');
    return plays.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async savePlay(play: PlayDocument, pngBlob: Blob): Promise<void> {
    const parentId = await this.ensureSubfolderId('plays');
    const map = this.getFileMap('plays');
    const jsonName = `${play.id}.json`;
    const pngName = `${play.id}.png`;

    const [jsonMeta, pngMeta] = await Promise.all([
      upsertDriveFile({
        parentId,
        name: jsonName,
        existingFileId: map.get(jsonName)?.id,
        content: JSON.stringify(play, null, 2),
        mimeType: 'application/json',
        accessToken: this.accessToken,
        cache: this.cache,
        fetchFn: this.fetchFn,
      }),
      upsertDriveFile({
        parentId,
        name: pngName,
        existingFileId: map.get(pngName)?.id,
        content: pngBlob,
        mimeType: 'image/png',
        accessToken: this.accessToken,
        cache: this.cache,
        fetchFn: this.fetchFn,
      }),
    ]);

    map.set(jsonName, jsonMeta);
    map.set(pngName, pngMeta);
  }

  async getPlayPngBlob(playId: string): Promise<Blob | null> {
    const map = this.getFileMap('plays');
    const meta = map.get(`${playId}.png`);
    if (!meta) return null;
    try {
      return await downloadDriveBlob(meta, this.auth, this.cache, this.fetchFn);
    } catch {
      return null;
    }
  }

  async deletePlay(playId: string): Promise<void> {
    await Promise.all([
      this.deleteInSubfolder('plays', `${playId}.json`),
      this.deleteInSubfolder('plays', `${playId}.png`),
    ]);
  }

  async listFormations(): Promise<FormationTemplate[]> {
    const list = await this.listJsonSubfolder<FormationTemplate>('formations');
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveFormation(formation: FormationTemplate): Promise<void> {
    await this.saveJsonInSubfolder('formations', `${formation.id}.json`, formation);
  }

  async deleteFormation(formationId: string): Promise<void> {
    await this.deleteInSubfolder('formations', `${formationId}.json`);
  }

  async listDefenses(): Promise<DefenseTemplate[]> {
    const list = await this.listJsonSubfolder<DefenseTemplate>('defenses');
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveDefense(defense: DefenseTemplate): Promise<void> {
    await this.saveJsonInSubfolder('defenses', `${defense.id}.json`, defense);
  }

  async deleteDefense(defenseId: string): Promise<void> {
    await this.deleteInSubfolder('defenses', `${defenseId}.json`);
  }

  async listTemplates(): Promise<PlayTemplate[]> {
    const list = await this.listJsonSubfolder<PlayTemplate>('templates');
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveTemplate(template: PlayTemplate): Promise<void> {
    await this.saveJsonInSubfolder('templates', `${template.id}.json`, template);
  }

  async deleteTemplate(templateId: string): Promise<void> {
    await this.deleteInSubfolder('templates', `${templateId}.json`);
  }

  async listInstalls(): Promise<InstallManifest[]> {
    const list = await this.listJsonSubfolder<InstallManifest>('installs');
    return list.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async saveInstall(install: InstallManifest): Promise<void> {
    await this.saveJsonInSubfolder('installs', `${install.id}.json`, install);
  }

  async deleteInstall(installId: string): Promise<void> {
    await this.deleteInSubfolder('installs', `${installId}.json`);
  }

  async listPlaybooks(): Promise<PlaybookPlan[]> {
    const list = await this.listJsonSubfolder<PlaybookPlan>('playbooks');
    return list.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async savePlaybook(playbook: PlaybookPlan): Promise<void> {
    await this.saveJsonInSubfolder('playbooks', `${playbook.id}.json`, playbook);
  }

  async deletePlaybook(playbookId: string): Promise<void> {
    await this.deleteInSubfolder('playbooks', `${playbookId}.json`);
  }

  async saveBrandLogo(fileName: string, blob: Blob): Promise<void> {
    const parentId = await this.ensureSubfolderId('brands');
    const map = this.getFileMap('brands');
    const meta = await upsertDriveFile({
      parentId,
      name: fileName,
      existingFileId: map.get(fileName)?.id,
      content: blob,
      mimeType: blob.type || 'image/png',
      accessToken: this.accessToken,
      cache: this.cache,
      fetchFn: this.fetchFn,
    });
    map.set(fileName, meta);
  }

  async getBrandLogoBlob(fileName: string): Promise<Blob | null> {
    if (!this.subfolderFiles.has('brands')) {
      await this.indexSubfolder('brands');
    }
    const meta = this.getFileMap('brands').get(fileName);
    if (!meta) return null;
    try {
      return await downloadDriveBlob(meta, this.auth, this.cache, this.fetchFn);
    } catch {
      return null;
    }
  }

  async deleteBrandLogo(fileName: string): Promise<void> {
    await this.deleteInSubfolder('brands', fileName);
  }
}
