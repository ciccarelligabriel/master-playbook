export const GOOGLE_SETTINGS_STORAGE_KEY = 'master-playbook-google-settings-v1';

export interface StoredGoogleSettings {
  apiKey?: string;
  clientId?: string;
  masterFolderId?: string;
}

export interface ResolvedGoogleConfig {
  apiKey: string;
  clientId: string;
  masterFolderId: string;
  sources: {
    apiKey: 'settings' | 'env' | 'none';
    clientId: 'settings' | 'config' | 'env' | 'none';
    masterFolderId: 'url' | 'settings' | 'env' | 'none';
  };
}

/**
 * Extracts a Google Drive folder ID from either a raw ID or a Drive share URL.
 */
export function extractDriveFolderId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch?.[1]) {
    return folderMatch[1];
  }
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch?.[1]) {
    return idParamMatch[1];
  }
  return trimmed.split(/[?#]/)[0].trim();
}

export function loadStoredGoogleSettings(): StoredGoogleSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(GOOGLE_SETTINGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as StoredGoogleSettings;
    if (!parsed || typeof parsed !== 'object') return {};
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : undefined,
      clientId: typeof parsed.clientId === 'string' ? parsed.clientId : undefined,
      masterFolderId:
        typeof parsed.masterFolderId === 'string' ? parsed.masterFolderId : undefined,
    };
  } catch {
    return {};
  }
}

export function saveStoredGoogleSettings(next: StoredGoogleSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  const cleaned: StoredGoogleSettings = {};
  const apiKey = next.apiKey?.trim();
  const clientId = next.clientId?.trim();
  const masterFolderId = next.masterFolderId
    ? extractDriveFolderId(next.masterFolderId)
    : '';

  if (apiKey) cleaned.apiKey = apiKey;
  if (clientId) cleaned.clientId = clientId;
  if (masterFolderId) cleaned.masterFolderId = masterFolderId;

  try {
    if (Object.keys(cleaned).length === 0) {
      window.localStorage.removeItem(GOOGLE_SETTINGS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(GOOGLE_SETTINGS_STORAGE_KEY, JSON.stringify(cleaned));
    }
  } catch {
    // Ignore storage quota or restricted mode failures
  }
}

export function getMasterFolderIdFromUrl(search?: string): string {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!rawSearch) return '';
  try {
    const params = new URLSearchParams(rawSearch);
    const master = params.get('master');
    return master ? extractDriveFolderId(master) : '';
  } catch {
    return '';
  }
}

function readEnvValue(key: keyof ImportMetaEnv): string {
  const envVal = import.meta.env?.[key];
  return typeof envVal === 'string' ? envVal.trim() : '';
}

export function resolveGoogleRuntimeConfig(opts?: {
  configClientId?: string;
  search?: string;
  storedOverride?: StoredGoogleSettings;
  envOverride?: Partial<Record<keyof ImportMetaEnv, string>>;
}): ResolvedGoogleConfig {
  const stored = opts?.storedOverride ?? loadStoredGoogleSettings();
  const envApiKey =
    opts?.envOverride?.VITE_GOOGLE_API_KEY?.trim() ??
    readEnvValue('VITE_GOOGLE_API_KEY');
  const envClientId =
    opts?.envOverride?.VITE_GOOGLE_CLIENT_ID?.trim() ??
    readEnvValue('VITE_GOOGLE_CLIENT_ID');
  const envMasterFolderId = extractDriveFolderId(
    opts?.envOverride?.VITE_MASTER_FOLDER_ID ?? readEnvValue('VITE_MASTER_FOLDER_ID'),
  );

  const storedApiKey = stored.apiKey?.trim() ?? '';
  const storedClientId = stored.clientId?.trim() ?? '';
  const configClientId = opts?.configClientId?.trim() ?? '';
  const storedMasterFolderId = stored.masterFolderId
    ? extractDriveFolderId(stored.masterFolderId)
    : '';
  const urlMasterFolderId = getMasterFolderIdFromUrl(opts?.search);

  const apiKey = storedApiKey || envApiKey || '';
  const apiKeySource = storedApiKey ? 'settings' : envApiKey ? 'env' : 'none';

  const clientId = storedClientId || configClientId || envClientId || '';
  const clientIdSource = storedClientId
    ? 'settings'
    : configClientId
      ? 'config'
      : envClientId
        ? 'env'
        : 'none';

  const masterFolderId = urlMasterFolderId || storedMasterFolderId || envMasterFolderId || '';
  const masterFolderIdSource = urlMasterFolderId
    ? 'url'
    : storedMasterFolderId
      ? 'settings'
      : envMasterFolderId
        ? 'env'
        : 'none';

  return {
    apiKey,
    clientId,
    masterFolderId,
    sources: {
      apiKey: apiKeySource,
      clientId: clientIdSource,
      masterFolderId: masterFolderIdSource,
    },
  };
}
