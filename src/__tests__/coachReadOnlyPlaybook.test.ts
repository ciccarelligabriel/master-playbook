import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaybookBuilderView } from '../components/playbooks/PlaybookBuilderView';
import type { PlaybookPlan } from '../types/playbook';
import { createDefaultConfig, createNewPlay } from '../utils/defaults';
import { createNewPlaybookPlan } from '../utils/playbookBuilder';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

describe('PlaybookBuilderView read-only Master playbook in Coach View', () => {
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

  it('shows Master badge, hides edit controls, keeps PDF export enabled, and duplicates to an editable local copy', async () => {
    const config = createDefaultConfig();
    const masterPlay = createNewPlay();
    masterPlay.id = 'master-play-1';
    masterPlay.metadata.name = 'Trips Stretch';
    masterPlay.metadata.formationName = 'Trips';

    const masterPlaybook = createNewPlaybookPlan({
      title: '2026 Master Offensive Plan',
      season: '2026 Fall',
      teamLevel: 'Varsity',
      brandId: config.activeBrandId,
      phaseCount: 2,
    });
    masterPlaybook.id = 'master-pb-1';
    masterPlaybook.phases[0].sections[0].playIds = [masterPlay.id];
    masterPlaybook.phases[0].sections[0].slideTemplate = 'diagram-notes';

    const duplicated: PlaybookPlan = {
      ...structuredClone(masterPlaybook),
      id: 'local-copy-pb-1',
      title: '2026 Master Offensive Plan (Local Copy)',
    };

    let playbooksList: PlaybookPlan[] = [masterPlaybook];
    const onSavePlaybook = vi.fn(async (plan: PlaybookPlan) => plan);
    const onDeletePlaybook = vi.fn(async () => undefined);
    const onDuplicatePlaybook = vi.fn(async () => {
      playbooksList = [duplicated, masterPlaybook];
      return duplicated;
    });

    const renderView = async () => {
      await act(async () => {
        root.render(
          React.createElement(PlaybookBuilderView, {
            playbooks: playbooksList,
            plays: [masterPlay],
            thumbnails: {},
            installs: [],
            config,
            brandLogos: {},
            onSavePlaybook,
            onCreatePlaybook: async () => masterPlaybook,
            onDuplicatePlaybook,
            onDeletePlaybook,
            onSaveInstall: async (m) => m,
            onOpenInstall: () => undefined,
            onOpenPlayInEditor: () => undefined,
            isCoachView: true,
            masterPlaybookIds: new Set([masterPlaybook.id]),
            masterBrands: config.brands,
            hasLocalWorkspaceFolder: false,
            onNotify: () => undefined,
          }),
        );
      });
    };

    await renderView();

    // Library card assertions
    expect(container.textContent).toContain('Master');
    expect(container.textContent).toContain('View Playbook');
    expect(container.querySelector(`button[aria-label="Delete ${masterPlaybook.title}"]`)).toBeNull();

    // Open the Master playbook in read-only mode
    const viewBtn = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('View Playbook'),
    );
    expect(viewBtn).toBeDefined();

    await act(async () => {
      viewBtn!.click();
    });

    expect(container.querySelector('#btn-save-playbook')).toBeNull();
    expect(container.querySelector('#btn-add-playbook-phase')).toBeNull();
    expect(container.querySelector('#btn-gather-concepts')).toBeNull();
    expect(container.querySelector('select[aria-label^="Slide template for "]')).toBeNull();
    expect(container.querySelector('button[aria-label*="into slide-sized groups"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Preview slide for Formations"]')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="banner-readonly-master-playbook"]'),
    ).not.toBeNull();

    const schedulePdfBtn = container.querySelector(
      '#btn-export-playbook-schedule-pdf',
    ) as HTMLButtonElement | null;
    const fullPdfBtn = container.querySelector(
      '#btn-export-playbook-full-pdf',
    ) as HTMLButtonElement | null;
    expect(schedulePdfBtn).not.toBeNull();
    expect(schedulePdfBtn?.disabled).toBe(false);
    expect(fullPdfBtn).not.toBeNull();
    expect(fullPdfBtn?.disabled).toBe(false);

    const dupBtn = container.querySelector(
      '#btn-duplicate-master-playbook',
    ) as HTMLButtonElement | null;
    expect(dupBtn).not.toBeNull();

    await act(async () => {
      dupBtn!.click();
    });

    expect(onDuplicatePlaybook).toHaveBeenCalledTimes(1);
    expect(onDuplicatePlaybook).toHaveBeenCalledWith(masterPlaybook.id);

    // Re-render with updated list containing the duplicated copy
    await renderView();

    expect(container.querySelector('#btn-save-playbook')).not.toBeNull();
    expect(container.querySelector('#btn-add-playbook-phase')).not.toBeNull();
    expect(container.querySelector('#btn-gather-concepts')).not.toBeNull();
    expect(
      container.querySelector('[data-testid="banner-readonly-master-playbook"]'),
    ).toBeNull();
    expect(onSavePlaybook).not.toHaveBeenCalled();
    expect(onDeletePlaybook).not.toHaveBeenCalled();
  });
});
