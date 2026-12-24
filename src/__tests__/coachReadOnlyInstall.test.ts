import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstallsView } from '../components/installs/InstallsView';
import type { InstallManifest } from '../types/playbook';
import { createDefaultConfig, resolveFilterOptions } from '../utils/defaults';
import { createNewInstallManifest } from '../utils/installDeck';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe('InstallsView read-only Master install in Coach View', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('hides edit controls, keeps export enabled, and duplicates Master install into a local copy', async () => {
    const config = createDefaultConfig();
    const filterOptions = resolveFilterOptions(config);
    const masterInstall = createNewInstallManifest({
      title: 'Master Week 1 Install',
      teamLevel: 'Varsity',
      brandId: config.activeBrandId,
      includeCover: true,
    });
    masterInstall.id = 'master-inst-1';

    const duplicated: InstallManifest = {
      ...structuredClone(masterInstall),
      id: 'local-copy-inst-1',
      title: 'Master Week 1 Install (Local Copy)',
    };

    const onDuplicateInstall = vi.fn(async () => duplicated);
    const onSelectInstallId = vi.fn();
    const onSaveInstall = vi.fn(async (m: InstallManifest) => m);
    const onDeleteInstall = vi.fn(async () => undefined);

    await act(async () => {
      root.render(
        React.createElement(InstallsView, {
          installs: [masterInstall],
          selectedInstallId: masterInstall.id,
          onSelectInstallId,
          plays: [],
          thumbnails: {},
          config,
          brandLogos: {},
          filterOptions,
          onSaveFilterOptions: async () => undefined,
          onSaveInstall,
          onCreateInstall: async () => masterInstall,
          onDuplicateInstall,
          onDeleteInstall,
          onSwitchBrand: async () => undefined,
          onOpenBrandsModal: () => undefined,
          onOpenPlayInEditor: () => undefined,
          isCoachView: true,
          masterInstallIds: new Set([masterInstall.id]),
          masterBrands: config.brands,
          hasLocalWorkspaceFolder: false,
          onExportSlidePngs: async () => ({
            mode: 'download' as const,
            count: 1,
            targetLabel: 'downloads',
          }),
          onOpenGoogleSettings: () => undefined,
          onNotify: () => undefined,
        }),
      );
    });

    // Read-only assertions
    expect(container.querySelector('#btn-save-install')).toBeNull();
    expect(container.querySelector('#btn-delete-install')).toBeNull();
    expect(container.querySelector('#btn-add-slide-cover')).toBeNull();
    expect(container.querySelector('#input-install-title')).toBeNull();
    expect(
      container.querySelector('[data-testid="banner-readonly-master-install"]'),
    ).not.toBeNull();

    const exportPdfBtn = container.querySelector('#btn-export-pdf') as HTMLButtonElement | null;
    expect(exportPdfBtn).not.toBeNull();
    expect(exportPdfBtn?.disabled).toBe(false);

    const dupBtn = container.querySelector(
      '#btn-duplicate-master-install',
    ) as HTMLButtonElement | null;
    expect(dupBtn).not.toBeNull();

    await act(async () => {
      dupBtn!.click();
    });

    expect(onDuplicateInstall).toHaveBeenCalledTimes(1);
    expect(onDuplicateInstall).toHaveBeenCalledWith(masterInstall.id);
    expect(onSelectInstallId).toHaveBeenCalledWith(duplicated.id);
    expect(onSaveInstall).not.toHaveBeenCalled();
    expect(onDeleteInstall).not.toHaveBeenCalled();
  });
});
