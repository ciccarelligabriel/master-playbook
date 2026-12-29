import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MetadataDrawer } from '../components/editor/MetadataDrawer';
import { MasterLibraryView } from '../components/library/MasterLibraryView';
import type { FormationTemplate } from '../types/playbook';
import { createNewPlay, createDefaultFilterOptions } from '../utils/defaults';
import { extractFormationTemplateFromPlay } from '../utils/formations';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

function makeFormation(id: string, name: string, tags: string[], strength: string): FormationTemplate {
  const base = createNewPlay();
  return extractFormationTemplateFromPlay(base, {
    id,
    name,
    formationTags: tags,
    personnel: '11P',
    routeStructure: '3x1',
    strength,
    direction: 'Right',
  });
}

describe('Saved Formations Library & Decluttered MetadataDrawer UI', () => {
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

  it('renders Saved Formations tab with SVG previews, Master read-only guards, and + New Play action', async () => {
    const masterFm = makeFormation('fm-master', 'King-Bunch Right', ['King', 'Bunch'], 'Rip');
    const localFm = makeFormation('fm-local', 'Trips Open Left', ['Trips', 'Open'], 'Liz');
    const onNewPlayFromFormation = vi.fn();
    const onDuplicateFormation = vi.fn(async () => undefined);

    await act(async () => {
      root.render(
        React.createElement(MasterLibraryView, {
          plays: [],
          formations: [masterFm, localFm],
          thumbnails: {},
          installs: [],
          filterOptions: createDefaultFilterOptions(),
          isCoachView: true,
          masterFormationIds: new Set(['fm-master']),
          onSaveFilterOptions: async () => undefined,
          onNewPlay: () => undefined,
          onOpenEditor: () => undefined,
          onDuplicatePlay: async () => undefined,
          onFlipCopyPlay: async () => undefined,
          onDeletePlay: async () => undefined,
          onNewFormation: () => undefined,
          onNewPlayFromFormation,
          onEditFormation: () => undefined,
          onDuplicateFormation,
          onDeleteFormation: async () => undefined,
          onAddPlaysToInstall: async () => null,
          onOpenInstall: () => undefined,
        }),
      );
    });

    const tabBtn = container.querySelector('#tab-library-formations') as HTMLButtonElement;
    expect(tabBtn).not.toBeNull();
    await act(async () => {
      tabBtn.click();
    });

    const masterCard = container.querySelector('[data-testid="formation-card-fm-master"]');
    const localCard = container.querySelector('[data-testid="formation-card-fm-local"]');
    expect(masterCard).not.toBeNull();
    expect(localCard).not.toBeNull();

    // SVG alignment previews rendered
    expect(masterCard!.querySelector('svg')).not.toBeNull();
    expect(masterCard!.textContent).toContain('Master');
    expect(masterCard!.textContent).toContain('King');
    expect(masterCard!.textContent).toContain('Bunch');
    expect(masterCard!.textContent).toContain('11P');
    expect(masterCard!.textContent).toContain('Rip');

    // Master formation hides Edit & Delete in Coach View, shows Duplicate & New Play
    expect(masterCard!.querySelector('button[aria-label="Edit King-Bunch Right"]')).toBeNull();
    expect(masterCard!.querySelector('button[aria-label="Delete King-Bunch Right"]')).toBeNull();
    expect(localCard!.querySelector('button[aria-label="Edit Trips Open Left"]')).not.toBeNull();
    expect(localCard!.querySelector('button[aria-label="Delete Trips Open Left"]')).not.toBeNull();

    // Clicking New Play calls onNewPlayFromFormation
    const newPlayBtn = masterCard!.querySelector(
      'button[aria-label="New play from King-Bunch Right"]',
    ) as HTMLButtonElement;
    await act(async () => {
      newPlayBtn.click();
    });
    expect(onNewPlayFromFormation).toHaveBeenCalledWith(masterFm);
  });

  it('declutters MetadataDrawer with a single Saved Formation selector and collapsible overrides', async () => {
    const play = createNewPlay();
    const formation = makeFormation('fm-1', 'King-Bunch Right', ['King', 'Bunch'], 'Rip');
    const onApplySavedFormation = vi.fn();

    await act(async () => {
      root.render(
        React.createElement(MetadataDrawer, {
          metadata: play.metadata,
          offense: play.canvas.offense,
          filterOptions: createDefaultFilterOptions(),
          savedFormations: [formation],
          onApplySavedFormation,
          onSaveFilterOptions: async () => undefined,
          onChange: () => undefined,
        }),
      );
    });

    // Unified Saved Formation selector and summary pills visible
    const select = container.querySelector('#meta-saved-formation') as HTMLSelectElement;
    expect(select).not.toBeNull();
    expect(container.querySelector('[data-testid="formation-autotag-pills"]')).not.toBeNull();

    // Manual redundant formation inputs hidden by default
    expect(container.querySelector('#meta-formation')).toBeNull();
    expect(container.querySelector('#meta-personnel')).toBeNull();
    expect(container.querySelector('#meta-direction')).toBeNull();

    // Selecting saved formation fires onApplySavedFormation
    await act(async () => {
      select.value = 'fm-1';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(onApplySavedFormation).toHaveBeenCalledWith(formation);

    // Expanding Customize / Override reveals manual inputs
    const toggleBtn = container.querySelector(
      '#btn-toggle-formation-overrides',
    ) as HTMLButtonElement;
    await act(async () => {
      toggleBtn.click();
    });
    expect(container.querySelector('#meta-formation')).not.toBeNull();
    expect(container.querySelector('#meta-personnel')).not.toBeNull();
    expect(container.querySelector('#meta-direction')).not.toBeNull();
  });
});
