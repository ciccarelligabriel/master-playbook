import type {
  BrandProfile,
  DefenseTemplate,
  FormationTemplate,
  InstallManifest,
  PlayDocument,
  PlayTemplate,
  PlaybookConfig,
  PlaybookPlan,
} from '../types/playbook';
import { resolveFilterOptions } from '../utils/defaults';
import type { PlaybookStorageAdapter } from './adapter';
import type { GoogleDriveMasterReader, MasterDriveSnapshot } from './googleDriveAdapter';

function mergeById<T extends { id: string }>(master: T[], local: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of master) {
    byId.set(item.id, item);
  }
  for (const item of local) {
    byId.set(item.id, item);
  }
  return Array.from(byId.values());
}

/**
 * Composite storage adapter for Coach View:
 * - Reads Master plays, formations, defenses, templates, installs, playbooks, and filter options from Google Drive (read-only)
 * - Reads/writes coach-owned installs, playbooks, brands, custom play copies, and exports to the coach's local workspace
 * - Refuses any attempt to overwrite or delete Master-owned items
 */
export class CoachCompositeStorageAdapter implements PlaybookStorageAdapter {
  readonly mode = 'coach-drive' as const;
  private readonly masterReader: GoogleDriveMasterReader;
  private localAdapter: PlaybookStorageAdapter;
  private masterSnapshot: MasterDriveSnapshot | null = null;

  masterPlayIds = new Set<string>();
  masterFormationIds = new Set<string>();
  masterDefenseIds = new Set<string>();
  masterTemplateIds = new Set<string>();
  masterInstallIds = new Set<string>();
  masterPlaybookIds = new Set<string>();

  constructor(
    masterReader: GoogleDriveMasterReader,
    localAdapter: PlaybookStorageAdapter,
  ) {
    this.masterReader = masterReader;
    this.localAdapter = localAdapter;
  }

  get workspaceName(): string {
    if (this.localAdapter.mode === 'local-folder') {
      return `${this.masterReader.folderName} + ${this.localAdapter.workspaceName}`;
    }
    return this.masterReader.folderName;
  }

  getLocalAdapter(): PlaybookStorageAdapter {
    return this.localAdapter;
  }

  hasLocalFolder(): boolean {
    return this.localAdapter.mode === 'local-folder';
  }

  attachLocalAdapter(nextLocal: PlaybookStorageAdapter): void {
    this.localAdapter = nextLocal;
  }

  getMasterSnapshot(): MasterDriveSnapshot | null {
    return this.masterSnapshot;
  }

  getMasterBrands(): BrandProfile[] {
    return this.masterSnapshot?.config?.brands ?? [];
  }

  getMasterBrandLogoBlobs(): Record<string, Blob> {
    return this.masterSnapshot?.brandLogos ?? {};
  }

  async refreshMaster(): Promise<MasterDriveSnapshot> {
    const snap = await this.masterReader.loadMasterSnapshot();
    this.masterSnapshot = snap;
    this.masterPlayIds = new Set(snap.plays.map((p) => p.id));
    this.masterFormationIds = new Set(snap.formations.map((f) => f.id));
    this.masterDefenseIds = new Set(snap.defenses.map((d) => d.id));
    this.masterTemplateIds = new Set(snap.templates.map((t) => t.id));
    this.masterInstallIds = new Set(snap.installs.map((i) => i.id));
    this.masterPlaybookIds = new Set(snap.playbooks.map((p) => p.id));
    return snap;
  }

