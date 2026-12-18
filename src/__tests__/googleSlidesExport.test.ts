import { describe, expect, it, vi } from 'vitest';
import { createDefaultConfig, createNewPlay } from '../utils/defaults';
import { sanitizePdfFileName } from '../utils/exportInstallPdf';
import {
  DRIVE_EXPORT_FOLDER_NAME,
  SLIDE_HEIGHT_EMU,
  SLIDE_WIDTH_EMU,
  buildDriveImageUrl,
  buildPresentationEditUrl,
  buildSlidesBatchUpdateRequests,
  exportInstallToGoogleSlides,
} from '../utils/googleSlidesExport';
import { createCoverSlide, createNewInstallManifest } from '../utils/installDeck';

describe('export helpers & Google Slides batch export', () => {
  it('sanitizes PDF filenames and builds Drive/Slides URLs cleanly', () => {
    expect(sanitizePdfFileName('Week 1 — Base Pass & RPO!', 'Varsity')).toBe(
      'week-1-base-pass-rpo-varsity.pdf',
    );
    expect(sanitizePdfFileName('', '')).toBe('master-playbook-install.pdf');

    expect(buildDriveImageUrl('abc 123')).toBe(
      'https://drive.google.com/uc?export=view&id=abc%20123',
    );
    expect(buildPresentationEditUrl('deck_99')).toBe(
      'https://docs.google.com/presentation/d/deck_99/edit',
    );
  });

  it('inserts all new full-bleed slides BEFORE deleting old slides in one atomic batch', () => {
    const requests = buildSlidesBatchUpdateRequests({
      imageUrls: ['https://example.com/s1.png', 'https://example.com/s2.png'],
      existingSlideIds: ['old_0', 'old_1'],
      idPrefix: 'deck',
    });

    expect(requests).toHaveLength(6); // 2 createSlide + 2 createImage + 2 deleteObject
    expect(requests[0].createSlide?.insertionIndex).toBe(0);
    expect(requests[1].createImage?.elementProperties.size.width.magnitude).toBe(
      SLIDE_WIDTH_EMU,
    );
    expect(requests[1].createImage?.elementProperties.size.height.magnitude).toBe(
      SLIDE_HEIGHT_EMU,
    );
    expect(requests[2].createSlide?.insertionIndex).toBe(1);
    expect(requests[3].createImage?.url).toBe('https://example.com/s2.png');
    expect(requests[4].deleteObject?.objectId).toBe('old_0');
    expect(requests[5].deleteObject?.objectId).toBe('old_1');
  });

  it('creates a new deck, uploads PNGs to _PlaybookSlideExports, and revokes temp permissions', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    let uploadCounter = 0;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = typeof init?.body === 'string' ? init.body : undefined;
      calls.push({ url, method, body });

      if (url.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [] }), { status: 200 });
      }
      if (url === 'https://www.googleapis.com/drive/v3/files' && method === 'POST') {
        expect(body).toContain(DRIVE_EXPORT_FOLDER_NAME);
        return new Response(JSON.stringify({ id: 'folder-1' }), { status: 200 });
      }
      if (url.includes('/upload/drive/v3/files')) {
        uploadCounter += 1;
        return new Response(JSON.stringify({ id: `file-${uploadCounter}` }), {
          status: 200,
        });
      }
      if (url.includes('/permissions') && method === 'POST') {
        const match = url.match(/files\/([^/]+)\/permissions/);
        return new Response(JSON.stringify({ id: `perm-${match?.[1]}` }), {
          status: 200,
        });
      }
      if (url.includes('/permissions/') && method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      if (url === 'https://slides.googleapis.com/v1/presentations' && method === 'POST') {
        return new Response(
          JSON.stringify({
            presentationId: 'pres-new-1',
            slides: [{ objectId: 'default-blank-slide' }],
          }),
          { status: 200 },
        );
      }
      if (url.includes(':batchUpdate')) {
        return new Response(JSON.stringify({ replies: [] }), { status: 200 });
      }
      throw new Error(`Unexpected fetch: ${method} ${url}`);
    }) as unknown as typeof fetch;

    const config = createDefaultConfig();
    const play = createNewPlay();
    const manifest = createNewInstallManifest({
      title: 'Week 1',
      teamLevel: 'Varsity',
      brandId: config.activeBrandId,
      playIds: [play.id],
      includeCover: true,
    });

    const result = await exportInstallToGoogleSlides({
      mode: 'create',
      clientId: 'test.apps.googleusercontent.com',
      manifest,
      brand: config.brands[0],
      playsById: { [play.id]: play },
      thumbnails: {},
      accessTokenOverride: 'mock-token',
      fetchFn: mockFetch,
      renderSlideFn: async () => new Blob(['png-bytes'], { type: 'image/png' }),
    });

    expect(result.presentationId).toBe('pres-new-1');
    expect(result.slideCount).toBe(2);
    expect(result.url).toBe('https://docs.google.com/presentation/d/pres-new-1/edit');

    const batchCalls = calls.filter((c) => c.url.includes(':batchUpdate'));
    expect(batchCalls).toHaveLength(1);
    expect(batchCalls[0].body).toContain('default-blank-slide');

    const revokeCalls = calls.filter(
      (c) => c.method === 'DELETE' && c.url.includes('/permissions/'),
    );
    expect(revokeCalls).toHaveLength(2);
  });

  it('updates an existing deck in place and still revokes temp permissions if batchUpdate fails', async () => {
    const revoked: string[] = [];
    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.includes('/drive/v3/files?q=')) {
        return new Response(JSON.stringify({ files: [{ id: 'folder-existing' }] }), {
          status: 200,
        });
      }
      if (url.includes('/upload/drive/v3/files')) {
        return new Response(JSON.stringify({ id: 'file-x' }), { status: 200 });
      }
      if (url.includes('/permissions') && method === 'POST') {
        return new Response(JSON.stringify({ id: 'perm-x' }), { status: 200 });
      }
      if (url.includes('/permissions/') && method === 'DELETE') {
        revoked.push(url);
        return new Response(null, { status: 204 });
      }
      if (url.includes('/v1/presentations/pres-existing?fields=')) {
        return new Response(
          JSON.stringify({
            presentationId: 'pres-existing',
            slides: [{ objectId: 'existing-slide-1' }],
            pageSize: {
              width: { magnitude: SLIDE_WIDTH_EMU, unit: 'EMU' },
              height: { magnitude: SLIDE_HEIGHT_EMU, unit: 'EMU' },
            },
          }),
          { status: 200 },
        );
      }
      if (url.includes(':batchUpdate')) {
        return new Response('quota exceeded', { status: 429 });
      }
      throw new Error(`Unexpected fetch: ${method} ${url}`);
    }) as unknown as typeof fetch;

    const config = createDefaultConfig();
    const manifest = createNewInstallManifest({
      title: 'Week 2',
      teamLevel: 'Bantam',
      brandId: config.activeBrandId,
    });
    manifest.presentationId = 'pres-existing';
    manifest.slides = [createCoverSlide('Week 2', 'Bantam')];

    await expect(
      exportInstallToGoogleSlides({
        mode: 'update',
        clientId: 'test.apps.googleusercontent.com',
        manifest,
        brand: config.brands[0],
        playsById: {},
        thumbnails: {},
        accessTokenOverride: 'mock-token',
        fetchFn: mockFetch,
        renderSlideFn: async () => new Blob(['png-bytes'], { type: 'image/png' }),
      }),
    ).rejects.toThrow('429');

    expect(revoked).toHaveLength(1);
    expect(revoked[0]).toContain('/files/file-x/permissions/perm-x');
  });
});
