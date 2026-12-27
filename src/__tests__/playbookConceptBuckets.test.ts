import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaybookBuilderView } from '../components/playbooks/PlaybookBuilderView';
import type { PlayDocument, PlaybookPlan } from '../types/playbook';
import { createDefaultConfig, createNewPlay } from '../utils/defaults';
import { createNewPlaybookPlan } from '../utils/playbookBuilder';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

function makeSamplePlay(opts: {
  id: string;
  name: string;
  formationName: string;
  category?: PlayDocument['metadata']['playCategory'];
  conceptTags?: string[];
  motionType?: PlayDocument['metadata']['motionType'];
}): PlayDocument {
  const play = createNewPlay();
  play.id = opts.id;
  play.metadata.name = opts.name;
  play.metadata.formationName = opts.formationName;
  play.metadata.playCategory = opts.category ?? 'Run';
  play.metadata.conceptTags = opts.conceptTags ?? [];
  if (opts.motionType) play.metadata.motionType = opts.motionType;
  return play;
}

describe('PlaybookBuilderView Concept Buckets & Gather workflow', () => {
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

  it('gathers Stretch, Jet, and Toss variations across selected formations and renders By Formation and Matrix views', async () => {
    const config = createDefaultConfig();
    const plays: PlayDocument[] = [
      makeSamplePlay({
        id: 'p-trips-stretch',
        name: 'Trips Stretch',
        formationName: 'Trips',
        conceptTags: ['Stretch'],
      }),
      makeSamplePlay({
        id: 'p-twins-stretch',
        name: 'Twins Stretch',
        formationName: 'Twins',
        conceptTags: ['Stretch'],
      }),
      makeSamplePlay({
        id: 'p-trips-jet',
        name: 'Trips Jet',
        formationName: 'Trips',
        category: 'Motion',
        motionType: 'Jet',
        conceptTags: ['Jet'],
      }),
      makeSamplePlay({
        id: 'p-bunch-toss',
        name: 'Bunch Toss',
        formationName: 'Bunch',
        conceptTags: ['Toss'],
      }),
      makeSamplePlay({
        id: 'p-empty-stretch',
        name: 'Empty Stretch',
        formationName: 'Empty',
        conceptTags: ['Stretch'],
      }),
      makeSamplePlay({
        id: 'p-trips-stick',
        name: 'Trips Stick',
        formationName: 'Trips',
        category: 'Pass',
        conceptTags: ['Stick'],
      }),
    ];

    const plan: PlaybookPlan = createNewPlaybookPlan({
      title: '2026 Concept Playbook',
      selectedFormations: ['Trips', 'Twins', 'Bunch'],
      starterPreset: 'empty',
    });

    await act(async () => {
      root.render(
        React.createElement(PlaybookBuilderView, {
          playbooks: [plan],
          plays,
          thumbnails: {},
          installs: [],
          config,
          brandLogos: {},
          onSavePlaybook: vi.fn(async (p: PlaybookPlan) => p),
          onCreatePlaybook: vi.fn(async () => plan),
          onDuplicatePlaybook: vi.fn(async () => null),
          onDeletePlaybook: vi.fn(async () => undefined),
          onSaveInstall: vi.fn(async (m) => m),
          onOpenInstall: () => undefined,
          onOpenPlayInEditor: () => undefined,
          onNotify: () => undefined,
        }),
      );
    });

    // Open the playbook
    const openBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Open Playbook'),
    );
    expect(openBtn).toBeDefined();
    await act(async () => {
      openBtn!.click();
    });

    // Open Gather Concepts modal
    const gatherBtn = container.querySelector('#btn-gather-concepts') as HTMLButtonElement;
    expect(gatherBtn).not.toBeNull();
    await act(async () => {
      gatherBtn.click();
    });

    // Select Stretch, Jet, and Toss chips in the modal
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();

    const clickConceptChip = async (label: string) => {
      const chip = Array.from(dialog!.querySelectorAll('button')).find((b) =>
        b.textContent?.startsWith(label),
      );
      expect(chip).toBeDefined();
      await act(async () => {
        chip!.click();
      });
    };

    await clickConceptChip('Stretch');
    await clickConceptChip('Jet');
    await clickConceptChip('Toss');

    // Preview excludes Empty Stretch and Trips Stick
    expect(dialog!.textContent).toContain('Trips Stretch');
    expect(dialog!.textContent).toContain('Twins Stretch');
    expect(dialog!.textContent).toContain('Trips Jet');
    expect(dialog!.textContent).toContain('Bunch Toss');
    expect(dialog!.textContent).not.toContain('Empty Stretch');
    expect(dialog!.textContent).not.toContain('Trips Stick');

    // Confirm gather into combined bucket
    const confirmBtn = container.querySelector(
      '#btn-confirm-gather-concepts',
    ) as HTMLButtonElement;
    expect(confirmBtn).not.toBeNull();
    expect(confirmBtn.textContent).toContain('Gather 4 Plays');

    await act(async () => {
      confirmBtn.click();
    });

    // Modal closed, bucket displays all 3 concept groups
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain('Stretch / Jet / Toss');
    expect(container.textContent).toContain('Trips Stretch');
    expect(container.textContent).toContain('Trips Jet');
    expect(container.textContent).toContain('Bunch Toss');

    // Switch to By Formation view inside the bucket
    const byFormationBtn = container.querySelector(
      '#btn-bucket-view-formations',
    ) as HTMLButtonElement;
    expect(byFormationBtn).not.toBeNull();
    await act(async () => {
      byFormationBtn.click();
    });

    const formationList = container.querySelector('[data-testid="bucket-by-formation-list"]');
    expect(formationList).not.toBeNull();
    expect(formationList!.textContent).toContain('Trips');
    expect(formationList!.textContent).toContain('Twins');
    expect(formationList!.textContent).toContain('Bunch');

    // Switch to Formation x Concept Matrix view
    const matrixBtn = container.querySelector(
      '#btn-view-formation-matrix',
    ) as HTMLButtonElement;
    expect(matrixBtn).not.toBeNull();
    await act(async () => {
      matrixBtn.click();
    });

    const table = container.querySelector('[data-testid="formation-concept-matrix-table"]');
    expect(table).not.toBeNull();
    const headerText = table!.querySelector('thead')?.textContent ?? '';
    expect(headerText).toContain('Stretch');
    expect(headerText).toContain('Jet');
    expect(headerText).toContain('Toss');
    const bodyText = table!.querySelector('tbody')?.textContent ?? '';
    expect(bodyText).toContain('Trips');
    expect(bodyText).toContain('Twins');
    expect(bodyText).toContain('Bunch');
    expect(bodyText).toContain('Trips Stretch');
    expect(bodyText).toContain('Trips Jet');
    expect(bodyText).toContain('Bunch Toss');
  });
});
