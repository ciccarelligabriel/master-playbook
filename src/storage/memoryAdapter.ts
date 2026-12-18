import type {
  FormationTemplate,
  InstallManifest,
  PlayDocument,
  PlaybookConfig,
} from '../types/playbook';
import { createDefaultConfig } from '../utils/defaults';
import type { PlaybookStorageAdapter } from './adapter';

export class MemoryStorageAdapter implements PlaybookStorageAdapter {
  readonly mode = 'memory' as const;
  readonly workspaceName = 'Temporary Session (In-Memory)';

  private config: PlaybookConfig = createDefaultConfig();
  private plays = new Map<string, PlayDocument>();
  private pngs = new Map<string, Blob>();
  private formations = new Map<string, FormationTemplate>();
  private installs = new Map<string, InstallManifest>();
  private brandLogos = new Map<string, Blob>();

  async initStructure(): Promise<PlaybookConfig> {
    return structuredClone(this.config);
  }

  async saveConfig(config: PlaybookConfig): Promise<void> {
    this.config = {
      ...structuredClone(config),
      updatedAt: new Date().toISOString(),
    };
  }

  async listPlays(): Promise<PlayDocument[]> {
    return Array.from(this.plays.values())
      .map((p) => structuredClone(p))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async savePlay(play: PlayDocument, pngBlob: Blob): Promise<void> {
    this.plays.set(play.id, structuredClone(play));
    this.pngs.set(play.id, pngBlob);
  }

  async getPlayPngBlob(playId: string): Promise<Blob | null> {
    return this.pngs.get(playId) ?? null;
  }

  async deletePlay(playId: string): Promise<void> {
    this.plays.delete(playId);
    this.pngs.delete(playId);
  }

  async listFormations(): Promise<FormationTemplate[]> {
    return Array.from(this.formations.values())
      .map((f) => structuredClone(f))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async saveFormation(formation: FormationTemplate): Promise<void> {
    this.formations.set(formation.id, structuredClone(formation));
  }

  async deleteFormation(formationId: string): Promise<void> {
    this.formations.delete(formationId);
  }

  async listInstalls(): Promise<InstallManifest[]> {
    return Array.from(this.installs.values())
      .map((i) => structuredClone(i))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async saveInstall(install: InstallManifest): Promise<void> {
    this.installs.set(install.id, structuredClone(install));
  }

  async deleteInstall(installId: string): Promise<void> {
    this.installs.delete(installId);
  }

  async saveBrandLogo(fileName: string, blob: Blob): Promise<void> {
    this.brandLogos.set(fileName, blob);
  }

  async getBrandLogoBlob(fileName: string): Promise<Blob | null> {
    return this.brandLogos.get(fileName) ?? null;
  }

  async deleteBrandLogo(fileName: string): Promise<void> {
    this.brandLogos.delete(fileName);
  }
}
