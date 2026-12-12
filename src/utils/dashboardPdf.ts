import { jsPDF } from 'jspdf';
import type { Lang } from '../i18n/translations.ts';
import {
  computeMention,
  computeRanks,
  computeStudentAverage,
  type GradeSheetData,
} from '../types/gradeSheet.ts';

export interface HistogramBin {
  id: string;
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface SectorSlice {
  id: string;
  label: string;
  count: number;
  percent: number;
  color: string;
}

export interface ComputedGradeStats {
  scale: number;
  total: number;
  graded: number;
  absent: number;
  classAvg: number | null;
  median: number | null;
  highest: { value: number; name: string } | null;
  lowest: { value: number; name: string } | null;
  passCount: number;
  passRate: number | null;
  thresholdDisplay: number;
  histogramBins: HistogramBin[];
  sectorSlices: SectorSlice[];
}

function formatBound(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function buildGradeStats(data: GradeSheetData, lang: Lang): ComputedGradeStats {
  const scale = data.metadata.baremeParDefaut > 0 ? data.metadata.baremeParDefaut : 10;

  const scored = data.students
    .map((s) => ({
      student: s,
      name: `${s.nom} ${s.prenom}`.trim() || `#${s.numero}`,
      avg: computeStudentAverage(s, data.columns, scale),
    }))
    .filter(
      (item): item is { student: typeof item.student; name: string; avg: number } =>
        item.avg !== null
    );

  const total = data.students.length;
  const graded = scored.length;
  const absent = Math.max(0, total - graded);
  const thresholdDisplay = Math.round((scale / 2) * 100) / 100;

  const t50 = scale * 0.5;
  const t60 = scale * 0.6;
  const t70 = scale * 0.7;
  const t80 = scale * 0.8;

  const binDefs = [
    { id: 'b0', label: `< ${formatBound(t50)}`, color: '#EF4444', match: (v: number) => v < t50 },
    {
      id: 'b1',
      label: `${formatBound(t50)}–${formatBound(t60)}`,
      color: '#F59E0B',
      match: (v: number) => v >= t50 && v < t60,
    },
    {
      id: 'b2',
      label: `${formatBound(t60)}–${formatBound(t70)}`,
      color: '#0EA5E9',
      match: (v: number) => v >= t60 && v < t70,
    },
    {
      id: 'b3',
      label: `${formatBound(t70)}–${formatBound(t80)}`,
      color: '#14B8A6',
      match: (v: number) => v >= t70 && v < t80,
    },
    {
      id: 'b4',
      label: `${formatBound(t80)}–${formatBound(scale)}`,
      color: '#047857',
      match: (v: number) => v >= t80,
    },
  ];

  const sectorDefs = [
    {
      id: 'below',
      label: lang === 'ar' ? 'دون المعدل (< 50%)' : 'Insuffisant (< 50%)',
      color: '#EF4444',
    },
    {
      id: 'passable',
      label: lang === 'ar' ? 'متوسط (50–59%)' : 'Passable (50–59%)',
      color: '#F59E0B',
    },
    {
      id: 'assezBien',
      label: lang === 'ar' ? 'حسن (60–69%)' : 'Assez bien (60–69%)',
      color: '#0EA5E9',
    },
    {
      id: 'bienPlus',
      label: lang === 'ar' ? 'جيد فأكثر (≥ 70%)' : 'Bien & + (≥ 70%)',
      color: '#047857',
    },
  ];

  if (graded === 0) {
    return {
      scale,
      total,
      graded,
      absent,
      classAvg: null,
      median: null,
      highest: null,
      lowest: null,
      passCount: 0,
      passRate: null,
      thresholdDisplay,
      histogramBins: binDefs.map((b) => ({
        id: b.id,
        label: b.label,
        count: 0,
        percent: 0,
        color: b.color,
      })),
      sectorSlices: sectorDefs.map((s) => ({
        id: s.id,
        label: s.label,
        count: 0,
        percent: 0,
        color: s.color,
      })),
    };
  }

  const sorted = [...scored].sort((a, b) => a.avg - b.avg);
  const sum = sorted.reduce((acc, cur) => acc + cur.avg, 0);
  const classAvg = Math.round((sum / graded) * 100) / 100;

  const mid = Math.floor(graded / 2);
  const medianVal =
    graded % 2 === 0 ? (sorted[mid - 1].avg + sorted[mid].avg) / 2 : sorted[mid].avg;
  const median = Math.round(medianVal * 100) / 100;

  const lowEntry = sorted[0];
  const highEntry = sorted[sorted.length - 1];

  const passCount = sorted.filter((item) => item.avg >= t50).length;
  const passRate = Math.round((passCount / graded) * 100);

  const histogramBins: HistogramBin[] = binDefs.map((def) => {
    const count = sorted.filter((item) => def.match(item.avg)).length;
    return {
      id: def.id,
      label: def.label,
      count,
      percent: Math.round((count / graded) * 100),
      color: def.color,
    };
  });

  let below = 0;
  let passable = 0;
  let assezBien = 0;
  let bienPlus = 0;
  for (const item of sorted) {
    const ratio = item.avg / scale;
    if (ratio < 0.5) below++;
    else if (ratio < 0.6) passable++;
    else if (ratio < 0.7) assezBien++;
    else bienPlus++;
  }

  const sectorCounts: Record<string, number> = {
    below,
    passable,
    assezBien,
    bienPlus,
  };

  const sectorSlices: SectorSlice[] = sectorDefs.map((def) => {
    const count = sectorCounts[def.id] ?? 0;
    return {
      id: def.id,
      label: def.label,
      count,
      percent: Math.round((count / graded) * 100),
      color: def.color,
    };
  });

  return {
    scale,
    total,
    graded,
    absent,
    classAvg,
    median,
    highest: { value: highEntry.avg, name: highEntry.name },
    lowest: { value: lowEntry.avg, name: lowEntry.name },
    passCount,
    passRate,
    thresholdDisplay,
    histogramBins,
    sectorSlices,
  };
}

function loadImageOptional(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

function drawTruncatedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign,
  dir: 'ltr' | 'rtl'
) {
  ctx.save();
  ctx.direction = dir;
  ctx.textAlign = align;
  let display = text;
  if (ctx.measureText(display).width > maxWidth && maxWidth > 16) {
    while (display.length > 1 && ctx.measureText(`${display}…`).width > maxWidth) {
      display = display.slice(0, -1);
    }
    display = `${display}…`;
  }
  ctx.fillText(display, x, y);
  ctx.restore();
}

function slugifyFilePart(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u0600-\u06FF_-]/gi, '')
    .slice(0, 36);
}

