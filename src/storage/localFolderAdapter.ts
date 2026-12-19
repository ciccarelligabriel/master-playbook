import { del, get, set } from 'idb-keyval';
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

export const DIRECTORY_HANDLE_IDB_KEY = 'master-playbook-dir-handle';

const SUBFOLDERS = [
  'brands',
  'formations',
  'defenses',
  'templates',
  'plays',
  'installs',
  'playbooks',
] as const;

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function getSavedDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  try {
    const handle = await get<FileSystemDirectoryHandle>(DIRECTORY_HANDLE_IDB_KEY);
    return handle ?? null;
  } catch {
    return null;
  }
}

export async function saveDirectoryHandle(handle: FileSystemDirectoryHandle): Promise<void> {
  await set(DIRECTORY_HANDLE_IDB_KEY, handle);
}

export async function clearSavedDirectoryHandle(): Promise<void> {
  await del(DIRECTORY_HANDLE_IDB_KEY);
}

export async function checkHandlePermission(
  handle: FileSystemDirectoryHandle,
): Promise<PermissionState> {
  if (typeof handle.queryPermission !== 'function') {
    return 'granted';
  }
  return handle.queryPermission({ mode: 'readwrite' });
}

export async function requestHandlePermission(
  handle: FileSystemDirectoryHandle,
): Promise<boolean> {
  if (typeof handle.queryPermission === 'function') {
    const current = await handle.queryPermission({ mode: 'readwrite' });
    if (current === 'granted') return true;
  }
  if (typeof handle.requestPermission !== 'function') {
    return true;
  }
  const result = await handle.requestPermission({ mode: 'readwrite' });
  return result === 'granted';
}

export async function pickAndSaveDirectory(): Promise<FileSystemDirectoryHandle> {
  if (!window.showDirectoryPicker) {
    throw new Error('File System Access API is not supported in this browser.');
  }
  const handle = await window.showDirectoryPicker({
    id: 'master-playbook-root',
    mode: 'readwrite',
  });
  await saveDirectoryHandle(handle);
  return handle;
}

async function writeFileSafe(
  dir: FileSystemDirectoryHandle,
  fileName: string,
  content: string | Blob,
): Promise<void> {
  const fileHandle = await dir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  let closed = false;
  try {
    await writable.write(content);
    await writable.close();
    closed = true;
  } finally {
    if (!closed) {
      await writable.abort().catch(() => undefined);
    }
  }
}

async function readTextIfExists(
  dir: FileSystemDirectoryHandle,
  fileName: string,
): Promise<string | null> {
  try {
    const handle = await dir.getFileHandle(fileName, { create: false });
    const file = await handle.getFile();
    return await file.text();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotFoundError') {
      return null;
    }
    throw err;
  }
}

async function removeEntryIfExists(
  dir: FileSystemDirectoryHandle,
  fileName: string,
): Promise<void> {
  try {
    await dir.removeEntry(fileName);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'NotFoundError') {
      return;
    }
    throw err;
  }
}

async function listJsonFiles<T>(dir: FileSystemDirectoryHandle): Promise<T[]> {
  const items: T[] = [];
  for await (const entry of dir.values()) {
    if (entry.kind === 'file' && entry.name.endsWith('.json')) {
      try {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        const text = await file.text();
        const parsed = JSON.parse(text) as T;
        items.push(parsed);
      } catch (err) {
        console.warn(`Skipping malformed JSON file "${entry.name}":`, err);
      }
    }
  }
  return items;
}

export class LocalFolderStorageAdapter implements PlaybookStorageAdapter {
  readonly mode = 'local-folder' as const;
  private readonly rootHandle: FileSystemDirectoryHandle;

  constructor(rootHandle: FileSystemDirectoryHandle) {
    this.rootHandle = rootHandle;
  }

  get workspaceName(): string {
    return this.rootHandle.name;
  }

  private async getSubfolder(
    name: (typeof SUBFOLDERS)[number],
    create = true,
  ): Promise<FileSystemDirectoryHandle> {
    return this.rootHandle.getDirectoryHandle(name, { create });
  }

