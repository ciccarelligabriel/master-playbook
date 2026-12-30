import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SlideInspector } from '../components/installs/SlideInspector';
import { SlideRenderer } from '../components/installs/SlideRenderer';
import type { InstallSlide } from '../types/playbook';
import {
  createAgendaChecklistSlide,
  createBrandProfile,
  createConceptIntroSlide,
  createDiagramNotesSlide,
  createNewInstallManifest,
  createTableSlide,
  createTwoColumnNotesSlide,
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

describe('Table slide template and uncapped text/list rendering', () => {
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
          playsById: {},
          thumbnails: {},
          slideNumber: 1,
          totalSlides: 1,
          interactive: opts.interactive,
          onUpdateSlide: opts.onUpdateSlide,
        }),
      );
    });
  }

  function renderInspector(opts: {
    slide: InstallSlide;
    onUpdateSlide: (updated: InstallSlide) => void;
  }) {
    act(() => {
      root.render(
        React.createElement(SlideInspector, {
          slide: opts.slide,
          plays: [],
          onUpdateSlide: opts.onUpdateSlide,
          onOpenPlayInEditor: () => undefined,
        }),
      );
    });
  }

  it('renders a 5x6 table slide and commits inline header and cell edits', () => {
    const headers = ['H1', 'H2', 'H3', 'H4', 'H5'];
    const rows = Array.from({ length: 6 }, (_, r) =>
      Array.from({ length: 5 }, (_, c) => `Cell-${r + 1}-${c + 1}`),
    );
    let currentSlide: InstallSlide = createTableSlide({
      title: 'Coverage Matrix',
      subtitle: 'Reads & Answers',
      headers,
      rows,
    });
    const onUpdateSlide = vi.fn((updated: InstallSlide) => {
      currentSlide = updated;
      renderSlide({ slide: currentSlide, interactive: true, onUpdateSlide });
    });

    renderSlide({ slide: currentSlide, interactive: true, onUpdateSlide });

    for (const h of headers) {
      expect(container.textContent).toContain(h);
    }
    for (let r = 1; r <= 6; r += 1) {
      for (let c = 1; c <= 5; c += 1) {
        expect(container.textContent).toContain(`Cell-${r}-${c}`);
      }
    }

    const headerEl = container.querySelector('[data-editable-field="table-header-1"]') as HTMLElement;
    expect(headerEl).not.toBeNull();
    act(() => {
      headerEl.click();
    });
    const headerInput = container.querySelector(
      'input[data-inline-editor="table-header-1"]',
    ) as HTMLInputElement;
    expect(headerInput).not.toBeNull();
    act(() => {
      setNativeValue(headerInput, 'Pre-Snap Key');
      headerInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(currentSlide.type).toBe('table');
    if (currentSlide.type === 'table') {
      expect(currentSlide.headers[1]).toBe('Pre-Snap Key');
    }

    const cellEl = container.querySelector('[data-editable-field="table-cell-4-2"]') as HTMLElement;
    expect(cellEl).not.toBeNull();
    act(() => {
      cellEl.click();
    });
    const cellInput = container.querySelector(
      'textarea[data-inline-editor="table-cell-4-2"]',
    ) as HTMLTextAreaElement;
    expect(cellInput).not.toBeNull();
    act(() => {
      setNativeValue(cellInput, 'Check Hot');
      cellInput.blur();
    });
    if (currentSlide.type === 'table') {
      expect(currentSlide.rows[4][2]).toBe('Check Hot');
    }
  });

  it('resizes table columns and rows via SlideInspector while preserving content', () => {
    let currentSlide: InstallSlide = createTableSlide({
      headers: ['Pos', 'Base', 'Alert'],
      rows: [
        ['QB', 'Read Mike', 'Hot'],
        ['RB', 'Check A', 'Scan'],
      ],
    });
    const onUpdateSlide = vi.fn((updated: InstallSlide) => {
      currentSlide = updated;
      renderInspector({ slide: currentSlide, onUpdateSlide });
    });

    renderInspector({ slide: currentSlide, onUpdateSlide });

    const colsInc = container.querySelector('#btn-table-cols-inc') as HTMLButtonElement;
    const rowsInc = container.querySelector('#btn-table-rows-inc') as HTMLButtonElement;
    expect(colsInc).not.toBeNull();
    expect(rowsInc).not.toBeNull();

    act(() => {
      colsInc.click();
    });
    act(() => {
      rowsInc.click();
    });

    expect(currentSlide.type).toBe('table');
    if (currentSlide.type === 'table') {
      expect(currentSlide.headers.length).toBe(4);
      expect(currentSlide.rows.length).toBe(3);
      expect(currentSlide.headers[0]).toBe('Pos');
      expect(currentSlide.rows[0][1]).toBe('Read Mike');
      expect(currentSlide.rows[1][2]).toBe('Scan');
      expect(currentSlide.rows[2]).toEqual(['', '', '', '']);
    }
  });

  it('renders 10+ bullet points on 2-column concept-intro without truncating at 6', () => {
    const bullets = Array.from({ length: 10 }, (_, i) => `Intro Rule Point #${i + 1}`);
    const slide = {
      ...createConceptIntroSlide('2-Col Intro', 'All 10 Rules', 'Overview text'),
      bulletColumns: 2 as const,
      bulletPoints: bullets,
    };

    renderSlide({ slide });

    for (let i = 1; i <= 10; i += 1) {
      expect(container.textContent).toContain(`Intro Rule Point #${i}`);
    }
  });

  it('renders 12+ lines on two-column-notes and diagram-notes without dropping lines', () => {
    const lines = Array.from({ length: 12 }, (_, i) => `LineItem-${i + 1}`);
    const twoCol = {
      ...createTwoColumnNotesSlide('Two Col', 'Left and Right'),
      leftBody: lines.join('\n'),
      rightBody: lines.map((l) => `R-${l}`).join('\n'),
    };
    renderSlide({ slide: twoCol });
    for (let i = 1; i <= 12; i += 1) {
      expect(container.textContent).toContain(`LineItem-${i}`);
      expect(container.textContent).toContain(`R-LineItem-${i}`);
    }

    const diagNotes = {
      ...createDiagramNotesSlide('', 'Diagram Notes'),
      bodyText: lines.join('\n'),
      highlightBox: lines.slice(0, 8).map((l) => `Tip-${l}`).join('\n'),
    };
    renderSlide({ slide: diagNotes });
    for (let i = 1; i <= 12; i += 1) {
      expect(container.textContent).toContain(`LineItem-${i}`);
    }
    expect(container.textContent).toContain('Tip-LineItem-8');
  });

  it('renders 8+ steps on agenda-checklist and keeps Add Step enabled in inspector past 6', () => {
    const steps = Array.from({ length: 8 }, (_, i) => ({
      title: `AgendaStep-${i + 1}`,
      detail: `Detail-${i + 1}`,
    }));
    const slide = {
      ...createAgendaChecklistSlide('Agenda', 'Full Roadmap'),
      steps,
    };

    renderSlide({ slide });
    for (let i = 1; i <= 8; i += 1) {
      expect(container.textContent).toContain(`AgendaStep-${i}`);
      expect(container.textContent).toContain(`Detail-${i}`);
    }

    const onUpdateSlide = vi.fn();
    renderInspector({ slide, onUpdateSlide });
    expect(container.textContent).toContain('Steps (8/12)');
    expect(container.textContent).toContain('Add Step');
  });
});