export async function exportDashboardReportPdf(
  data: GradeSheetData,
  lang: Lang
): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading timeout
    }
  }

  const isAr = lang === 'ar';
  const dir: 'rtl' | 'ltr' = isAr ? 'rtl' : 'ltr';
  const fontPrimary = isAr
    ? '"Cairo", "Tajawal", sans-serif'
    : '"Plus Jakarta Sans", "Cairo", sans-serif';
  const fontMono = '"IBM Plex Mono", monospace';

  const stats = buildGradeStats(data, lang);
  const ranks = computeRanks(data.students, data.columns, stats.scale);
  const logoImg = await loadImageOptional('/pwa-192x192.png');

  // High-DPI A4 portrait canvas (150 DPI)
  const PAGE_W = 1240;
  const PAGE_H = 1754;
  const MARGIN = 56;
  const CONTENT_W = PAGE_W - MARGIN * 2;
  const FOOTER_H = 44;

  const createPageCanvas = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');

    // White sheet background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Top Algerian flag tri-tone bar (Emerald, White, Crimson)
    ctx.fillStyle = '#006233';
    ctx.fillRect(0, 0, PAGE_W * 0.47, 8);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(PAGE_W * 0.47, 0, PAGE_W * 0.47, 8);
    ctx.fillStyle = '#D21034';
    ctx.fillRect(PAGE_W * 0.94, 0, PAGE_W * 0.06, 8);

    return { canvas, ctx };
  };

  const pages: HTMLCanvasElement[] = [];
  let current = createPageCanvas();
  pages.push(current.canvas);
  let ctx = current.ctx;
  let y = 38;

  // --- Header Band ---
  const headerH = 104;
  fillRoundRect(ctx, MARGIN, y, CONTENT_W, headerH, 14, '#F8FAFC', '#E2E8F0', 1.5);

  const logoSize = 56;
  const logoX = isAr ? PAGE_W - MARGIN - 20 - logoSize : MARGIN + 20;
  const logoY = y + 24;
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(logoX, logoY, logoSize, logoSize, 12);
    ctx.clip();
    ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
    ctx.restore();
  } else {
    fillRoundRect(ctx, logoX, logoY, logoSize, logoSize, 12, '#047857');
  }

  const textAnchorX = isAr ? logoX - 18 : logoX + logoSize + 18;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#047857';
  ctx.font = `700 18px ${fontPrimary}`;
  drawTruncatedText(
    ctx,
    isAr ? 'ماسح النقط الذكي · SmartRelevéScan' : 'SmartRelevéScan · ماسح النقط الذكي',
    textAnchorX,
    y + 34,
    CONTENT_W - 340,
    isAr ? 'right' : 'left',
    dir
  );

  ctx.fillStyle = '#0F172A';
  ctx.font = `800 24px ${fontPrimary}`;
  drawTruncatedText(
    ctx,
    isAr ? 'التقرير الإحصائي لنتائج القسم' : 'Rapport Statistique de la Classe',
    textAnchorX,
    y + 68,
    CONTENT_W - 340,
    isAr ? 'right' : 'left',
    dir
  );

  // Date & Scale pill on opposite corner
  const dateStr = new Intl.DateTimeFormat(isAr ? 'ar-DZ' : 'fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const oppositeX = isAr ? MARGIN + 20 : PAGE_W - MARGIN - 20;
  ctx.fillStyle = '#475569';
  ctx.font = `500 14px ${fontPrimary}`;
  drawTruncatedText(ctx, dateStr, oppositeX, y + 36, 220, isAr ? 'left' : 'right', dir);

  ctx.fillStyle = '#006233';
  ctx.font = `700 16px ${fontMono}`;
  drawTruncatedText(
    ctx,
    isAr ? `السلم /${stats.scale}` : `Barème /${stats.scale}`,
    oppositeX,
    y + 68,
    220,
    isAr ? 'left' : 'right',
    dir
  );

  y += headerH + 18;

  // --- Metadata strip ---
  const metaParts: string[] = [];
  if (data.metadata.etablissement) {
    metaParts.push(`${isAr ? 'المؤسسة' : 'Établissement'} : ${data.metadata.etablissement}`);
  }
  if (data.metadata.classe) {
    metaParts.push(`${isAr ? 'القسم' : 'Classe'} : ${data.metadata.classe}`);
  }
  if (data.metadata.matiere) {
    metaParts.push(`${isAr ? 'المادة' : 'Matière'} : ${data.metadata.matiere}`);
  }
  if (data.metadata.periode) {
    metaParts.push(`${isAr ? 'الفصل' : 'Période'} : ${data.metadata.periode}`);
  }
  if (data.metadata.professeur) {
    metaParts.push(`${isAr ? 'الأستاذ' : 'Professeur'} : ${data.metadata.professeur}`);
  }

  if (metaParts.length > 0) {
    const metaH = 44;
    fillRoundRect(ctx, MARGIN, y, CONTENT_W, metaH, 10, '#ECFDF5', '#A7F3D0', 1);
    ctx.fillStyle = '#065F46';
    ctx.font = `600 15px ${fontPrimary}`;
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      metaParts.join('   ·   '),
      isAr ? PAGE_W - MARGIN - 16 : MARGIN + 16,
      y + metaH / 2,
      CONTENT_W - 32,
      isAr ? 'right' : 'left',
      dir
    );
    y += metaH + 18;
  }

  // --- 4 KPI Summary Cards ---
  const kpiGap = 16;
  const kpiW = (CONTENT_W - kpiGap * 3) / 4;
  const kpiH = 114;

  const kpis = [
    {
      label: isAr ? 'المعدل العام' : 'Moyenne classe',
      value: stats.classAvg !== null ? `${stats.classAvg.toFixed(2)} / ${stats.scale}` : '—',
      sub:
        stats.median !== null
          ? isAr
            ? `الوسيط: ${stats.median.toFixed(2)}`
            : `Médiane : ${stats.median.toFixed(2)}`
          : `${stats.total} ${isAr ? 'تلميذ' : 'élèves'}`,
      accent: '#0F172A',
      bg: '#FFFFFF',
      border: '#CBD5E1',
    },
    {
      label: isAr ? 'أعلى نقطة' : 'Note la plus haute',
      value: stats.highest !== null ? `${stats.highest.value.toFixed(2)} / ${stats.scale}` : '—',
      sub: stats.highest?.name || '—',
      accent: '#047857',
      bg: '#F0FDF4',
      border: '#BBF7D0',
    },
    {
      label: isAr ? 'أدنى نقطة' : 'Note la plus basse',
      value: stats.lowest !== null ? `${stats.lowest.value.toFixed(2)} / ${stats.scale}` : '—',
      sub: stats.lowest?.name || '—',
      accent: '#B45309',
      bg: '#FFFBEB',
      border: '#FDE68A',
    },
    {
      label: isAr ? 'نسبة النجاح' : 'Taux de réussite',
      value: stats.passRate !== null ? `${stats.passRate}%` : '—',
      sub:
        stats.graded > 0
          ? `${stats.passCount}/${stats.graded} (≥ ${stats.thresholdDisplay})`
          : isAr
          ? 'لا توجد نقط'
          : 'Aucune note',
      accent: '#0369A1',
      bg: '#F0F9FF',
      border: '#BAE6FD',
    },
  ];

  const orderedKpis = isAr ? [...kpis].reverse() : kpis;
  orderedKpis.forEach((kpi, idx) => {
    const kx = MARGIN + idx * (kpiW + kpiGap);
    fillRoundRect(ctx, kx, y, kpiW, kpiH, 12, kpi.bg, kpi.border, 1.5);
    const padX = isAr ? kx + kpiW - 16 : kx + 16;
    const align: CanvasTextAlign = isAr ? 'right' : 'left';

    ctx.fillStyle = '#64748B';
    ctx.font = `600 14px ${fontPrimary}`;
    ctx.textBaseline = 'middle';
    drawTruncatedText(ctx, kpi.label, padX, y + 26, kpiW - 32, align, dir);

    ctx.fillStyle = kpi.accent;
    ctx.font = `700 24px ${fontMono}`;
    drawTruncatedText(ctx, kpi.value, padX, y + 60, kpiW - 32, align, 'ltr');

    ctx.fillStyle = '#475569';
    ctx.font = `500 13px ${fontPrimary}`;
    drawTruncatedText(ctx, kpi.sub, padX, y + 92, kpiW - 32, align, dir);
  });

  y += kpiH + 22;

  // --- Charts Row (Histogram + Sector Chart) ---
  if (stats.graded > 0) {
    const chartRowH = 290;
    const histW = Math.round(CONTENT_W * 0.57);
    const gap = 18;
    const sectorW = CONTENT_W - histW - gap;

    const histX = isAr ? MARGIN + sectorW + gap : MARGIN;
    const sectorX = isAr ? MARGIN : MARGIN + histW + gap;

    // 1. Histogram Card
    fillRoundRect(ctx, histX, y, histW, chartRowH, 14, '#FFFFFF', '#CBD5E1', 1.5);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${fontPrimary}`;
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      isAr ? 'مدرج تكراري لتوزيع النقط' : 'Histogramme de répartition des notes',
      isAr ? histX + histW - 20 : histX + 20,
      y + 28,
      histW - 40,
      isAr ? 'right' : 'left',
      dir
    );

    const plotLeft = histX + 46;
    const plotRight = histX + histW - 24;
    const plotTop = y + 62;
    const plotBottom = y + chartRowH - 48;
    const plotW = plotRight - plotLeft;
    const plotH = plotBottom - plotTop;
    const maxCount = Math.max(1, ...stats.histogramBins.map((b) => b.count));

    // Gridlines
    ctx.save();
    for (let step = 0; step <= 4; step++) {
      const gy = plotBottom - (plotH * step) / 4;
      ctx.strokeStyle = step === 0 ? '#94A3B8' : '#E2E8F0';
      ctx.lineWidth = step === 0 ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, gy);
      ctx.lineTo(plotRight, gy);
      ctx.stroke();

      const tickVal = Math.round((maxCount * step) / 4);
      ctx.fillStyle = '#64748B';
      ctx.font = `500 12px ${fontMono}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(tickVal), plotLeft - 10, gy);
    }
    ctx.restore();

    const binCount = stats.histogramBins.length;
    const slotW = plotW / binCount;
    const barW = Math.min(54, slotW * 0.56);

    stats.histogramBins.forEach((bin, idx) => {
      const bx = plotLeft + idx * slotW + (slotW - barW) / 2;
      const barH = bin.count > 0 ? Math.max(6, (bin.count / maxCount) * plotH) : 0;
      const by = plotBottom - barH;

      if (barH > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, [7, 7, 0, 0]);
        ctx.fillStyle = bin.color;
        ctx.fill();
        ctx.restore();
      }

      // Value above bar
      ctx.fillStyle = bin.count > 0 ? '#0F172A' : '#94A3B8';
      ctx.font = `700 13px ${fontMono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(bin.count), bx + barW / 2, by - 6);

      // X-axis label
      ctx.fillStyle = '#475569';
      ctx.font = `600 12px ${fontMono}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(bin.label, bx + barW / 2, plotBottom + 10);
    });

    // 2. Sector (Donut) Card
    fillRoundRect(ctx, sectorX, y, sectorW, chartRowH, 14, '#FFFFFF', '#CBD5E1', 1.5);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${fontPrimary}`;
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      isAr ? 'توزيع النسب (دائري)' : 'Répartition en secteur',
      isAr ? sectorX + sectorW - 20 : sectorX + 20,
      y + 28,
      sectorW - 40,
      isAr ? 'right' : 'left',
      dir
    );

    const cx = sectorX + sectorW * 0.3;
    const cy = y + 168;
    const outerR = 76;
    const innerR = 46;
    let startAngle = -Math.PI / 2;

    stats.sectorSlices.forEach((slice) => {
      if (slice.count <= 0) return;
      const sweep = (slice.count / stats.graded) * Math.PI * 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, startAngle, startAngle + sweep);
      ctx.arc(cx, cy, innerR, startAngle + sweep, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
      startAngle += sweep;
    });

    // Center percentage inside donut
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 22px ${fontMono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${stats.passRate ?? 0}%`, cx, cy - 8);

    ctx.fillStyle = '#64748B';
    ctx.font = `600 12px ${fontPrimary}`;
    drawTruncatedText(
      ctx,
      isAr ? 'نسبة النجاح' : 'Réussite',
      cx,
      cy + 16,
      78,
      'center',
      dir
    );

    // Legend next to donut
    const legendX = sectorX + sectorW * 0.56;
    const legendW = sectorW - (legendX - sectorX) - 16;
    stats.sectorSlices.forEach((slice, idx) => {
      const ly = y + 86 + idx * 46;
      fillRoundRect(ctx, legendX, ly + 4, 12, 12, 3, slice.color);
      ctx.fillStyle = '#1E293B';
      ctx.font = `600 12px ${fontPrimary}`;
      ctx.textBaseline = 'middle';
      drawTruncatedText(
        ctx,
        slice.label,
        legendX + 20,
        ly + 9,
        legendW - 22,
        'left',
        dir
      );

      ctx.fillStyle = '#64748B';
      ctx.font = `600 12px ${fontMono}`;
      drawTruncatedText(
        ctx,
        `${slice.count} (${slice.percent}%)`,
        legendX + 20,
        ly + 27,
        legendW - 22,
        'left',
        'ltr'
      );
    });

    y += chartRowH + 22;
  }

  // --- Students Grade Table (Paginated across A4 pages) ---
  if (data.students.length > 0) {
    const visibleCols = data.columns.slice(0, 4);
    const numW = 54;
    const avgW = 104;
    const rankW = 66;
    const obsW = 172;
    const scoreColW = visibleCols.length > 0 ? Math.min(100, Math.floor(300 / visibleCols.length)) : 0;
    const nameW = CONTENT_W - numW - avgW - rankW - obsW - scoreColW * visibleCols.length;
    const rowH = 38;
    const thH = 42;

    const drawTableHeader = (startY: number) => {
      fillRoundRect(ctx, MARGIN, startY, CONTENT_W, thH, 8, '#047857');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 13px ${fontPrimary}`;
      ctx.textBaseline = 'middle';

      let cx = MARGIN;
      if (isAr) {
        // RTL visual order: Observation | Rank | Avg | Score Cols... | Name | #
        drawTruncatedText(ctx, 'الملاحظة', cx + obsW / 2, startY + thH / 2, obsW - 12, 'center', dir);
        cx += obsW;
        drawTruncatedText(ctx, 'الرتبة', cx + rankW / 2, startY + thH / 2, rankW - 10, 'center', dir);
        cx += rankW;
        drawTruncatedText(ctx, 'المعدل', cx + avgW / 2, startY + thH / 2, avgW - 10, 'center', dir);
        cx += avgW;
        [...visibleCols].reverse().forEach((col) => {
          drawTruncatedText(
            ctx,
            `${col.label} (/${col.maxScore})`,
            cx + scoreColW / 2,
            startY + thH / 2,
            scoreColW - 8,
            'center',
            dir
          );
          cx += scoreColW;
        });
        drawTruncatedText(
          ctx,
          'اللقب والاسم',
          cx + nameW - 14,
          startY + thH / 2,
          nameW - 24,
          'right',
          dir
        );
        cx += nameW;
        drawTruncatedText(ctx, 'ر', cx + numW / 2, startY + thH / 2, numW - 8, 'center', dir);
      } else {
        drawTruncatedText(ctx, 'N°', cx + numW / 2, startY + thH / 2, numW - 8, 'center', dir);
        cx += numW;
        drawTruncatedText(ctx, 'Nom & Prénom', cx + 14, startY + thH / 2, nameW - 24, 'left', dir);
        cx += nameW;
        visibleCols.forEach((col) => {
          drawTruncatedText(
            ctx,
            `${col.label} (/${col.maxScore})`,
            cx + scoreColW / 2,
            startY + thH / 2,
            scoreColW - 8,
            'center',
            dir
          );
          cx += scoreColW;
        });
        drawTruncatedText(ctx, 'Moyenne', cx + avgW / 2, startY + thH / 2, avgW - 10, 'center', dir);
        cx += avgW;
        drawTruncatedText(ctx, 'Rang', cx + rankW / 2, startY + thH / 2, rankW - 10, 'center', dir);
        cx += rankW;
        drawTruncatedText(ctx, 'Observation', cx + obsW / 2, startY + thH / 2, obsW - 12, 'center', dir);
      }
      return startY + thH;
    };

    const sectionTitleY = y;
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${fontPrimary}`;
    ctx.textBaseline = 'middle';
    drawTruncatedText(
      ctx,
      isAr ? 'قائمة نتائج التلاميذ' : 'Relevé détaillé des élèves',
      isAr ? PAGE_W - MARGIN : MARGIN,
      sectionTitleY + 12,
      CONTENT_W,
      isAr ? 'right' : 'left',
      dir
    );
    y += 30;
    y = drawTableHeader(y);

    data.students.forEach((student, idx) => {
      if (y + rowH > PAGE_H - MARGIN - FOOTER_H) {
        current = createPageCanvas();
        pages.push(current.canvas);
        ctx = current.ctx;
        y = 38;
        y = drawTableHeader(y);
      }

      const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      ctx.fillStyle = rowBg;
      ctx.fillRect(MARGIN, y, CONTENT_W, rowH);
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.strokeRect(MARGIN, y, CONTENT_W, rowH);

      const avg = computeStudentAverage(student, data.columns, stats.scale);
      const rank = ranks[student.id];
      const obs =
        student.observation.trim() ||
        (avg !== null ? computeMention(avg, stats.scale, lang) : '');
      const fullName = `${student.nom} ${student.prenom}`.trim() || '—';
      const isPassing = avg !== null && avg >= stats.thresholdDisplay;

      ctx.textBaseline = 'middle';
      let cx = MARGIN;

      const drawScoreCell = (colId: string, cellX: number) => {
        const entry = student.scores[colId];
        const text =
          entry && entry.value !== null && !Number.isNaN(entry.value)
            ? String(entry.value)
            : entry?.rawText?.trim() || '—';
        ctx.fillStyle = '#1E293B';
        ctx.font = `500 13px ${fontMono}`;
        drawTruncatedText(ctx, text, cellX + scoreColW / 2, y + rowH / 2, scoreColW - 10, 'center', 'ltr');
      };

      if (isAr) {
        ctx.fillStyle = '#475569';
        ctx.font = `500 12px ${fontPrimary}`;
        drawTruncatedText(ctx, obs || '—', cx + obsW / 2, y + rowH / 2, obsW - 12, 'center', dir);
        cx += obsW;

        ctx.fillStyle = '#475569';
        ctx.font = `600 13px ${fontMono}`;
        drawTruncatedText(ctx, rank !== null ? String(rank) : '—', cx + rankW / 2, y + rowH / 2, rankW - 10, 'center', 'ltr');
        cx += rankW;

        ctx.fillStyle = avg === null ? '#94A3B8' : isPassing ? '#047857' : '#DC2626';
        ctx.font = `700 13px ${fontMono}`;
        drawTruncatedText(
          ctx,
          avg !== null ? avg.toFixed(2) : '—',
          cx + avgW / 2,
          y + rowH / 2,
          avgW - 10,
          'center',
          'ltr'
        );
        cx += avgW;

        [...visibleCols].reverse().forEach((col) => {
          drawScoreCell(col.id, cx);
          cx += scoreColW;
        });

        ctx.fillStyle = '#0F172A';
        ctx.font = `600 13px ${fontPrimary}`;
        drawTruncatedText(ctx, fullName, cx + nameW - 14, y + rowH / 2, nameW - 24, 'right', dir);
        cx += nameW;

        ctx.fillStyle = '#64748B';
        ctx.font = `500 12px ${fontMono}`;
        drawTruncatedText(ctx, String(student.numero || idx + 1), cx + numW / 2, y + rowH / 2, numW - 8, 'center', 'ltr');
      } else {
        ctx.fillStyle = '#64748B';
        ctx.font = `500 12px ${fontMono}`;
        drawTruncatedText(ctx, String(student.numero || idx + 1), cx + numW / 2, y + rowH / 2, numW - 8, 'center', 'ltr');
        cx += numW;

        ctx.fillStyle = '#0F172A';
        ctx.font = `600 13px ${fontPrimary}`;
        drawTruncatedText(ctx, fullName, cx + 14, y + rowH / 2, nameW - 24, 'left', dir);
        cx += nameW;

        visibleCols.forEach((col) => {
          drawScoreCell(col.id, cx);
          cx += scoreColW;
        });

        ctx.fillStyle = avg === null ? '#94A3B8' : isPassing ? '#047857' : '#DC2626';
        ctx.font = `700 13px ${fontMono}`;
        drawTruncatedText(
          ctx,
          avg !== null ? avg.toFixed(2) : '—',
          cx + avgW / 2,
          y + rowH / 2,
          avgW - 10,
          'center',
          'ltr'
        );
        cx += avgW;

        ctx.fillStyle = '#475569';
        ctx.font = `600 13px ${fontMono}`;
        drawTruncatedText(ctx, rank !== null ? String(rank) : '—', cx + rankW / 2, y + rowH / 2, rankW - 10, 'center', 'ltr');
        cx += rankW;

        ctx.fillStyle = '#475569';
        ctx.font = `500 12px ${fontPrimary}`;
        drawTruncatedText(ctx, obs || '—', cx + obsW / 2, y + rowH / 2, obsW - 12, 'center', dir);
      }

      y += rowH;
    });
  }

  // --- Add Footers & Assemble PDF ---
  const totalPages = pages.length;
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  pages.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      pCtx.strokeStyle = '#E2E8F0';
      pCtx.lineWidth = 1;
      pCtx.beginPath();
      pCtx.moveTo(MARGIN, PAGE_H - MARGIN - 20);
      pCtx.lineTo(PAGE_W - MARGIN, PAGE_H - MARGIN - 20);
      pCtx.stroke();

      pCtx.fillStyle = '#64748B';
      pCtx.font = `500 12px ${fontPrimary}`;
      pCtx.textBaseline = 'middle';
      drawTruncatedText(
        pCtx,
        isAr ? 'ماسح النقط الذكي · SmartRelevéScan' : 'SmartRelevéScan · Rapport généré automatiquement',
        MARGIN,
        PAGE_H - MARGIN,
        CONTENT_W - 160,
        'left',
        dir
      );

      pCtx.font = `600 12px ${fontMono}`;
      drawTruncatedText(
        pCtx,
        `${idx + 1} / ${totalPages}`,
        PAGE_W - MARGIN,
        PAGE_H - MARGIN,
        120,
        'right',
        'ltr'
      );
    }

    if (idx > 0) pdf.addPage('a4', 'portrait');
    const imgData = pageCanvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  const parts = [
    'statistiques',
    slugifyFilePart(data.metadata.classe),
    slugifyFilePart(data.metadata.matiere),
  ].filter(Boolean);
  pdf.save(`${parts.join('-')}.pdf`);
}
