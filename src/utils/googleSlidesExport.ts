import type { BrandProfile, InstallManifest, PlayDocument } from '../types/playbook';
import { getCachedOwnerAccessToken } from '../storage/googleDriveClient';
import { renderSlideToPngBlob, type RenderSlideOptions } from './renderSlideToPng';

export const GOOGLE_OAUTH_SCOPES =
  'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/presentations';
export const DRIVE_EXPORT_FOLDER_NAME = '_PlaybookSlideExports';
export const SLIDE_WIDTH_EMU = 9144000; // 10 in
export const SLIDE_HEIGHT_EMU = 5143500; // 5.625 in (16:9)

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (opts?: { prompt?: string }) => void;
}

interface GoogleAccountsGlobal {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: GoogleTokenResponse) => void;
      }) => GoogleTokenClient;
    };
  };
}

let cachedToken: { token: string; clientId: string; expiresAt: number } | null = null;
let gisLoadPromise: Promise<void> | null = null;

export function buildDriveImageUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(fileId)}`;
}

export function buildPresentationEditUrl(presentationId: string): string {
  return `https://docs.google.com/presentation/d/${encodeURIComponent(presentationId)}/edit`;
}

export interface SlidesBatchUpdateRequest {
  createSlide?: {
    objectId: string;
    insertionIndex: number;
    slideLayoutReference: { predefinedLayout: 'BLANK' };
  };
  createImage?: {
    objectId: string;
    url: string;
    elementProperties: {
      pageObjectId: string;
      size: {
        width: { magnitude: number; unit: 'EMU' };
        height: { magnitude: number; unit: 'EMU' };
      };
      transform: {
        scaleX: number;
        scaleY: number;
        translateX: number;
        translateY: number;
        unit: 'EMU';
      };
    };
  };
  deleteObject?: {
    objectId: string;
  };
}

/**
 * Builds an atomic presentations.batchUpdate request array that inserts every new
 * full-bleed 16:9 slide FIRST, and deletes existing slides AFTER so the deck never hits 0 slides.
 */
export function buildSlidesBatchUpdateRequests(opts: {
  imageUrls: string[];
  existingSlideIds?: string[];
  pageWidthEmu?: number;
  pageHeightEmu?: number;
  idPrefix?: string;
}): SlidesBatchUpdateRequest[] {
  const pageWidth = opts.pageWidthEmu ?? SLIDE_WIDTH_EMU;
  const pageHeight = opts.pageHeightEmu ?? SLIDE_HEIGHT_EMU;
  const prefix = (opts.idPrefix ?? `pb_${Date.now()}`).replace(/[^a-zA-Z0-9_]/g, '_');

  const requests: SlidesBatchUpdateRequest[] = [];

  opts.imageUrls.forEach((url, index) => {
    const slideObjectId = `${prefix}_slide_${index}`;
    const imageObjectId = `${prefix}_img_${index}`;

    requests.push({
      createSlide: {
        objectId: slideObjectId,
        insertionIndex: index,
        slideLayoutReference: { predefinedLayout: 'BLANK' },
      },
    });

    requests.push({
      createImage: {
        objectId: imageObjectId,
        url,
        elementProperties: {
          pageObjectId: slideObjectId,
          size: {
            width: { magnitude: pageWidth, unit: 'EMU' },
            height: { magnitude: pageHeight, unit: 'EMU' },
          },
          transform: {
            scaleX: 1,
            scaleY: 1,
            translateX: 0,
            translateY: 0,
            unit: 'EMU',
          },
        },
      },
    });
  });

  for (const oldSlideId of opts.existingSlideIds ?? []) {
    requests.push({
      deleteObject: { objectId: oldSlideId },
    });
  }

  return requests;
}

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google OAuth requires a browser environment.'));
  }
  const win = window as unknown as { google?: GoogleAccountsGlobal };
  if (win.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_SRC}"]`,
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Failed to load Google Identity Services script.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Failed to load Google Identity Services script.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

/**
 * Requests a client-side Google OAuth access token using Google Identity Services.
 */
