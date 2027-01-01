import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MasterLibraryView } from '../components/library/MasterLibraryView';
import type { PlayDocument } from '../types/playbook';
import { createNewPlay, resolveFilterOptions } from '../utils/defaults';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

function makePlay(id: string, name: string): PlayDocument {
  const play = createNewPlay();
  play.id = id;
  play.metadata.name = name;
  play.metadata.formationName = '3x2 Spread';
  play.metadata.playCategory = 'Pass';
  return play;
}

describe('Play favorites and Favorites Only filter in MasterLibraryView', () => {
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

  it('toggles favorites, filters to favorites only, clears filter, and works on Master plays in Coach View', () => {
    const plays = [
      makePlay('p1', '64 Stick'),
      makePlay('p2', 'Four Verticals'),
      makePlay('p3', 'Mesh Shallow'),
    ];
    let favIds = new Set<string>();
    const onToggleFavoritePlay = vi.fn((playId: string) => {
      const next = new Set(favIds);
      if (next.has(playId)) next.delete(playId);
      else next.add(playId);
      favIds = next;
      renderView();
    });

    const renderView = (opts?: { isCoachView?: boolean }) => {
      act(() => {
        root.render(
          React.createElement(MasterLibraryView, {
            plays,
            thumbnails: {},
            installs: [],
            filterOptions: resolveFilterOptions(null),
            isCoachView: opts?.isCoachView ?? true,
            masterPlayIds: new Set(['p1', 'p2', 'p3']),
            favoritePlayIds: favIds,
            onToggleFavoritePlay,
            onSaveFilterOptions: async () => undefined,
            onNewPlay: () => undefined,
            onOpenEditor: () => undefined,
            onDuplicatePlay: async () => undefined,
            onFlipCopyPlay: async () => undefined,
            onDeletePlay: async () => undefined,
            onAddPlaysToInstall: async () => null,
            onOpenInstall: () => undefined,
          }),
        );
      });
    };

    renderView({ isCoachView: true });

    // Favorite a Master play while in read-only Coach View
    const starBtn = container.querySelector('#btn-favorite-play-p2') as HTMLButtonElement;
    expect(starBtn).not.toBeNull();
    expect(starBtn.getAttribute('aria-pressed')).toBe('false');

    act(() => {
      starBtn.click();
    });

    expect(onToggleFavoritePlay).toHaveBeenCalledWith('p2');
    const updatedStarBtn = container.querySelector('#btn-favorite-play-p2') as HTMLButtonElement;
    expect(updatedStarBtn.getAttribute('aria-pressed')).toBe('true');

    const favFilterCount = container.querySelector('[data-testid="favorite-filter-count"]');
    expect(favFilterCount?.textContent).toBe('1');

    // Toggle Favorites Only filter on
    const favFilterBtn = container.querySelector('#btn-filter-favorites') as HTMLButtonElement;
    expect(favFilterBtn).not.toBeNull();
    act(() => {
      favFilterBtn.click();
    });

    expect(favFilterBtn.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('[data-testid="play-card-p1"]')).toBeNull();
    expect(container.querySelector('[data-testid="play-card-p2"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="play-card-p3"]')).toBeNull();
    expect(container.querySelector('[data-testid="active-filter-count"]')?.textContent).toBe('1');

    // Clear all filters restores all 3 plays
    const clearBtn = container.querySelector('#btn-clear-all-filters') as HTMLButtonElement;
    expect(clearBtn).not.toBeNull();
    act(() => {
      clearBtn.click();
    });

    expect(container.querySelector('[data-testid="play-card-p1"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="play-card-p2"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="play-card-p3"]')).not.toBeNull();
  });

  it('shows a helpful empty state when Favorites Only is active with no favorites', () => {
    const plays = [makePlay('p1', '64 Stick')];

    act(() => {
      root.render(
        React.createElement(MasterLibraryView, {
          plays,
          thumbnails: {},
          installs: [],
          filterOptions: resolveFilterOptions(null),
          favoritePlayIds: new Set<string>(),
          onToggleFavoritePlay: () => undefined,
          onSaveFilterOptions: async () => undefined,
          onNewPlay: () => undefined,
          onOpenEditor: () => undefined,
          onDuplicatePlay: async () => undefined,
          onFlipCopyPlay: async () => undefined,
          onDeletePlay: async () => undefined,
          onAddPlaysToInstall: async () => null,
          onOpenInstall: () => undefined,
        }),
      );
    });

    const favFilterBtn = container.querySelector('#btn-filter-favorites') as HTMLButtonElement;
    act(() => {
      favFilterBtn.click();
    });

    expect(container.textContent).toContain('No favorite plays yet.');
  });
});
