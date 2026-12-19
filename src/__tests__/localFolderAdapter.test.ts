import { describe, expect, it } from 'vitest';
import { LocalFolderStorageAdapter } from '../storage/localFolderAdapter';
import { MemoryStorageAdapter } from '../storage/memoryAdapter';
import type {
  DefenseTemplate,
  FormationTemplate,
  InstallManifest,
  PlayTemplate,
} from '../types/playbook';
import { createNewPlay } from '../utils/defaults';

class FakeFileHandle {
  readonly kind = 'file' as const;
  readonly name: string;
  private data: string | Blob = '';

  constructor(name: string, initialData: string | Blob = '') {
    this.name = name;
    this.data = initialData;
  }

  async getFile(): Promise<File> {
    const content =
      this.data instanceof Blob ? this.data : new Blob([this.data], { type: 'text/plain' });
    return new File([content], this.name, { type: content.type });
  }

  async createWritable() {
    let buffer: string | Blob = '';
    const commit = (val: string | Blob) => {
      this.data = val;
    };
    return {
      write: async (chunk: string | Blob) => {
        buffer = chunk;
      },
      close: async () => {
        commit(buffer);
      },
      abort: async () => {
        // no-op
      },
    };
  }
}

class FakeDirectoryHandle {
  readonly kind = 'directory' as const;
  readonly name: string;
  private dirs = new Map<string, FakeDirectoryHandle>();
  private files = new Map<string, FakeFileHandle>();

  constructor(name: string) {
    this.name = name;
  }

  async getDirectoryHandle(name: string, opts?: { create?: boolean }) {
    const existing = this.dirs.get(name);
    if (existing) return existing;
    if (opts?.create) {
      const next = new FakeDirectoryHandle(name);
      this.dirs.set(name, next);
      return next;
    }
    throw new DOMException('Not found', 'NotFoundError');
  }

  async getFileHandle(name: string, opts?: { create?: boolean }) {
    const existing = this.files.get(name);
    if (existing) return existing;
    if (opts?.create) {
      const next = new FakeFileHandle(name);
      this.files.set(name, next);
      return next;
    }
    throw new DOMException('Not found', 'NotFoundError');
  }

  async removeEntry(name: string) {
    if (!this.files.delete(name) && !this.dirs.delete(name)) {
      throw new DOMException('Not found', 'NotFoundError');
    }
  }

  async *values() {
    for (const d of this.dirs.values()) yield d;
    for (const f of this.files.values()) yield f;
  }

  hasDir(name: string): boolean {
    return this.dirs.has(name);
  }

  hasFile(name: string): boolean {
    return this.files.has(name);
  }
}