export async function requestGoogleAccessToken(clientId: string): Promise<string> {
  const trimmed = clientId.trim();
  if (!trimmed) {
    throw new Error('Configure your Google OAuth Client ID in Settings first.');
  }

  const ownerToken = getCachedOwnerAccessToken(trimmed);
  if (ownerToken) {
    return ownerToken;
  }

  if (
    cachedToken &&
    cachedToken.clientId === trimmed &&
    Date.now() < cachedToken.expiresAt - 60_000
  ) {
    return cachedToken.token;
  }

  await loadGoogleIdentityScript();
  const win = window as unknown as { google?: GoogleAccountsGlobal };
  const oauth2 = win.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google Identity Services OAuth2 client is unavailable.');
  }

  return new Promise<string>((resolve, reject) => {
    const tokenClient = oauth2.initTokenClient({
      client_id: trimmed,
      scope: GOOGLE_OAUTH_SCOPES,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google authorization was cancelled or denied.',
            ),
          );
          return;
        }
        const expiresInMs = (response.expires_in ?? 3500) * 1000;
        cachedToken = {
          token: response.access_token,
          clientId: trimmed,
          expiresAt: Date.now() + expiresInMs,
        };
        resolve(response.access_token);
      },
    });
    tokenClient.requestAccessToken({ prompt: cachedToken ? '' : 'consent' });
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function assertOk(res: Response, context: string): Promise<Response> {
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${context} failed (${res.status}): ${body || res.statusText}`);
  }
  return res;
}

export async function ensureDriveExportFolder(
  accessToken: string,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const query = encodeURIComponent(
    `name='${DRIVE_EXPORT_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
  );
  const searchRes = await assertOk(
    await fetchFn(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=1`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    ),
    'Drive export folder lookup',
  );
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchData.files?.[0]?.id) {
    return searchData.files[0].id;
  }

  const createRes = await assertOk(
    await fetchFn('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: DRIVE_EXPORT_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    }),
    'Drive export folder creation',
  );
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadPngToDriveWithTempAccess(
  accessToken: string,
  folderId: string,
  fileName: string,
  pngBlob: Blob,
  fetchFn: typeof fetch = fetch,
): Promise<{ fileId: string; permissionId: string; imageUrl: string }> {
  const boundary = `playbook_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadata = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType: 'image/png',
  });
  const base64Data = await blobToBase64(pngBlob);
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: image/png\r\n` +
    `Content-Transfer-Encoding: base64\r\n\r\n` +
    `${base64Data}\r\n` +
    `--${boundary}--`;

  const uploadRes = await assertOk(
    await fetchFn(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body,
      },
    ),
    `Drive upload (${fileName})`,
  );
  const uploadData = (await uploadRes.json()) as { id: string };
  const fileId = uploadData.id;

  const permRes = await assertOk(
    await fetchFn(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      },
    ),
    `Temporary Drive read permission (${fileName})`,
  );
  const permData = (await permRes.json()) as { id: string };

  return {
    fileId,
    permissionId: permData.id,
    imageUrl: buildDriveImageUrl(fileId),
  };
}

export async function revokeTempDrivePermission(
  accessToken: string,
  fileId: string,
  permissionId: string,
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  await fetchFn(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(permissionId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
}

export interface ExportGoogleSlidesOptions {
  mode: 'create' | 'update';
  clientId: string;
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  onProgress?: (stage: string) => void;
  accessTokenOverride?: string;
  fetchFn?: typeof fetch;
  renderSlideFn?: (opts: RenderSlideOptions) => Promise<Blob>;
}

/**
 * Exports an install deck to Google Slides completely client-side:
 * 1) Renders every slide to a 1920x1080 PNG
 * 2) Uploads PNGs to Drive folder `_PlaybookSlideExports` with temporary public-read permission
 * 3) Creates or updates the target Google Slides presentation in one `presentations.batchUpdate`
 * 4) Revokes temporary public-read permissions in `finally`
 */
export async function exportInstallToGoogleSlides(
  opts: ExportGoogleSlidesOptions,
): Promise<{ presentationId: string; url: string; slideCount: number }> {
  const { manifest, brand, brandLogoUrl, playsById, thumbnails, onProgress } = opts;
  const fetchFn = opts.fetchFn ?? fetch;
  const renderSlideFn = opts.renderSlideFn ?? renderSlideToPngBlob;

  if (manifest.slides.length === 0) {
    throw new Error('Add at least one slide before exporting to Google Slides.');
  }

  onProgress?.('Authorizing with Google...');
  const accessToken =
    opts.accessTokenOverride ?? (await requestGoogleAccessToken(opts.clientId));

  onProgress?.('Ensuring _PlaybookSlideExports folder in Google Drive...');
  const folderId = await ensureDriveExportFolder(accessToken, fetchFn);

  const uploaded: Array<{ fileId: string; permissionId: string; imageUrl: string }> = [];
  const total = manifest.slides.length;

  try {
    for (let i = 0; i < total; i += 1) {
      onProgress?.(`Rendering & uploading slide ${i + 1} of ${total}...`);
      const pngBlob = await renderSlideFn({
        slide: manifest.slides[i],
        manifest,
        brand,
        brandLogoUrl,
        playsById,
        thumbnails,
        slideNumber: i + 1,
        totalSlides: total,
      });
      const safeName = `${manifest.id}-slide-${String(i + 1).padStart(2, '0')}-${Date.now()}.png`;
      const result = await uploadPngToDriveWithTempAccess(
        accessToken,
        folderId,
        safeName,
        pngBlob,
        fetchFn,
      );
      uploaded.push(result);
    }

    let presentationId = manifest.presentationId;
    let existingSlideIds: string[] = [];
    let pageWidthEmu = SLIDE_WIDTH_EMU;
    let pageHeightEmu = SLIDE_HEIGHT_EMU;

    if (opts.mode === 'update' && presentationId) {
      onProgress?.('Reading existing Google Slides deck...');
      const getRes = await assertOk(
        await fetchFn(
          `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}?fields=presentationId,slides.objectId,pageSize`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          },
        ),
        'Load existing Google Slides presentation',
      );
      const existing = (await getRes.json()) as {
        presentationId: string;
        slides?: Array<{ objectId: string }>;
        pageSize?: {
          width?: { magnitude: number; unit: string };
          height?: { magnitude: number; unit: string };
        };
      };
      existingSlideIds = (existing.slides ?? []).map((s) => s.objectId);
      if (existing.pageSize?.width?.unit === 'EMU') {
        pageWidthEmu = existing.pageSize.width.magnitude;
      }
      if (existing.pageSize?.height?.unit === 'EMU') {
        pageHeightEmu = existing.pageSize.height.magnitude;
      }
    } else {
      onProgress?.('Creating 16:9 Google Slides deck...');
      const createRes = await assertOk(
        await fetchFn('https://slides.googleapis.com/v1/presentations', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            title: `${manifest.title} (${manifest.teamLevel})`,
            pageSize: {
              width: { magnitude: SLIDE_WIDTH_EMU, unit: 'EMU' },
              height: { magnitude: SLIDE_HEIGHT_EMU, unit: 'EMU' },
            },
          }),
        }),
        'Create Google Slides presentation',
      );
      const created = (await createRes.json()) as {
        presentationId: string;
        slides?: Array<{ objectId: string }>;
      };
      presentationId = created.presentationId;
      existingSlideIds = (created.slides ?? []).map((s) => s.objectId);
    }

    onProgress?.('Inserting full-bleed 16:9 slides...');
    const requests = buildSlidesBatchUpdateRequests({
      imageUrls: uploaded.map((u) => u.imageUrl),
      existingSlideIds,
      pageWidthEmu,
      pageHeightEmu,
    });

    await assertOk(
      await fetchFn(
        `https://slides.googleapis.com/v1/presentations/${encodeURIComponent(presentationId)}:batchUpdate`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ requests }),
        },
      ),
      'Update Google Slides deck',
    );

    return {
      presentationId,
      url: buildPresentationEditUrl(presentationId),
      slideCount: total,
    };
  } finally {
    // Always revoke temporary public-read permissions after Slides finishes importing
    if (uploaded.length > 0) {
      onProgress?.('Securing Drive image permissions...');
      await Promise.all(
        uploaded.map((item) =>
          revokeTempDrivePermission(
            accessToken,
            item.fileId,
            item.permissionId,
            fetchFn,
          ).catch(() => undefined),
        ),
      );
    }
  }
}
