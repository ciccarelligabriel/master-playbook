import type {
  DefenseTemplate,
  FormationTemplate,
  InstallManifest,
  PlayDocument,
  PlayTemplate,
  PlaybookConfig,
  PlaybookPlan,
} from '../types/playbook';

export type WorkspaceMode =
  | 'local-folder'
  | 'memory'
  | 'google-drive-owner'
  | 'coach-drive';

export interface PlaybookStorageAdapter {
  readonly mode: WorkspaceMode;
  readonly workspaceName: string;
  initStructure(): Promise<PlaybookConfig>;
  saveConfig(config: PlaybookConfig): Promise<void>;
  listPlays(): Promise<PlayDocument[]>;
  savePlay(play: PlayDocument, pngBlob: Blob): Promise<void>;
  getPlayPngBlob(playId: string): Promise<Blob | null>;
  deletePlay(playId: string): Promise<void>;
  listFormations(): Promise<FormationTemplate[]>;
  saveFormation(formation: FormationTemplate): Promise<void>;
  deleteFormation(formationId: string): Promise<void>;
  listDefenses(): Promise<DefenseTemplate[]>;
  saveDefense(defense: DefenseTemplate): Promise<void>;
  deleteDefense(defenseId: string): Promise<void>;
  listTemplates(): Promise<PlayTemplate[]>;
  saveTemplate(template: PlayTemplate): Promise<void>;
  deleteTemplate(templateId: string): Promise<void>;
  listInstalls(): Promise<InstallManifest[]>;
  saveInstall(install: InstallManifest): Promise<void>;
  deleteInstall(installId: string): Promise<void>;
  listPlaybooks(): Promise<PlaybookPlan[]>;
  savePlaybook(playbook: PlaybookPlan): Promise<void>;
  deletePlaybook(playbookId: string): Promise<void>;
  saveBrandLogo(fileName: string, blob: Blob): Promise<void>;
  getBrandLogoBlob(fileName: string): Promise<Blob | null>;
  deleteBrandLogo(fileName: string): Promise<void>;
  exportSlidePngs?(
    deckFolderName: string,
    slides: Array<{ fileName: string; blob: Blob }>,
  ): Promise<{ folderPath: string; count: number }>;
}
