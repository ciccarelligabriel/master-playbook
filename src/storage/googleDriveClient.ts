import type { DriveFileCache } from './driveCache';

export const OWNER_OAUTH_SCOPES =
  'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/presentations';
export const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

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

let cachedOwnerToken: { token: string; clientId: string; expiresAt: number } | null = null;
let gisLoadPromise: Promise<void> | null = null;

export function getCachedOwnerAccessToken(clientId?: string): string | null {
  if (!cachedOwnerToken) return null;
  if (Date.now() >= cachedOwnerToken.expiresAt - 60_000) {
    cachedOwnerToken = null;
    return null;
  }
  if (clientId && cachedOwnerToken.clientId !== clientId.trim()) {
    return null;
  }
  return cachedOwnerToken.token;
}

export function clearCachedOwnerAccessToken(): void {
  cachedOwnerToken = null;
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
 * Signs the Owner in via Google Identity Services OAuth with full `drive` + `presentations` scopes.
 */
export async function requestOwnerGoogleAccessToken(
  clientId: string,
  opts?: { forceConsent?: boolean },
): Promise<string> {
  const trimmed = clientId.trim();
  if (!trimmed) {
    throw new Error(
      'Missing Google OAuth Client ID. Set VITE_GOOGLE_CLIENT_ID or add it in Settings.',
    );
  }

  if (!opts?.forceConsent) {
    const existing = getCachedOwnerAccessToken(trimmed);
    if (existing) return existing;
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
      scope: OWNER_OAUTH_SCOPES,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google sign-in was cancelled or denied.',
            ),
          );
          return;
        }
        const expiresInMs = (response.expires_in ?? 3500) * 1000;
        cachedOwnerToken = {
          token: response.access_token,
          clientId: trimmed,
          expiresAt: Date.now() + expiresInMs,
        };
        resolve(response.access_token);
      },
    });
    tokenClient.requestAccessToken({ prompt: opts?.forceConsent ? 'consent' : '' });
  });
}

export type DriveAuth =
  | { kind: 'api-key'; apiKey: string }
  | { kind: 'oauth'; accessToken: string };

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
}

function appendAuth(url: string, auth: DriveAuth): { url: string; headers: HeadersInit } {
  if (auth.kind === 'api-key') {
    const sep = url.includes('?') ? '&' : '?';
    return {
      url: `${url}${sep}key=${encodeURIComponent(auth.apiKey)}`,
      headers: {},
    };
  }
  return {
    url,
    headers: { Authorization: `Bearer ${auth.accessToken}` },
  };
}

function extractDriveErrorMessage(body: string, status: number, fallback: string): string {
  try {
    const parsed = JSON.parse(body) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Plain text response
  }
  if (status === 403) {
    return `${fallback} (403): Access denied. Confirm the folder is link-shared ("Anyone with the link can view") and your API key has Google Drive API enabled.`;
  }
  if (status === 404) {
    return `${fallback} (404): Master Drive folder not found. Check the Folder ID or share link.`;
  }
  return `${fallback} (${status}): ${body || 'Request failed.'}`;
}

async function fetchDriveOk(
  url: string,
  auth: DriveAuth,
  context: string,
  fetchFn: typeof fetch,
  init?: RequestInit,
): Promise<Response> {
  const authed = appendAuth(url, auth);
  const res = await fetchFn(authed.url, {
    ...init,
    headers: {
      ...authed.headers,
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(extractDriveErrorMessage(text, res.status, context));
  }
  return res;
}

export async function verifyDriveFolderAccess(
  folderId: string,
  auth: DriveAuth,
  fetchFn: typeof fetch = fetch,
): Promise<{ id: string; name: string; canEdit: boolean }> {
  const cleanId = folderId.trim();
  if (!cleanId) {
    throw new Error('Missing Master Google Drive Folder ID.');
  }
  const url =
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cleanId)}` +
    `?fields=id,name,mimeType,capabilities(canEdit,canAddChildren)&supportsAllDrives=true`;
  const res = await fetchDriveOk(url, auth, 'Verify Master Drive folder', fetchFn);
  const data = (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    capabilities?: { canEdit?: boolean; canAddChildren?: boolean };
  };
  if (data.mimeType !== DRIVE_FOLDER_MIME) {
    throw new Error(`"${data.name}" is not a Google Drive folder.`);
  }
  return {
    id: data.id,
    name: data.name,
    canEdit: Boolean(data.capabilities?.canEdit),
  };
}

export async function listDriveFolderChildren(
  folderId: string,
  auth: DriveAuth,
  fetchFn: typeof fetch = fetch,
): Promise<DriveFileMeta[]> {
  const escapedId = folderId.replace(/'/g, "\\'");
  const q = encodeURIComponent(`'${escapedId}' in parents and trashed=false`);
  const all: DriveFileMeta[] = [];
  let pageToken = '';

  do {
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const url =
      `https://www.googleapis.com/drive/v3/files?q=${q}` +
      `&fields=nextPageToken,files(id,name,mimeType,modifiedTime)` +
      `&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true${tokenParam}`;
    const res = await fetchDriveOk(url, auth, 'List Drive folder contents', fetchFn);
    const data = (await res.json()) as {
      nextPageToken?: string;
      files?: DriveFileMeta[];
    };
    if (Array.isArray(data.files)) {
      all.push(...data.files);
    }
    pageToken = data.nextPageToken ?? '';
  } while (pageToken);

  return all;
}