describe('LocalFolderStorageAdapter', () => {
  it('auto-creates subfolders and default config.json on initStructure', async () => {
    const root = new FakeDirectoryHandle('MasterPlaybook');
    const adapter = new LocalFolderStorageAdapter(
      root as unknown as FileSystemDirectoryHandle,
    );

    const config = await adapter.initStructure();
    expect(root.hasDir('brands')).toBe(true);
    expect(root.hasDir('formations')).toBe(true);
    expect(root.hasDir('defenses')).toBe(true);
    expect(root.hasDir('templates')).toBe(true);
    expect(root.hasDir('plays')).toBe(true);
    expect(root.hasDir('installs')).toBe(true);
    expect(root.hasFile('config.json')).toBe(true);
    expect(config.filterOptions?.formationTags).toEqual([]);
    expect(config.brands[0].primaryColor).toBe('#0F223D');
    expect(config.brands[0].accentColor).toBe('#B91C1C');
  });

  it('writes one .json + one .png per play and deletes both cleanly', async () => {
    const root = new FakeDirectoryHandle('MasterPlaybook');
    const adapter = new LocalFolderStorageAdapter(
      root as unknown as FileSystemDirectoryHandle,
    );
    await adapter.initStructure();

    const play = createNewPlay();
    play.metadata.name = 'Boundary Mesh';
    const pngBlob = new Blob(['fake-png'], { type: 'image/png' });

    await adapter.savePlay(play, pngBlob);

    const playsDir = await root.getDirectoryHandle('plays');
    expect(playsDir.hasFile(`${play.id}.json`)).toBe(true);
    expect(playsDir.hasFile(`${play.id}.png`)).toBe(true);

    const listed = await adapter.listPlays();
    expect(listed).toHaveLength(1);
    expect(listed[0].metadata.name).toBe('Boundary Mesh');

    const loadedBlob = await adapter.getPlayPngBlob(play.id);
    expect(loadedBlob).not.toBeNull();

    await adapter.deletePlay(play.id);
    expect(playsDir.hasFile(`${play.id}.json`)).toBe(false);
    expect(playsDir.hasFile(`${play.id}.png`)).toBe(false);
    expect(await adapter.listPlays()).toHaveLength(0);
  });

  it('saves and lists formation templates and install manifests', async () => {
    const root = new FakeDirectoryHandle('MasterPlaybook');
    const adapter = new LocalFolderStorageAdapter(
      root as unknown as FileSystemDirectoryHandle,
    );
    await adapter.initStructure();

    const formation: FormationTemplate = {
      schemaVersion: 1,
      id: 'form-1',
      name: 'Quads Field',
      players: [],
      createdAt: new Date().toISOString(),
    };
    await adapter.saveFormation(formation);
    expect((await adapter.listFormations()).map((f) => f.name)).toEqual(['Quads Field']);

    const install: InstallManifest = {
      schemaVersion: 1,
      id: 'inst-1',
      title: 'Week 1 Install',
      teamLevel: 'Varsity',
      brandId: 'default-studio',
      seasonDate: '2026-09-01',
      slides: [
        {
          id: 's0',
          type: 'cover',
          title: 'Week 1 Install',
          teamLevel: 'Varsity',
          subtitle: 'Base Offense',
        },
        {
          id: 's-div',
          type: 'section-divider',
          title: 'Quick Game',
          subtitle: 'Half-Slide',
        },
        { id: 's1', type: 'play-card', playId: 'p1', titleOverride: 'Stick Alert' },
        {
          id: 's2',
          type: 'play-grid',
          title: 'Overview',
          gridLayout: '2x2',
          playIds: ['p1'],
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await adapter.saveInstall(install);
    const installs = await adapter.listInstalls();
    expect(installs).toHaveLength(1);
    expect(installs[0].slides).toHaveLength(4);
    const playCard = installs[0].slides[2];
    expect(playCard.type).toBe('play-card');
    if (playCard.type === 'play-card') {
      expect(playCard.playId).toBe('p1');
      expect(playCard.titleOverride).toBe('Stick Alert');
    }

    await adapter.deleteInstall('inst-1');
    expect(await adapter.listInstalls()).toHaveLength(0);
  });

  it('saves, loads, and deletes brand logos in /brands/ across both adapters', async () => {
    const root = new FakeDirectoryHandle('MasterPlaybook');
    const localAdapter = new LocalFolderStorageAdapter(
      root as unknown as FileSystemDirectoryHandle,
    );
    await localAdapter.initStructure();

    const memoryAdapter = new MemoryStorageAdapter();
    await memoryAdapter.initStructure();

    const logoBlob = new Blob(['fake-logo-png'], { type: 'image/png' });

    for (const adapter of [localAdapter, memoryAdapter]) {
      await adapter.saveBrandLogo('barons-123.png', logoBlob);
      const loaded = await adapter.getBrandLogoBlob('barons-123.png');
      expect(loaded).not.toBeNull();
      expect(await loaded?.text()).toBe('fake-logo-png');

      await adapter.deleteBrandLogo('barons-123.png');
      expect(await adapter.getBrandLogoBlob('barons-123.png')).toBeNull();
    }

    const brandsDir = await root.getDirectoryHandle('brands');
    expect(brandsDir.hasFile('barons-123.png')).toBe(false);
  });

  it('persists googleOAuthClientId in config.json across reloads', async () => {
    const root = new FakeDirectoryHandle('MasterPlaybook');
    const adapter = new LocalFolderStorageAdapter(
      root as unknown as FileSystemDirectoryHandle,
    );
    const config = await adapter.initStructure();
    await adapter.saveConfig({
      ...config,
      googleOAuthClientId: '12345-test.apps.googleusercontent.com',
    });

    const reloaded = await adapter.initStructure();
    expect(reloaded.googleOAuthClientId).toBe('12345-test.apps.googleusercontent.com');
  });

  it('saves, lists, and deletes defenses and templates across both adapters', async () => {
    const root = new FakeDirectoryHandle('MasterPlaybook');
    const localAdapter = new LocalFolderStorageAdapter(
      root as unknown as FileSystemDirectoryHandle,
    );
    await localAdapter.initStructure();
    const memoryAdapter = new MemoryStorageAdapter();
    await memoryAdapter.initStructure();

    const defense: DefenseTemplate = {
      schemaVersion: 1,
      id: 'def-1',
      name: '4-2-5 Quarters',
      frontLabel: '4-2-5',
      shellLabel: 'Cover 4',
      players: [
        { id: 'd1', label: 'DE', dxFromBall: -5, y: 1.8, group: 'dl', shape: 'square' },
      ],
      createdAt: new Date().toISOString(),
    };
    const routeTpl: PlayTemplate = {
      schemaVersion: 1,
      kind: 'route',
      id: 'tpl-route-1',
      name: 'Comeback 15',
      category: 'WR / Slot',
      autoMirrorBySide: true,
      route: {
        points: [
          { dx: 0, dy: 0 },
          { dx: 0, dy: 15 },
          { dx: 2, dy: 12 },
        ],
        lineType: 'straight',
        ending: 'arrow',
      },
      createdAt: new Date().toISOString(),
    };
    const blockTpl: PlayTemplate = {
      schemaVersion: 1,
      kind: 'blocking',
      id: 'tpl-block-1',
      name: 'Duo Right',
      schemeType: 'Run Blocking',
      rules: [],
      createdAt: new Date().toISOString(),
    };

    for (const adapter of [localAdapter, memoryAdapter]) {
      await adapter.saveDefense(defense);
      expect((await adapter.listDefenses()).map((d) => d.name)).toEqual([
        '4-2-5 Quarters',
      ]);
      await adapter.deleteDefense('def-1');
      expect(await adapter.listDefenses()).toHaveLength(0);

      await adapter.saveTemplate(routeTpl);
      await adapter.saveTemplate(blockTpl);
      expect((await adapter.listTemplates()).map((t) => t.id).sort()).toEqual([
        'tpl-block-1',
        'tpl-route-1',
      ]);
      await adapter.deleteTemplate('tpl-route-1');
      expect((await adapter.listTemplates()).map((t) => t.id)).toEqual(['tpl-block-1']);
    }
  });
});
