import type { BrandProfile, PlayDocument, PlaybookPlan } from '../types/playbook';
import { getPlayCategory } from './defaults';
import { sanitizePdfFileName } from './exportInstallPdf';
import {
  buildFormationConceptMatrix,
  describeGroupSlidePlan,
  generateInstallManifestFromPlaybook,
  getPlaybookStats,
  getPrimaryFormationLabel,
} from './playbookBuilder';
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
 * Generates a branded 16:9 landscape PDF containing the Formation x Concept Matrix,
 * Concept Bucket breakdown pages, and optionally every rendered play card.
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
  const matrix = buildFormationConceptMatrix(plan, playsById);

  const drawHeader = (subtitle: string) => {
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

    const metricParts = [
      `${plan.phases.length} Bucket${plan.phases.length === 1 ? '' : 's'}`,
      `${stats.uniquePlayCount} Unique Play${stats.uniquePlayCount === 1 ? '' : 's'}`,
    ];
    if (matrix.totalSlides > 0) {
      metricParts.push(
        `${matrix.totalSlides} Slide${matrix.totalSlides === 1 ? '' : 's'}`,
      );
    }
    if (plan.selectedFormations && plan.selectedFormations.length > 0) {
      metricParts.unshift(
        `${plan.selectedFormations.length} Formation${plan.selectedFormations.length === 1 ? '' : 's'}`,
      );
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.8);
    pdf.text(metricParts.join('  |  '), 9.6, 0.46, { align: 'right' });
  };

  let pageCount = 0;

  // 1. Formation x Concept Coverage Matrix Pages (when formations and plays exist)
  const nonEmptyGroups = matrix.buckets.flatMap((b) =>
    b.groups
      .filter((g) => g.playIds.length > 0)
      .map((g) => ({ bucket: b, group: g })),
  );
  const useGroupColumns = nonEmptyGroups.length > 0 && nonEmptyGroups.length <= 8;
  const matrixCols = useGroupColumns
    ? nonEmptyGroups.map((entry) => ({
        key: `${entry.bucket.bucketId}::${entry.group.sectionId}`,
        title: entry.group.sectionName,
        subtitle: `${entry.bucket.bucketName} · ${entry.group.slidePlan.badgeLabel}`,
        getPlays: (formation: string) =>
          matrix.getPlaysForGroupCell(
            formation,
            entry.bucket.bucketId,
            entry.group.sectionId,
          ),
      }))
    : matrix.buckets.map((b) => ({
        key: b.bucketId,
        title: b.bucketName,
        subtitle: `${b.bucketCategory ?? 'Bucket'} · ${b.slideCount}s`,
        getPlays: (formation: string) => matrix.getPlaysForBucketCell(formation, b.bucketId),
      }));

  if (matrix.formations.length > 0 && matrixCols.length > 0 && stats.uniquePlayCount > 0) {
    onProgress?.(1, 1, 'Rendering formation × concept matrix...');
    const colsPerPage = 7;
    const rowsPerPage = 9;
    const colChunks: Array<typeof matrixCols> = [];
    for (let c = 0; c < matrixCols.length; c += colsPerPage) {
      colChunks.push(matrixCols.slice(c, c + colsPerPage));
    }
    const rowChunks: Array<string[]> = [];
    for (let r = 0; r < matrix.formations.length; r += rowsPerPage) {
      rowChunks.push(matrix.formations.slice(r, r + rowsPerPage));
    }

    for (let rc = 0; rc < rowChunks.length; rc += 1) {
      for (let cc = 0; cc < colChunks.length; cc += 1) {
        if (pageCount > 0) pdf.addPage([10, 5.625], 'landscape');
        pageCount += 1;
        drawHeader(
          colChunks.length > 1 || rowChunks.length > 1
            ? `Formation × Concept Matrix (${rc + 1}.${cc + 1})`
            : 'Formation × Concept Matrix',
        );

        pdf.setFillColor(248, 250, 252);
        pdf.rect(0, 0.84, 10, 4.785, 'F');

        const cols = colChunks[cc];
        const rows = rowChunks[rc];
        const marginX = 0.35;
        const startY = 1.02;
        const labelColW = 1.65;
        const colW = (10 - marginX * 2 - labelColW) / cols.length;
        const headerH = 0.46;
        const rowH = Math.min(0.46, (4.25 - headerH) / Math.max(1, rows.length));

        // Table Header Row
        pdf.setFillColor(pr, pg, pb);
        pdf.rect(marginX, startY, labelColW, headerH, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8.5);
        pdf.text('FORMATION', marginX + 0.1, startY + 0.27);

        cols.forEach((col, i) => {
          const x = marginX + labelColW + i * colW;
          pdf.setFillColor(pr, pg, pb);
          pdf.rect(x, startY, colW, headerH, 'F');
          pdf.setDrawColor(255, 255, 255);
          pdf.setLineWidth(0.01);
          pdf.line(x, startY, x, startY + headerH);

          pdf.setTextColor(255, 255, 255);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8);
          pdf.text(col.title.slice(0, 18), x + colW / 2, startY + 0.21, {
            align: 'center',
          });
          if (col.subtitle) {
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.2);
            pdf.text(col.subtitle.slice(0, 22), x + colW / 2, startY + 0.36, {
              align: 'center',
            });
          }
        });

        // Rows
        rows.forEach((formation, rIdx) => {
          const y = startY + headerH + rIdx * rowH;
          if (rIdx % 2 === 1) {
            pdf.setFillColor(241, 245, 249);
            pdf.rect(marginX, y, 10 - marginX * 2, rowH, 'F');
          } else {
            pdf.setFillColor(255, 255, 255);
            pdf.rect(marginX, y, 10 - marginX * 2, rowH, 'F');
          }

          pdf.setDrawColor(203, 213, 225);
          pdf.setLineWidth(0.008);
          pdf.rect(marginX, y, labelColW, rowH, 'S');
          pdf.setTextColor(pr, pg, pb);
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(8.2);
          pdf.text(formation.slice(0, 22), marginX + 0.08, y + rowH / 2 + 0.03);

          cols.forEach((col, cIdx) => {
            const x = marginX + labelColW + cIdx * colW;
            const cellPlays = col.getPlays(formation);
            if (cellPlays.length > 0) {
              pdf.setFillColor(236, 253, 245);
              pdf.rect(x, y, colW, rowH, 'F');
            }
            pdf.setDrawColor(203, 213, 225);
            pdf.rect(x, y, colW, rowH, 'S');

            if (cellPlays.length === 0) {
              pdf.setTextColor(148, 163, 184);
              pdf.setFont('helvetica', 'normal');
              pdf.setFontSize(7.5);
              pdf.text('—', x + colW / 2, y + rowH / 2 + 0.02, { align: 'center' });
            } else {
              pdf.setTextColor(15, 23, 42);
              pdf.setFont('helvetica', 'bold');
              pdf.setFontSize(6.4);
              const maxLines = rowH >= 0.42 ? 2 : 1;
              cellPlays.slice(0, maxLines).forEach((p, lineIdx) => {
                const suffix =
                  lineIdx === maxLines - 1 && cellPlays.length > maxLines
                    ? ` +${cellPlays.length - maxLines}`
                    : '';
                const text = `${p.metadata.name.slice(0, 17)}${suffix}`;
                const ly =
                  maxLines === 1 || cellPlays.length === 1
                    ? y + rowH / 2 + 0.02
                    : y + 0.16 + lineIdx * 0.14;
                pdf.text(text, x + 0.06, ly);
              });
            }
          });
        });
      }
    }
  }

  // 2. Concept Bucket Breakdown Pages (up to 4 buckets per page)
  onProgress?.(1, 1, 'Rendering concept bucket breakdown...');

  const bucketsPerPage = 4;
  const bucketChunks: Array<typeof plan.phases> = [];
  for (let i = 0; i < plan.phases.length; i += bucketsPerPage) {
    bucketChunks.push(plan.phases.slice(i, i + bucketsPerPage));
  }
  if (bucketChunks.length === 0) {
    bucketChunks.push([]);
  }

  for (let chunkIdx = 0; chunkIdx < bucketChunks.length; chunkIdx += 1) {
    if (pageCount > 0) {
      pdf.addPage([10, 5.625], 'landscape');
    }
    pageCount += 1;

    const chunk = bucketChunks[chunkIdx];
    const pageLabel =
      bucketChunks.length > 1
        ? `Concept Buckets (${chunkIdx + 1}/${bucketChunks.length})`
        : 'Concept Bucket Breakdown';
    drawHeader(pageLabel);

    pdf.setFillColor(248, 250, 252);
    pdf.rect(0, 0.84, 10, 4.785, 'F');

    if (chunk.length === 0) {
      pdf.setTextColor(100, 116, 139);
      pdf.setFontSize(12);
      pdf.text('No concept buckets created yet.', 5, 3, { align: 'center' });
      continue;
    }

    const marginX = 0.35;
    const gap = 0.16;
    const colW = (10 - marginX * 2 - gap * (chunk.length - 1)) / chunk.length;
    const topY = 1.02;
    const maxY = 5.36;

    chunk.forEach((bucket, colIdx) => {
      const x = marginX + colIdx * (colW + gap);
      let y = topY;

      // Bucket Header Box
      pdf.setFillColor(pr, pg, pb);
      pdf.roundedRect(x, y, colW, 0.44, 0.05, 0.05, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.text(bucket.name.slice(0, 26), x + 0.1, y + 0.2);

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.2);
      const count = stats.phaseCounts[bucket.id] ?? 0;
      const metaParts = [`${count} play${count === 1 ? '' : 's'}`];
      if (bucket.bucketCategory) metaParts.unshift(bucket.bucketCategory);
      if (bucket.targetDate?.trim()) metaParts.push(bucket.targetDate.trim());
      pdf.text(metaParts.join(' • ').slice(0, 40), x + 0.1, y + 0.36);

      y += 0.54;

      for (const section of bucket.sections) {
        const validPlays = section.playIds
          .map((id) => playsById[id])
          .filter((p): p is PlayDocument => Boolean(p));
        const sectionPlan = describeGroupSlidePlan(section, validPlays.length);

        if (y + 0.28 > maxY) break;

        pdf.setFillColor(226, 232, 240);
        pdf.rect(x, y, colW, 0.21, 'F');
        pdf.setTextColor(pr, pg, pb);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.2);
        const headerText = `${section.name.toUpperCase()} (${validPlays.length}) · ${sectionPlan.badgeLabel}`;
        pdf.text(headerText.slice(0, 40), x + 0.07, y + 0.14);
        y += 0.25;

        if (validPlays.length === 0) {
          pdf.setTextColor(148, 163, 184);
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(7.2);
          pdf.text('— None added', x + 0.08, y + 0.1);
          y += 0.18;
        } else {
          for (const p of validPlays) {
            if (y + 0.175 > maxY) {
              pdf.setTextColor(ar, ag, ab);
              pdf.setFont('helvetica', 'italic');
              pdf.setFontSize(7);
              pdf.text('+ more (see play cards)...', x + 0.08, y + 0.1);
              y = maxY + 1;
              break;
            }
            pdf.setTextColor(15, 23, 42);
            pdf.setFont('helvetica', 'bold');
            pdf.setFontSize(7.2);
            pdf.text(`• ${p.metadata.name.slice(0, 22)}`, x + 0.06, y + 0.1);

            pdf.setTextColor(100, 116, 139);
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(6.2);
            const formationLabel = getPrimaryFormationLabel(p);
            const rightLabel =
              formationLabel && formationLabel !== 'Unassigned'
                ? formationLabel.slice(0, 14)
                : getPlayCategory(p.metadata);
            pdf.text(
              `${rightLabel} • ${p.metadata.personnel}`,
              x + colW - 0.06,
              y + 0.1,
              { align: 'right' },
            );
            y += 0.175;
          }
        }
        const trimmedNotes = section.notes?.trim();
        if (trimmedNotes && y + 0.14 <= maxY) {
          pdf.setTextColor(100, 116, 139);
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(6.2);
          pdf.text(`Note: ${trimmedNotes.slice(0, 46)}`, x + 0.08, y + 0.09);
          y += 0.14;
        }
        y += 0.07;
      }
    });
  }

  // 3. Optional Full Slide Binder (Bucket Dividers + Group Dividers + Play Cards)
  if (includePlayCards) {
    const fullManifest = generateInstallManifestFromPlaybook({ plan, playsById });
    const slidesToRender = fullManifest.slides.slice(1);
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

  const suffix = includePlayCards ? 'full-playbook' : 'concept-matrix';
  const fileName = sanitizePdfFileName(`${plan.title}-${suffix}`, plan.teamLevel);
  pdf.save(fileName);
  return { fileName, pageCount };
}
