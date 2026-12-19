import type { BrandProfile, PlayDocument, PlaybookPlan } from '../types/playbook';
import { getPlayCategory } from './defaults';
import { sanitizePdfFileName } from './exportInstallPdf';
import { generateInstallManifestFromPlaybook, getPlaybookStats } from './playbookBuilder';
import { renderSlideToDataUrl } from './renderSlideToPng';

export interface ExportPlaybookPdfOptions {
  plan: PlaybookPlan;
  brand: BrandProfile;
  brandLogoUrl?: string;
  playsById: Record<string, PlayDocument>;
  thumbnails: Record<string, string>;
  includePlayCards: boolean;
  onProgress?: (current: number, total: number, stageLabel: string) => void;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [15, 34, 61];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Generates a branded 16:9 landscape PDF containing the Season Install Schedule matrix
 * and optionally every rendered play card organized by Install Phase & Section.
 */
export async function exportPlaybookToPdf(
  opts: ExportPlaybookPdfOptions,
): Promise<{ fileName: string; pageCount: number }> {
  const { plan, brand, brandLogoUrl, playsById, thumbnails, includePlayCards, onProgress } = opts;
  const { jsPDF } = await import('jspdf');

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'in',
    format: [10, 5.625],
    compress: true,
  });

  const [pr, pg, pb] = hexToRgb(brand.primaryColor);
  const [ar, ag, ab] = hexToRgb(brand.accentColor);
  const stats = getPlaybookStats(plan, playsById);

  const drawScheduleHeader = (subtitle: string) => {
    pdf.setFillColor(pr, pg, pb);
    pdf.rect(0, 0, 10, 0.78, 'F');
    pdf.setFillColor(ar, ag, ab);
    pdf.rect(0, 0.78, 10, 0.06, 'F');

    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(17);
    pdf.text(plan.title.toUpperCase(), 0.4, 0.36);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.text(`${brand.name}  •  ${plan.teamLevel}  •  ${plan.season}  •  ${subtitle}`, 0.4, 0.6);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.text(
      `${plan.phases.length} Phases  |  ${stats.uniquePlayCount} Unique Plays`,
      9.6,
      0.46,
      { align: 'right' },
    );
  };

  onProgress?.(1, 1, 'Rendering install schedule...');

  // Schedule Summary Pages (up to 4 phase columns per page)
  const phasesPerPage = 4;
  const phaseChunks: Array<typeof plan.phases> = [];
  for (let i = 0; i < plan.phases.length; i += phasesPerPage) {
    phaseChunks.push(plan.phases.slice(i, i + phasesPerPage));
  }
  if (phaseChunks.length === 0) {
    phaseChunks.push([]);
  }

  let pageCount = 0;

  for (let chunkIdx = 0; chunkIdx < phaseChunks.length; chunkIdx += 1) {
    if (pageCount > 0) {
      pdf.addPage([10, 5.625], 'landscape');
    }
    pageCount += 1;

    const chunk = phaseChunks[chunkIdx];
    const pageLabel =
      phaseChunks.length > 1
        ? `Install Schedule (${chunkIdx + 1}/${phaseChunks.length})`
        : 'Master Install Schedule';
    drawScheduleHeader(pageLabel);

    pdf.setFillColor(248, 250, 252);
    pdf.rect(0, 0.84, 10, 4.785, 'F');

    if (chunk.length === 0) {
      pdf.setTextColor(100, 116, 139);
      pdf.setFontSize(12);
      pdf.text('No install phases scheduled yet.', 5, 3, { align: 'center' });
      continue;
    }

    const marginX = 0.35;
    const gap = 0.16;
    const colW = (10 - marginX * 2 - gap * (chunk.length - 1)) / chunk.length;
    const topY = 1.02;
    const maxY = 5.36;

    chunk.forEach((phase, colIdx) => {
      const x = marginX + colIdx * (colW + gap);
      let y = topY;

      // Phase Header Box
      pdf.setFillColor(pr, pg, pb);
      pdf.roundedRect(x, y, colW, 0.44, 0.05, 0.05, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11);
      pdf.text(phase.name.slice(0, 28), x + 0.1, y + 0.2);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      const count = stats.phaseCounts[phase.id] ?? 0;
      const metaParts = [`${count} play${count === 1 ? '' : 's'}`];
      if (phase.targetDate?.trim()) metaParts.unshift(phase.targetDate.trim());
      pdf.text(metaParts.join(' • '), x + 0.1, y + 0.36);

      y += 0.54;

      for (const section of phase.sections) {
        const validPlays = section.playIds
          .map((id) => playsById[id])
          .filter((p): p is PlayDocument => Boolean(p));

        if (y + 0.28 > maxY) break;

        pdf.setFillColor(226, 232, 240);
        pdf.rect(x, y, colW, 0.21, 'F');
        pdf.setTextColor(pr, pg, pb);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.8);
        pdf.text(
          `${section.name.toUpperCase()} (${validPlays.length})`,
          x + 0.07,
          y + 0.14,
        );
        y += 0.25;

        if (validPlays.length === 0) {
          pdf.setTextColor(148, 163, 184);
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(7.2);
          pdf.text('— None scheduled', x + 0.08, y + 0.1);
          y += 0.18;
        } else {
          for (const p of validPlays) {
            if (y + 0.17 > maxY) {
              pdf.setTextColor(ar, ag, ab);
              pdf.setFont('helvetica', 'italic');
              pdf.setFontSize(7);
              pdf.text('+ more (see play cards)...', x + 0.08, y + 0.1);
              y = maxY + 1;
              break;
            }
            pdf.setTextColor(15, 23, 42);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7.6);
            const line = p.metadata.name.slice(0, 32);
            pdf.text(`• ${line}`, x + 0.06, y + 0.1);

            pdf.setTextColor(100, 116, 139);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.5);
            const cat = getPlayCategory(p.metadata);
            pdf.text(
              `${cat} • ${p.metadata.personnel}`,
              x + colW - 0.06,
              y + 0.1,
              { align: 'right' },
            );
            y += 0.175;
          }
        }
        y += 0.07;
      }
    });
  }

  // Optional Full Slide Binder (Phase Dividers + Section Dividers + Play Cards)
  if (includePlayCards) {
    const fullManifest = generateInstallManifestFromPlaybook({ plan, playsById });
    const slidesToRender = fullManifest.slides.slice(1); // Skip duplicate cover (schedule page leads)
    const total = slidesToRender.length;

    for (let i = 0; i < total; i += 1) {
      onProgress?.(i + 1, total, `Rendering slide ${i + 1} of ${total}...`);
      const dataUrl = await renderSlideToDataUrl({
        slide: slidesToRender[i],
        manifest: fullManifest,
        brand,
        brandLogoUrl,
        playsById,
        thumbnails,
        slideNumber: i + 1,
        totalSlides: total,
      });
      pdf.addPage([10, 5.625], 'landscape');
      pdf.addImage(dataUrl, 'PNG', 0, 0, 10, 5.625, undefined, 'FAST');
      pageCount += 1;
    }
  }

  const suffix = includePlayCards ? 'full-playbook' : 'install-schedule';
  const fileName = sanitizePdfFileName(`${plan.title}-${suffix}`, plan.teamLevel);
  pdf.save(fileName);
  return { fileName, pageCount };
}