export async function downloadDriveJson<T>(
  file: DriveFileMeta,
  auth: DriveAuth,
  cache: DriveFileCache,
  fetchFn: typeof fetch = fetch,
): Promise<T> {
  const cached = await cache.getJson<T>(file.id, file.modifiedTime);
  if (cached !== null) {
    return cached;
  }
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
  const res = await fetchDriveOk(url, auth, `Download ${file.name}`, fetchFn);
  const parsed = (await res.json()) as T;
  await cache.setJson(file.id, file.modifiedTime, parsed);
  return parsed;
}

export async function downloadDriveBlob(
  file: DriveFileMeta,
  auth: DriveAuth,
  cache: DriveFileCache,
  fetchFn: typeof fetch = fetch,
): Promise<Blob> {
  const cached = await cache.getBlob(file.id, file.modifiedTime);
  if (cached !== null) {
    return cached;
  }
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`;
  const res = await fetchDriveOk(url, auth, `Download ${file.name}`, fetchFn);
  const buffer = await res.arrayBuffer();
  const blob = new Blob([buffer], {
    type:
      res.headers.get('content-type') ||
      file.mimeType ||
      'application/octet-stream',
  });
  await cache.setBlob(file.id, file.modifiedTime, blob);
  return blob;
}

export async function findOrCreateDriveSubfolder(
  parentId: string,
  folderName: string,
  accessToken: string,
  fetchFn: typeof fetch = fetch,
): Promise<string> {
  const auth: DriveAuth = { kind: 'oauth', accessToken };
  const escapedParent = parentId.replace(/'/g, "\\'");
  const escapedName = folderName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${escapedParent}' in parents and name='${escapedName}' and mimeType='${DRIVE_FOLDER_MIME}' and trashed=false`,
  );
  const searchRes = await fetchDriveOk(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1&supportsAllDrives=true&includeItemsFromAllDrives=true`,
    auth,
    `Find folder ${folderName}`,
    fetchFn,
  );
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string }> };
  if (searchData.files?.[0]?.id) {
    return searchData.files[0].id;
  }

  const createRes = await fetchDriveOk(
    'https://www.googleapis.com/drive/v3/files?fields=id,name&supportsAllDrives=true',
    auth,
    `Create folder ${folderName}`,
    fetchFn,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: folderName,
        mimeType: DRIVE_FOLDER_MIME,
        parents: [parentId],
      }),
    },
  );
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function upsertDriveFile(opts: {
  parentId: string;
  name: string;
  existingFileId?: string;
  content: string | Blob;
  mimeType: string;
  accessToken: string;
  cache?: DriveFileCache;
  fetchFn?: typeof fetch;
}): Promise<DriveFileMeta> {
  const fetchFn = opts.fetchFn ?? fetch;
  const auth: DriveAuth = { kind: 'oauth', accessToken: opts.accessToken };
  let meta: DriveFileMeta;

  if (opts.existingFileId) {
    const res = await fetchDriveOk(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(opts.existingFileId)}?uploadType=media&fields=id,name,mimeType,modifiedTime&supportsAllDrives=true`,
      auth,
      `Update ${opts.name}`,
      fetchFn,
      {
        method: 'PATCH',
        headers: { 'Content-Type': opts.mimeType },
        body: opts.content,
      },
    );
    meta = (await res.json()) as DriveFileMeta;
  } else {
    const boundary = `pb_drive_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const metadataJson = JSON.stringify({
      name: opts.name,
      parents: [opts.parentId],
      mimeType: opts.mimeType,
    });

    let body: string;
    if (typeof opts.content === 'string') {
      body =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${metadataJson}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: ${opts.mimeType}; charset=UTF-8\r\n\r\n` +
        `${opts.content}\r\n` +
        `--${boundary}--`;
    } else {
      const b64 = await blobToBase64(opts.content);
      body =
        `--${boundary}\r\n` +
        `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${metadataJson}\r\n` +
        `--${boundary}\r\n` +
        `Content-Type: ${opts.mimeType}\r\n` +
        `Content-Transfer-Encoding: base64\r\n\r\n` +
        `${b64}\r\n` +
        `--${boundary}--`;
    }

    const res = await fetchDriveOk(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,modifiedTime&supportsAllDrives=true',
      auth,
      `Upload ${opts.name}`,
      fetchFn,
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      },
    );
    meta = (await res.json()) as DriveFileMeta;
  }

  if (opts.cache && meta.modifiedTime) {
    if (typeof opts.content === 'string' && opts.mimeType.includes('json')) {
      try {
        await opts.cache.setJson(meta.id, meta.modifiedTime, JSON.parse(opts.content));
      } catch {
        // Ignore non-JSON cache writes
      }
    } else if (opts.content instanceof Blob) {
      await opts.cache.setBlob(meta.id, meta.modifiedTime, opts.content);
    }
  }

  return meta;
}

export async function deleteDriveFile(
  fileId: string,
  accessToken: string,
  cache?: DriveFileCache,
  fetchFn: typeof fetch = fetch,
): Promise<void> {
  const auth: DriveAuth = { kind: 'oauth', accessToken };
  await fetchDriveOk(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    auth,
    'Delete Drive file',
    fetchFn,
    { method: 'DELETE' },
  );
  if (cache) {
    await cache.invalidate(fileId);
  }
}
