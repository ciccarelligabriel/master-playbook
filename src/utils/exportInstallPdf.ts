import type { BrandProfile, InstallManifest, PlayDocument } from '../types/playbook';
import { renderSlideToDataUrl } from './renderSlideToPng';

export function sanitizePdfFileName(title: string, teamLevel?: string): string {
  const parts = [title, teamLevel]
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .join('-');
  const slug = parts
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${slug || 'master-playbook-install'}.pdf`;
}

export interface ExportInstallPdfOptions {
  manifest: InstallManifest;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  onProgress?: (current: number, total: number) => void;
}

/**
 * Rasterizes every slide at 1920x1080 (2x) and compiles them into a 16:9 landscape PDF via jspdf.
 */
export async function exportInstallToPdf(
  opts: ExportInstallPdfOptions,
): Promise<{ fileName: string; pageCount: number }> {
  const { manifest, brand, brandLogoUrl, playsById, thumbnails, onProgress } = opts;
  const total = manifest.slides.length;
  if (total === 0) {
    throw new Error('Add at least one slide before exporting to PDF.');
  }

  const { jsPDF } = await import('jspdf');

  // 10 in × 5.625 in matches standard 16:9 presentation format (1920×1080 PNG = 192 DPI / 2×)
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'in',
    format: [10, 5.625],
    compress: true,
  });

  for (let i = 0; i < total; i += 1) {
    onProgress?.(i + 1, total);
    const dataUrl = await renderSlideToDataUrl({
      slide: manifest.slides[i],
      manifest,
      brand,
      brandLogoUrl,
      playsById,
      thumbnails,
      slideNumber: i + 1,
      totalSlides: total,
    });

    if (i > 0) {
      pdf.addPage([10, 5.625], 'landscape');
    }
    pdf.addImage(dataUrl, 'PNG', 0, 0, 10, 5.625, undefined, 'FAST');
  }

  const fileName = sanitizePdfFileName(manifest.title, manifest.teamLevel);
  pdf.save(fileName);
  return { fileName, pageCount: total };
}
