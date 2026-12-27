import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SlideRenderer } from '../components/installs/SlideRenderer';
import type { InstallSlide, PlayDocument } from '../types/playbook';
import { createNewPlay } from '../utils/defaults';
import {
  createBrandProfile,
  createConceptIntroSlide,
  createNewInstallManifest,
  createPlayCardSlide,
  createThreeColumnCardsSlide,
  createTripleDiagramNotesSlide,
} from '../utils/installDeck';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

function setNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  nextValue: string,
) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(el, nextValue);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('SlideRenderer inline preview text editing', () => {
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

  function renderSlide(opts: {
    slide: InstallSlide;
    interactive?: boolean;
    onUpdateSlide?: (updated: InstallSlide) => void;
    playsById?: Record<string, PlayDocument>;
  }) {
    const brand = createBrandProfile('Test Barons');
    const manifest = createNewInstallManifest({
      title: 'Week 1 Install',
      teamLevel: 'Varsity',
      brandId: brand.id,
    });
    act(() => {
      root.render(
        React.createElement(SlideRenderer, {
          slide: opts.slide,
          manifest,
          brand,
          playsById: opts.playsById ?? {},
          thumbnails: {},
          slideNumber: 1,
          totalSlides: 1,
          interactive: opts.interactive,
          onUpdateSlide: opts.onUpdateSlide,
        }),
      );
    });
  }

  it('activates inline input, updates live, commits on Enter, and reverts on Escape', () => {
    let currentSlide: InstallSlide = createConceptIntroSlide('Original Title', 'Sub', 'Intro');
    const onUpdateSlide = vi.fn((updated: InstallSlide) => {
      currentSlide = updated;
      renderSlide({ slide: currentSlide, interactive: true, onUpdateSlide });
    });

    renderSlide({ slide: currentSlide, interactive: true, onUpdateSlide });

    const titleField = container.querySelector('[data-editable-field="header-title"]') as HTMLElement;
    expect(titleField).not.toBeNull();

    act(() => {
      titleField.click();
    });

    const input = container.querySelector('input[data-inline-editor="header-title"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(input.value).toBe('Original Title');

    act(() => {
      setNativeValue(input, 'Updated Concept');
    });
    expect(onUpdateSlide).toHaveBeenCalled();
    expect((currentSlide as { title: string }).title).toBe('Updated Concept');

    // Escape should revert back to initial value at edit start ('Original Title')
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect((currentSlide as { title: string }).title).toBe('Original Title');
    expect(container.querySelector('input[data-inline-editor="header-title"]')).toBeNull();

    // Re-open, type, and commit with Enter
    act(() => {
      (container.querySelector('[data-editable-field="header-title"]') as HTMLElement).click();
    });
    const input2 = container.querySelector('input[data-inline-editor="header-title"]') as HTMLInputElement;
    act(() => {
      setNativeValue(input2, 'Committed Title');
      input2.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect((currentSlide as { title: string }).title).toBe('Committed Title');
    expect(container.querySelector('input[data-inline-editor="header-title"]')).toBeNull();
  });

  it('edits multiline 3-column card body via textarea', () => {
    let currentSlide: InstallSlide = createThreeColumnCardsSlide();
    const onUpdateSlide = vi.fn((updated: InstallSlide) => {
      currentSlide = updated;
      renderSlide({ slide: currentSlide, interactive: true, onUpdateSlide });
    });

    renderSlide({ slide: currentSlide, interactive: true, onUpdateSlide });
    const bodyEl = container.querySelector('[data-editable-field="3col-body-1"]') as HTMLElement;
    expect(bodyEl).not.toBeNull();

    act(() => {
      bodyEl.click();
    });
    const textarea = container.querySelector(
      'textarea[data-inline-editor="3col-body-1"]',
    ) as HTMLTextAreaElement;
    expect(textarea).not.toBeNull();

    act(() => {
      setNativeValue(textarea, 'New rule one\nNew rule two');
    });
    if (currentSlide.type === 'three-column-cards') {
      expect(currentSlide.columns[1].body).toBe('New rule one\nNew rule two');
    } else {
      throw new Error('Expected three-column-cards slide');
    }
  });

  it('writes play-card title edits to titleOverride without mutating Master Play', () => {
    const play = createNewPlay();
    play.metadata.name = 'Master Mesh';
    let currentSlide: InstallSlide = createPlayCardSlide(play.id);
    const onUpdateSlide = vi.fn((updated: InstallSlide) => {
      currentSlide = updated;
      renderSlide({
        slide: currentSlide,
        interactive: true,
        onUpdateSlide,
        playsById: { [play.id]: play },
      });
    });

    renderSlide({
      slide: currentSlide,
      interactive: true,
      onUpdateSlide,
      playsById: { [play.id]: play },
    });

    const titleEl = container.querySelector('[data-editable-field="header-title"]') as HTMLElement;
    act(() => {
      titleEl.click();
    });
    const input = container.querySelector('input[data-inline-editor="header-title"]') as HTMLInputElement;
    expect(input.value).toBe('Master Mesh');

    act(() => {
      setNativeValue(input, 'Mesh (Install Alias)');
    });
    expect(play.metadata.name).toBe('Master Mesh');
    if (currentSlide.type === 'play-card') {
      expect(currentSlide.titleOverride).toBe('Mesh (Install Alias)');
    } else {
      throw new Error('Expected play-card slide');
    }
  });

  it('keeps slide read-only when interactive is false', () => {
    const onUpdateSlide = vi.fn();
    renderSlide({
      slide: createConceptIntroSlide('Read Only Slide'),
      interactive: false,
      onUpdateSlide,
    });
    expect(container.querySelector('[data-editable-field="header-title"]')).toBeNull();
    expect(container.querySelector('input')).toBeNull();
    expect(onUpdateSlide).not.toHaveBeenCalled();
  });

  it('renders triple-diagram-notes with 3 slots and commits inline title/tip edits', () => {
    const p1 = createNewPlay();
    p1.metadata.name = 'Base Look';
    const p2 = createNewPlay();
    p2.metadata.name = 'Motion Tag';
    const p3 = createNewPlay();
    p3.metadata.name = 'Red Zone Check';

    let currentSlide: InstallSlide = createTripleDiagramNotesSlide(
      p1.id,
      p2.id,
      p3.id,
      'Mesh Series',
    );

    const onUpdateSlide = vi.fn((next: InstallSlide) => {
      currentSlide = next;
      renderSlide({
        slide: currentSlide,
        interactive: true,
        onUpdateSlide,
        playsById: { [p1.id]: p1, [p2.id]: p2, [p3.id]: p3 },
      });
    });

    renderSlide({
      slide: currentSlide,
      interactive: true,
      onUpdateSlide,
      playsById: { [p1.id]: p1, [p2.id]: p2, [p3.id]: p3 },
    });

    expect(container.textContent).toContain('Base Look');
    expect(container.textContent).toContain('Motion Tag');
    expect(container.textContent).toContain('Red Zone Check');

    // Inline edit slot 2 title override
    const slot2Title = container.querySelector('[data-editable-field="triple-1-title"]') as HTMLElement;
    expect(slot2Title).not.toBeNull();
    act(() => {
      slot2Title.click();
    });
    const titleInput = container.querySelector('input[data-inline-editor="triple-1-title"]') as HTMLInputElement;
    act(() => {
      setNativeValue(titleInput, 'Jet Motion Mesh');
    });

    // Inline edit coach tip box
    const tipEl = container.querySelector('[data-editable-field="triple-highlight-box"]') as HTMLElement;
    expect(tipEl).not.toBeNull();
    act(() => {
      tipEl.click();
    });
    const tipInput = container.querySelector('textarea[data-inline-editor="triple-highlight-box"]') as HTMLTextAreaElement;
    act(() => {
      setNativeValue(tipInput, 'Alert blitz side vs 6-man pressure');
    });

    if (currentSlide.type === 'triple-diagram-notes') {
      expect(currentSlide.slots[1].titleOverride).toBe('Jet Motion Mesh');
      expect(currentSlide.highlightBox).toBe('Alert blitz side vs 6-man pressure');
    } else {
      throw new Error('Expected triple-diagram-notes slide');
    }
    expect(p2.metadata.name).toBe('Motion Tag');
  });
});