  async initStructure(): Promise<PlaybookConfig> {
    for (const sub of SUBFOLDERS) {
      await this.getSubfolder(sub, true);
    }

    const existingConfig = await readTextIfExists(this.rootHandle, 'config.json');
    if (existingConfig) {
      try {
        const parsed = JSON.parse(existingConfig) as PlaybookConfig;
        if (parsed && Array.isArray(parsed.brands) && parsed.brands.length > 0) {
          return {
            ...parsed,
            filterOptions: resolveFilterOptions(parsed),
          };
        }
      } catch (err) {
        console.warn('Malformed config.json found; recreating defaults.', err);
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
    await writeFileSafe(
      this.rootHandle,
      'config.json',
      JSON.stringify(nextConfig, null, 2),
    );
  }

  async listPlays(): Promise<PlayDocument[]> {
    const playsDir = await this.getSubfolder('plays', true);
    const plays = await listJsonFiles<PlayDocument>(playsDir);
    return plays.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async savePlay(play: PlayDocument, pngBlob: Blob): Promise<void> {
    const playsDir = await this.getSubfolder('plays', true);
    const jsonText = JSON.stringify(play, null, 2);
    await writeFileSafe(playsDir, `${play.id}.json`, jsonText);
    await writeFileSafe(playsDir, `${play.id}.png`, pngBlob);
  }

  async getPlayPngBlob(playId: string): Promise<Blob | null> {
    const playsDir = await this.getSubfolder('plays', true);
    try {
      const handle = await playsDir.getFileHandle(`${playId}.png`, { create: false });
      return await handle.getFile();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        return null;
      }
      throw err;
    }
  }

  async deletePlay(playId: string): Promise<void> {
    const playsDir = await this.getSubfolder('plays', true);
    await removeEntryIfExists(playsDir, `${playId}.json`);
    await removeEntryIfExists(playsDir, `${playId}.png`);
  }

  async listFormations(): Promise<FormationTemplate[]> {
    const formationsDir = await this.getSubfolder('formations', true);
    const list = await listJsonFiles<FormationTemplate>(formationsDir);
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveFormation(formation: FormationTemplate): Promise<void> {
    const formationsDir = await this.getSubfolder('formations', true);
    await writeFileSafe(
      formationsDir,
      `${formation.id}.json`,
      JSON.stringify(formation, null, 2),
    );
  }

  async deleteFormation(formationId: string): Promise<void> {
    const formationsDir = await this.getSubfolder('formations', true);
    await removeEntryIfExists(formationsDir, `${formationId}.json`);
  }

  async listDefenses(): Promise<DefenseTemplate[]> {
    const defensesDir = await this.getSubfolder('defenses', true);
    const list = await listJsonFiles<DefenseTemplate>(defensesDir);
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveDefense(defense: DefenseTemplate): Promise<void> {
    const defensesDir = await this.getSubfolder('defenses', true);
    await writeFileSafe(
      defensesDir,
      `${defense.id}.json`,
      JSON.stringify(defense, null, 2),
    );
  }

  async deleteDefense(defenseId: string): Promise<void> {
    const defensesDir = await this.getSubfolder('defenses', true);
    await removeEntryIfExists(defensesDir, `${defenseId}.json`);
  }

  async listTemplates(): Promise<PlayTemplate[]> {
    const templatesDir = await this.getSubfolder('templates', true);
    const list = await listJsonFiles<PlayTemplate>(templatesDir);
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveTemplate(template: PlayTemplate): Promise<void> {
    const templatesDir = await this.getSubfolder('templates', true);
    await writeFileSafe(
      templatesDir,
      `${template.id}.json`,
      JSON.stringify(template, null, 2),
    );
  }

  async deleteTemplate(templateId: string): Promise<void> {
    const templatesDir = await this.getSubfolder('templates', true);
    await removeEntryIfExists(templatesDir, `${templateId}.json`);
  }

  async listInstalls(): Promise<InstallManifest[]> {
    const installsDir = await this.getSubfolder('installs', true);
    const list = await listJsonFiles<InstallManifest>(installsDir);
    return list.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async saveInstall(install: InstallManifest): Promise<void> {
    const installsDir = await this.getSubfolder('installs', true);
    await writeFileSafe(
      installsDir,
      `${install.id}.json`,
      JSON.stringify(install, null, 2),
    );
  }

  async deleteInstall(installId: string): Promise<void> {
    const installsDir = await this.getSubfolder('installs', true);
    await removeEntryIfExists(installsDir, `${installId}.json`);
  }

  async listPlaybooks(): Promise<PlaybookPlan[]> {
    const playbooksDir = await this.getSubfolder('playbooks', true);
    const list = await listJsonFiles<PlaybookPlan>(playbooksDir);
    return list.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async savePlaybook(playbook: PlaybookPlan): Promise<void> {
    const playbooksDir = await this.getSubfolder('playbooks', true);
    await writeFileSafe(
      playbooksDir,
      `${playbook.id}.json`,
      JSON.stringify(playbook, null, 2),
    );
  }

  async deletePlaybook(playbookId: string): Promise<void> {
    const playbooksDir = await this.getSubfolder('playbooks', true);
    await removeEntryIfExists(playbooksDir, `${playbookId}.json`);
  }

  async saveBrandLogo(fileName: string, blob: Blob): Promise<void> {
    const brandsDir = await this.getSubfolder('brands', true);
    await writeFileSafe(brandsDir, fileName, blob);
  }

  async getBrandLogoBlob(fileName: string): Promise<Blob | null> {
    const brandsDir = await this.getSubfolder('brands', true);
    try {
      const handle = await brandsDir.getFileHandle(fileName, { create: false });
      return await handle.getFile();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        return null;
      }
      throw err;
    }
  }

  async deleteBrandLogo(fileName: string): Promise<void> {
    const brandsDir = await this.getSubfolder('brands', true);
    await removeEntryIfExists(brandsDir, fileName);
  }

  async exportSlidePngs(
    deckFolderName: string,
    slides: Array<{ fileName: string; blob: Blob }>,
  ): Promise<{ folderPath: string; count: number }> {
    const exportsRoot = await this.rootHandle.getDirectoryHandle('exports', {
      create: true,
    });
    const safeDeck =
      deckFolderName
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64) || 'install-deck';
    const deckDir = await exportsRoot.getDirectoryHandle(safeDeck, { create: true });
    for (const slide of slides) {
      await writeFileSafe(deckDir, slide.fileName, slide.blob);
    }
    return {
      folderPath: `exports/${safeDeck}/`,
      count: slides.length,
    };
  }
}
