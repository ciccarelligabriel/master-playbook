import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Presentation,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { BrandProfile, InstallManifest, PlayDocument } from '../../types/playbook';
import {
  buildPresentationEditUrl,
  exportInstallToGoogleSlides,
} from '../../utils/googleSlidesExport';

interface GoogleSlidesExportModalProps {
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  googleOAuthClientId?: string;
  accessTokenOverride?: string;
  onOpenSettings: () => void;
  onPresentationSaved: (presentationId: string) => Promise<void>;
  onClose: () => void;
}

export function GoogleSlidesExportModal({
  manifest,
  brand,
  brandLogoUrl,
  playsById,
  thumbnails,
  googleOAuthClientId,
  accessTokenOverride,
  onOpenSettings,
  onPresentationSaved,
  onClose,
}: GoogleSlidesExportModalProps) {
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  const hasClientId = Boolean(googleOAuthClientId?.trim() || accessTokenOverride);
  const existingUrl = manifest.presentationId
    ? buildPresentationEditUrl(manifest.presentationId)
    : null;

  const runExport = async (mode: 'create' | 'update') => {
    if (!googleOAuthClientId?.trim() && !accessTokenOverride) return;
    setExporting(true);
    setError(null);
    setResultUrl(null);
    try {
      const result = await exportInstallToGoogleSlides({
        mode,
        clientId: googleOAuthClientId?.trim() ?? '',
        accessTokenOverride,
        manifest,
        brand,
        brandLogoUrl,
        playsById,
        thumbnails,
        onProgress: (stage) => setProgress(stage),
      });
      await onPresentationSaved(result.presentationId);
      setResultUrl(result.url);
      setProgress('Export complete!');
      window.open(result.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Slides export failed.';
      setError(msg);
      setProgress('');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="slides-export-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#253D63] bg-[#0F223D] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#253D63] bg-[#0B172A] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#B91C1C] text-white">
              <Presentation className="h-4 w-4" />
            </div>
            <div>
              <h2 id="slides-export-title" className="text-base font-bold text-white">
                Export to Google Slides
              </h2>
              <p className="text-xs text-slate-400">
                {manifest.title} · {manifest.slides.length} slides (1920×1080 PNG)
              </p>
            </div>
          </div>
          <button
            id="btn-close-slides-export"
            type="button"
            disabled={exporting}
            aria-label="Close Google Slides export modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {!hasClientId ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-xs leading-relaxed text-amber-100">
              <div className="mb-1.5 flex items-center gap-2 font-bold text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Google OAuth Client ID Not Configured</span>
              </div>
              <p className="text-amber-100/90">
                Because this app has no backend server, add your own Google Cloud OAuth 2.0 Web
                Client ID in Settings to authorize Drive &amp; Slides exports directly from your
                browser.
              </p>
              <button
                id="btn-slides-open-settings"
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white shadow hover:bg-[#991B1B]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Configure Google Client ID</span>
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-[#253D63] bg-[#0B172A]/70 p-4 text-xs leading-relaxed text-slate-300">
                Every slide is rendered at <strong className="text-white">1920×1080</strong>,
                uploaded to your Drive folder{' '}
                <code className="font-mono text-slate-200">_PlaybookSlideExports</code>, and
                inserted full-bleed in a single{' '}
                <code className="font-mono text-slate-200">presentations.batchUpdate</code>{' '}
                call. Temporary public-read links are revoked immediately after import.
              </div>

              {existingUrl && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-4 py-3 text-xs">
                  <span className="text-emerald-200">
                    Linked to an existing Google Slides deck (keeps your bookmarked URL).
                  </span>
                  <a
                    id="link-slides-existing"
                    href={existingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-300 hover:text-white"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              {exporting && (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#253D63] bg-[#0B172A] px-4 py-3 text-xs font-semibold text-slate-200">
                  <Loader2 className="h-4 w-4 animate-spin text-red-400" />
                  <span>{progress || 'Preparing export...'}</span>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{error}</span>
                </div>
              )}

              {resultUrl && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-3 text-xs text-emerald-200">
                  <div className="flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    <span>Google Slides deck ready!</span>
                  </div>
                  <a
                    id="link-slides-result"
                    href={resultUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                  >
                    <span>Open Deck</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#253D63] pt-4">
                <button
                  id="btn-slides-settings-shortcut"
                  type="button"
                  disabled={exporting}
                  onClick={() => {
                    onClose();
                    onOpenSettings();
                  }}
                  className="mr-auto inline-flex items-center gap-1.5 rounded-lg border border-[#253D63] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-40"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Settings</span>
                </button>

                {manifest.presentationId ? (
                  <>
                    <button
                      id="btn-slides-create-new"
                      type="button"
                      disabled={exporting || manifest.slides.length === 0}
                      onClick={() => void runExport('create')}
                      className="rounded-lg border border-[#253D63] bg-[#162C4E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A64] disabled:opacity-50"
                    >
                      Create New Deck
                    </button>
                    <button
                      id="btn-slides-update-existing"
                      type="button"
                      disabled={exporting || manifest.slides.length === 0}
                      onClick={() => void runExport('update')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#991B1B] disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Update Existing Deck</span>
                    </button>
                  </>
                ) : (
                  <button
                    id="btn-slides-create-new"
                    type="button"
                    disabled={exporting || manifest.slides.length === 0}
                    onClick={() => void runExport('create')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white shadow hover:bg-[#991B1B] disabled:opacity-50"
                  >
                    <Presentation className="h-3.5 w-3.5" />
                    <span>Export to New Google Slides Deck</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
