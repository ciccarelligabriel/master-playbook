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
  formationTags?: string[];
  category?: PlayDocument['metadata']['playCategory'];
  conceptTags?: string[];
  motionType?: PlayDocument['metadata']['motionType'];
}): PlayDocument {
  const play = createNewPlay();
  play.id = opts.id;
  play.metadata.name = opts.name;
  play.metadata.formationName = opts.formationName;
  play.metadata.formationTags = opts.formationTags ?? [];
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

    // Verify slide template badges render in Matrix column headers
    const matrixBadges = Array.from(
      table!.querySelectorAll('[data-testid="matrix-col-slide-badge"]'),
    ).map((el) => el.textContent);
    expect(matrixBadges.some((t) => t?.includes('2-Play Compare'))).toBe(true);
    expect(matrixBadges.some((t) => t?.includes('1-Play Card'))).toBe(true);

    // Clicking Preview Slide directly from a Matrix column header opens the modal
    const matrixPreviewBtn = table!.querySelector(
      'button[aria-label="Preview slide for Stretch"]',
    ) as HTMLButtonElement;
    expect(matrixPreviewBtn).not.toBeNull();
    await act(async () => {
      matrixPreviewBtn.click();
    });
    const previewDialog = container.querySelector(
      '[role="dialog"][aria-label="Slide preview for Stretch"]',
    );
    expect(previewDialog).not.toBeNull();
    expect(previewDialog!.textContent).toContain('play-comparison');
  });

  it('constrains group picker to selected slide template, splits a 5-play group, and previews slides', async () => {
    const config = createDefaultConfig();
    const plays: PlayDocument[] = [
      'Trips',
      'Twins',
      'Bunch',
      'Ace',
      'Pistol',
    ].map((fmt, idx) =>
      makeSamplePlay({
        id: `p-${idx + 1}`,
        name: `${fmt} Stretch`,
        formationName: fmt,
        conceptTags: ['Stretch'],
      }),
    );

    const plan: PlaybookPlan = createNewPlaybookPlan({
      title: 'Unified Templates Playbook',
      starterPreset: 'single-bucket',
    });
    plan.phases[0].sections = [
      {
        id: 'sec-stretch',
        name: 'Stretch',
        playIds: plays.map((p) => p.id),
      },
    ];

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

    const openBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Open Playbook'),
    );
    await act(async () => {
      openBtn!.click();
    });

    // 5 plays in auto mode shows split badge and Split button
    const badge = container.querySelector('[data-testid="group-slide-plan-badge"]');
    expect(badge?.textContent).toContain('3 + 2');

    // Change template selector to triple-diagram-notes -> picker enforces 3 max
    const tplSelect = container.querySelector(
      'select[aria-label="Slide template for Stretch"]',
    ) as HTMLSelectElement;
    expect(tplSelect).not.toBeNull();
    await act(async () => {
      tplSelect.value = 'triple-diagram-notes';
      tplSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const addPlaysBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Add Plays'),
    );
    await act(async () => {
      addPlaysBtn!.click();
    });
    const pickerDialog = container.querySelector('[role="dialog"]');
    expect(pickerDialog?.textContent).toContain('3 max');
    const closePickerBtn = container.querySelector(
      'button[aria-label="Close play selector"]',
    ) as HTMLButtonElement;
    await act(async () => {
      closePickerBtn.click();
    });

    // Reset to auto and click Split -> produces 2 slide-sized groups (3 + 2)
    await act(async () => {
      tplSelect.value = 'auto';
      tplSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const splitBtn = container.querySelector(
      'button[aria-label="Split Stretch into slide-sized groups"]',
    ) as HTMLButtonElement;
    expect(splitBtn).not.toBeNull();
    await act(async () => {
      splitBtn.click();
    });

    const groupInputs = Array.from(
      container.querySelectorAll('input[aria-label="Concept group name"]'),
    ) as HTMLInputElement[];
    expect(groupInputs.map((i) => i.value)).toEqual(['Stretch (1/2)', 'Stretch (2/2)']);

    // Preview Slide opens live modal for the 3-play group
    const previewBtn = container.querySelector(
      'button[aria-label="Preview slide for Stretch (1/2)"]',
    ) as HTMLButtonElement;
    expect(previewBtn).not.toBeNull();
    await act(async () => {
      previewBtn.click();
    });
    const previewDialog = container.querySelector(
      '[role="dialog"][aria-label="Slide preview for Stretch (1/2)"]',
    );
    expect(previewDialog).not.toBeNull();
    expect(previewDialog!.textContent).toContain('triple-diagram-notes');
  });

  it('enforces exclusionary compositional formation filtering for King + Bunch vs King-Open across Gather, By Formation, and Matrix', async () => {
    const config = createDefaultConfig();
    const plays: PlayDocument[] = [
      makeSamplePlay({
        id: 'p-king',
        name: 'King Stretch',
        formationName: '3x2 Spread',
        formationTags: ['King'],
        conceptTags: ['Stretch'],
      }),
      makeSamplePlay({
        id: 'p-bunch',
        name: 'Bunch Stretch',
        formationName: '3x2 Spread',
        formationTags: ['Bunch'],
        conceptTags: ['Stretch'],
      }),
      makeSamplePlay({
        id: 'p-kb',
        name: 'King-Bunch Stretch',
        formationName: '3x2 Spread',
        formationTags: ['King', 'Bunch'],
        conceptTags: ['Stretch'],
      }),
      makeSamplePlay({
        id: 'p-ko',
        name: 'King-Open Stretch',
        formationName: '3x2 Spread',
        formationTags: ['King', 'Open'],
        conceptTags: ['Stretch'],
      }),
    ];

    const plan: PlaybookPlan = createNewPlaybookPlan({
      title: 'King & Bunch Playbook',
      selectedFormations: ['King', 'Bunch'],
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

    const openBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Open Playbook'),
    );
    await act(async () => {
      openBtn!.click();
    });

    // Team Formations strip displays auto-included King-Bunch combo pill (and NOT King-Open)
    const comboPills = Array.from(
      container.querySelectorAll('[data-testid="unlocked-combo-pill"]'),
    ).map((el) => el.textContent);
    expect(comboPills).toEqual(['King-Bunch']);

    // Open Gather Concepts and select Stretch
    const gatherBtn = container.querySelector('#btn-gather-concepts') as HTMLButtonElement;
    await act(async () => {
      gatherBtn.click();
    });
    const dialog = container.querySelector('[role="dialog"]');
    expect(dialog!.textContent).toContain('Auto-included combos:');
    expect(dialog!.textContent).toContain('King-Bunch');
    expect(dialog!.textContent).not.toContain('King-Open Stretch');

    const stretchChip = Array.from(dialog!.querySelectorAll('button')).find((b) =>
      b.textContent?.startsWith('Stretch'),
    );
    await act(async () => {
      stretchChip!.click();
    });
    expect(dialog!.textContent).toContain('King Stretch');
    expect(dialog!.textContent).toContain('Bunch Stretch');
    expect(dialog!.textContent).toContain('King-Bunch Stretch');
    expect(dialog!.textContent).not.toContain('King-Open Stretch');

    const confirmBtn = container.querySelector(
      '#btn-confirm-gather-concepts',
    ) as HTMLButtonElement;
    expect(confirmBtn.textContent).toContain('Gather 3 Plays');
    await act(async () => {
      confirmBtn.click();
    });

    // By Formation view shows 3 distinct groups (King, Bunch, King-Bunch with Combo badge)
    const byFormationBtn = container.querySelector(
      '#btn-bucket-view-formations',
    ) as HTMLButtonElement;
    await act(async () => {
      byFormationBtn.click();
    });
    const formationList = container.querySelector('[data-testid="bucket-by-formation-list"]');
    expect(formationList!.textContent).toContain('King');
    expect(formationList!.textContent).toContain('Bunch');
    expect(formationList!.textContent).toContain('King-Bunch');
    expect(formationList!.textContent).toContain('Combo');

    // Matrix view shows 3 distinct rows with Combo badge on King-Bunch
    const matrixBtn = container.querySelector(
      '#btn-view-formation-matrix',
    ) as HTMLButtonElement;
    await act(async () => {
      matrixBtn.click();
    });
    const table = container.querySelector('[data-testid="formation-concept-matrix-table"]');
    const rowHeaders = Array.from(table!.querySelectorAll('tbody th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(rowHeaders).toHaveLength(3);
    expect(rowHeaders[0]).toContain('King');
    expect(rowHeaders[1]).toContain('Bunch');
    expect(rowHeaders[2]).toContain('King-Bunch');
    expect(table!.querySelector('[data-testid="matrix-row-combo-badge"]')).not.toBeNull();
  });
});