  async initStructure(): Promise<PlaybookConfig> {
    const [localConfig, masterSnap] = await Promise.all([
      this.localAdapter.initStructure(),
      this.refreshMaster(),
    ]);
    const masterOptions = masterSnap.config?.filterOptions;
    if (!masterOptions) {
      return localConfig;
    }
    const localOptions = resolveFilterOptions(localConfig);
    const mergeUnique = (a: string[], b: string[]) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of [...a, ...b]) {
        const trimmed = item.trim();
        const key = trimmed.toLowerCase();
        if (trimmed && !seen.has(key)) {
          seen.add(key);
          out.push(trimmed);
        }
      }
      return out;
    };
    return {
      ...localConfig,
      // Keep local brands, seededDefaults, and editorDefaults; merge Master filter options
      filterOptions: {
        runSchemes: mergeUnique(masterOptions.runSchemes, localOptions.runSchemes),
        runOptions: mergeUnique(masterOptions.runOptions, localOptions.runOptions),
        motionTypes: mergeUnique(masterOptions.motionTypes, localOptions.motionTypes),
        passTempos: mergeUnique(masterOptions.passTempos, localOptions.passTempos),
        readFilters: mergeUnique(masterOptions.readFilters, localOptions.readFilters),
        routeStructures: mergeUnique(
          masterOptions.routeStructures,
          localOptions.routeStructures,
        ),
        protections: mergeUnique(masterOptions.protections, localOptions.protections),
        personnel: mergeUnique(masterOptions.personnel, localOptions.personnel),
        directions: mergeUnique(masterOptions.directions, localOptions.directions),
        formationTags: mergeUnique(
          masterOptions.formationTags,
          localOptions.formationTags,
        ),
        conceptTags: mergeUnique(masterOptions.conceptTags, localOptions.conceptTags),
        installTeams: localOptions.installTeams,
        installTopics: mergeUnique(
          localOptions.installTopics,
          masterOptions.installTopics ?? [],
        ),
      },
    };
  }

  async saveConfig(config: PlaybookConfig): Promise<void> {
    await this.localAdapter.saveConfig(config);
  }

  async listPlays(): Promise<PlayDocument[]> {
    const localPlays = await this.localAdapter.listPlays();
    const masterPlays = this.masterSnapshot?.plays ?? [];
    return mergeById(masterPlays, localPlays).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async savePlay(play: PlayDocument, pngBlob: Blob): Promise<void> {
    if (this.masterPlayIds.has(play.id)) {
      throw new Error(
        'Master plays are read-only in Coach View. Save as a local copy instead.',
      );
    }
    await this.localAdapter.savePlay(play, pngBlob);
  }

  async getPlayPngBlob(playId: string): Promise<Blob | null> {
    const localBlob = await this.localAdapter.getPlayPngBlob(playId);
    if (localBlob) return localBlob;
    return this.masterSnapshot?.playPngBlobs[playId] ?? null;
  }

  async deletePlay(playId: string): Promise<void> {
    if (this.masterPlayIds.has(playId)) {
      throw new Error('Master plays are read-only in Coach View and cannot be deleted.');
    }
    await this.localAdapter.deletePlay(playId);
  }

  async listFormations(): Promise<FormationTemplate[]> {
    const local = await this.localAdapter.listFormations();
    const master = this.masterSnapshot?.formations ?? [];
    return mergeById(master, local).sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveFormation(formation: FormationTemplate): Promise<void> {
    if (this.masterFormationIds.has(formation.id)) {
      throw new Error('Master formations are read-only in Coach View.');
    }
    await this.localAdapter.saveFormation(formation);
  }

  async deleteFormation(formationId: string): Promise<void> {
    if (this.masterFormationIds.has(formationId)) {
      throw new Error('Master formations are read-only in Coach View.');
    }
    await this.localAdapter.deleteFormation(formationId);
  }

  async listDefenses(): Promise<DefenseTemplate[]> {
    const local = await this.localAdapter.listDefenses();
    const master = this.masterSnapshot?.defenses ?? [];
    return mergeById(master, local).sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveDefense(defense: DefenseTemplate): Promise<void> {
    if (this.masterDefenseIds.has(defense.id)) {
      throw new Error(
        'Master defense templates are read-only in Coach View. Save as New instead.',
      );
    }
    await this.localAdapter.saveDefense(defense);
  }

  async deleteDefense(defenseId: string): Promise<void> {
    if (this.masterDefenseIds.has(defenseId)) {
      throw new Error('Master defense templates are read-only in Coach View.');
    }
    await this.localAdapter.deleteDefense(defenseId);
  }

  async listTemplates(): Promise<PlayTemplate[]> {
    const local = await this.localAdapter.listTemplates();
    const master = this.masterSnapshot?.templates ?? [];
    return mergeById(master, local).sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveTemplate(template: PlayTemplate): Promise<void> {
    if (this.masterTemplateIds.has(template.id)) {
      throw new Error('Master templates are read-only in Coach View.');
    }
    await this.localAdapter.saveTemplate(template);
  }

  async deleteTemplate(templateId: string): Promise<void> {
    if (this.masterTemplateIds.has(templateId)) {
      throw new Error('Master templates are read-only in Coach View.');
    }
    await this.localAdapter.deleteTemplate(templateId);
  }

  async listInstalls(): Promise<InstallManifest[]> {
    const local = await this.localAdapter.listInstalls();
    const master = this.masterSnapshot?.installs ?? [];
    return mergeById(master, local).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async saveInstall(install: InstallManifest): Promise<void> {
    if (this.masterInstallIds.has(install.id)) {
      throw new Error(
        'Master installs are read-only in Coach View. Duplicate the install to edit a local copy.',
      );
    }
    await this.localAdapter.saveInstall(install);
  }

  async deleteInstall(installId: string): Promise<void> {
    if (this.masterInstallIds.has(installId)) {
      throw new Error('Master installs are read-only in Coach View and cannot be deleted.');
    }
    await this.localAdapter.deleteInstall(installId);
  }

  async listPlaybooks(): Promise<PlaybookPlan[]> {
    const local = await this.localAdapter.listPlaybooks();
    const master = this.masterSnapshot?.playbooks ?? [];
    return mergeById(master, local).sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async savePlaybook(playbook: PlaybookPlan): Promise<void> {
    if (this.masterPlaybookIds.has(playbook.id)) {
      throw new Error(
        'Master playbooks are read-only in Coach View. Duplicate the playbook to edit a local copy.',
      );
    }
    await this.localAdapter.savePlaybook(playbook);
  }

  async deletePlaybook(playbookId: string): Promise<void> {
    if (this.masterPlaybookIds.has(playbookId)) {
      throw new Error('Master playbooks are read-only in Coach View and cannot be deleted.');
    }
    await this.localAdapter.deletePlaybook(playbookId);
  }

  async saveBrandLogo(fileName: string, blob: Blob): Promise<void> {
    await this.localAdapter.saveBrandLogo(fileName, blob);
  }

  async getBrandLogoBlob(fileName: string): Promise<Blob | null> {
    return this.localAdapter.getBrandLogoBlob(fileName);
  }

  async deleteBrandLogo(fileName: string): Promise<void> {
    await this.localAdapter.deleteBrandLogo(fileName);
  }

  async exportSlidePngs(
    deckFolderName: string,
    slides: Array<{ fileName: string; blob: Blob }>,
  ): Promise<{ folderPath: string; count: number }> {
    if (!this.localAdapter.exportSlidePngs) {
      throw new Error('Select a local workspace folder to export slide PNGs directly.');
    }
    return this.localAdapter.exportSlidePngs(deckFolderName, slides);
  }
}
