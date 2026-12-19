import type { BrandProfile, InstallManifest, PlayDocument } from '../types/playbook';
import { renderSlideToPngBlob } from './renderSlideToPng';

function slugify(value: string, fallback: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || fallback;
}

export interface ExportInstallPngsOptions {
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  localExporter?: (
    deckFolderName: string,
    slides: Array<{ fileName: string; blob: Blob }>,
  ) => Promise<{ folderPath: string; count: number }>;
  onProgress?: (current: number, total: number) => void;
}

export async function exportInstallSlidesAsPngs(
  opts: ExportInstallPngsOptions,
): Promise<{ mode: 'folder' | 'download'; count: number; targetLabel: string }> {
  const { manifest, brand, brandLogoUrl, playsById, thumbnails, localExporter, onProgress } =
    opts;
  const total = manifest.slides.length;
  if (total === 0) {
    throw new Error('Add at least one slide before exporting slide PNGs.');
  }

  const deckSlug = slugify(`${manifest.title}-${manifest.teamLevel}`, 'install-deck');
  const rendered: Array<{ fileName: string; blob: Blob }> = [];

  for (let i = 0; i < total; i += 1) {
    onProgress?.(i + 1, total);
    const slide = manifest.slides[i];
    const blob = await renderSlideToPngBlob({
      slide,
      manifest,
      brand,
      brandLogoUrl,
      playsById,
      thumbnails,
      slideNumber: i + 1,
      totalSlides: total,
    });
    const slideLabel =
      'title' in slide && slide.title
        ? slide.title
        : slide.type;
    const fileName = `${String(i + 1).padStart(2, '0')}-${slugify(slideLabel, slide.type)}.png`;
    rendered.push({ fileName, blob });
  }

  if (localExporter) {
    const saved = await localExporter(deckSlug, rendered);
    return {
      mode: 'folder',
      count: saved.count,
      targetLabel: saved.folderPath,
    };
  }

  // Fallback for browsers / sessions without a local folder: download PNG files individually
  for (const item of rendered) {
    const url = URL.createObjectURL(item.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deckSlug}-${item.fileName}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return {
    mode: 'download',
    count: rendered.length,
    targetLabel: 'Downloads',
  };
}
