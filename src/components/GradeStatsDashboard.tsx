import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronDown, ChevronUp, FileDown, Loader2, PieChart } from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import type { GradeSheetData } from '../types/gradeSheet.ts';
import { buildGradeStats, exportDashboardReportPdf } from '../utils/dashboardPdf.ts';

interface GradeStatsDashboardProps {
  lang: Lang;
  data: GradeSheetData;
}

export const GradeStatsDashboard: React.FC<GradeStatsDashboardProps> = ({ lang, data }) => {
  const t = TRANSLATIONS[lang].dashboard;
  const [collapsed, setCollapsed] = useState(false);
  const [hoveredBinId, setHoveredBinId] = useState<string | null>(null);
  const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const stats = useMemo(() => buildGradeStats(data, lang), [data, lang]);

  const maxBinCount = useMemo(
    () => Math.max(1, ...stats.histogramBins.map((b) => b.count)),
    [stats.histogramBins]
  );

  const activeBin = useMemo(
    () => stats.histogramBins.find((b) => b.id === hoveredBinId) ?? null,
    [stats.histogramBins, hoveredBinId]
  );

  const activeSlice = useMemo(
    () => stats.sectorSlices.find((s) => s.id === hoveredSliceId) ?? null,
    [stats.sectorSlices, hoveredSliceId]
  );

  const donutSegments = useMemo(() => {
    if (stats.graded === 0) return [];
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    let cumulative = 0;

    return stats.sectorSlices
      .filter((s) => s.count > 0)
      .map((slice) => {
        const fraction = slice.count / stats.graded;
        const dashLength = fraction * circumference;
        const dashOffset = -cumulative * circumference;
        cumulative += fraction;
        return {
          ...slice,
          radius,
          circumference,
          dashLength,
          dashOffset,
        };
      });
  }, [stats.sectorSlices, stats.graded]);

  const handleExportPdf = async () => {
    if (isExportingPdf || data.students.length === 0) return;
    setPdfError(null);
    setIsExportingPdf(true);
    try {
      await exportDashboardReportPdf(data, lang);
    } catch {
      setPdfError(t.pdfError);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <section
      aria-label={t.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header row */}
      <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <BarChart3
            className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {t.title}
          </h2>
          <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
            · {t.summary(stats.total, stats.graded, stats.absent)}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isExportingPdf || data.students.length === 0}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
            ) : (
              <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{isExportingPdf ? t.exportingPdf : t.exportPdfBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer whitespace-nowrap"
          >
            <span>{collapsed ? t.expand : t.collapse}</span>
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {pdfError && (
        <div
          role="alert"
          className="px-4 py-2 bg-red-50 dark:bg-red-950/50 border-b border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
        >
          {pdfError}
        </div>
      )}

      {!collapsed && (
        <>
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-slate-200 dark:divide-slate-800">
            <div className="px-4 sm:px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.avgLabel}
              </p>
              <p
                className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1"
                dir="ltr"
              >
                {stats.classAvg !== null ? `${stats.classAvg.toFixed(2)} / ${stats.scale}` : '—'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {stats.median !== null
                  ? t.medianSub(stats.median.toFixed(2))
                  : t.noGradesYet}
              </p>
            </div>

            <div className="px-4 sm:px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.highestLabel}
              </p>
              <p
                className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1"
                dir="ltr"
              >
                {stats.highest !== null
                  ? `${stats.highest.value.toFixed(2)} / ${stats.scale}`
                  : '—'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                {stats.highest?.name || '—'}
              </p>
            </div>

            <div className="px-4 sm:px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.lowestLabel}
              </p>
              <p
                className="text-xl font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-1"
                dir="ltr"
              >
                {stats.lowest !== null
                  ? `${stats.lowest.value.toFixed(2)} / ${stats.scale}`
                  : '—'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                {stats.lowest?.name || '—'}
              </p>
            </div>

            <div className="px-4 sm:px-5 py-3.5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t.passRateLabel}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {stats.passRate !== null ? `${stats.passRate}%` : '—'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                {stats.graded > 0
                  ? t.passSub(stats.passCount, stats.graded, stats.thresholdDisplay)
                  : '—'}
              </p>
            </div>
          </div>

          {/* Data Visualizations: Histogram + Sector Donut Chart */}
          {stats.graded > 0 && (
            <div className="px-4 sm:px-5 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Histogram Chart */}
              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <BarChart3
                      className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {t.chartHistogramTitle}
                    </h3>
                  </div>

                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {activeBin
                      ? `${activeBin.label} : ${t.chartStudentsUnit(activeBin.count)} (${activeBin.percent}%)`
                      : `/${stats.scale}`}
                  </span>
                </div>

                <div className="w-full" dir="ltr">
                  <svg
                    viewBox="0 0 360 132"
                    className="w-full h-32 overflow-visible"
                    role="img"
                    aria-label={t.chartHistogramTitle}
                  >
                    {[0.25, 0.5, 0.75, 1].map((frac) => {
                      const gy = 100 - frac * 76;
                      return (
                        <line
                          key={frac}
                          x1={12}
                          x2={348}
                          y1={gy}
                          y2={gy}
                          className="stroke-slate-100 dark:stroke-slate-800"
                          strokeDasharray="3 3"
                        />
                      );
                    })}
                    <line
                      x1={12}
                      x2={348}
                      y1={100}
                      y2={100}
                      className="stroke-slate-200 dark:stroke-slate-700"
                    />

                    {stats.histogramBins.map((bin, idx) => {
                      const slotW = 336 / stats.histogramBins.length;
                      const barW = Math.min(38, slotW * 0.58);
                      const bx = 12 + idx * slotW + (slotW - barW) / 2;
                      const barH = bin.count > 0 ? Math.max(5, (bin.count / maxBinCount) * 76) : 0;
                      const by = 100 - barH;
                      const isDimmed = hoveredBinId !== null && hoveredBinId !== bin.id;

                      return (
                        <g
                          key={bin.id}
                          onMouseEnter={() => setHoveredBinId(bin.id)}
                          onMouseLeave={() => setHoveredBinId(null)}
                          onClick={() =>
                            setHoveredBinId((prev) => (prev === bin.id ? null : bin.id))
                          }
                          className="cursor-pointer transition-opacity duration-150"
                          style={{ opacity: isDimmed ? 0.42 : 1 }}
                        >
                          <rect
                            x={12 + idx * slotW}
                            y={14}
                            width={slotW}
                            height={108}
                            fill="transparent"
                          />
                          {barH > 0 && (
                            <rect
                              x={bx}
                              y={by}
                              width={barW}
                              height={barH}
                              rx={5}
                              fill={bin.color}
                            />
                          )}
                          <text
                            x={bx + barW / 2}
                            y={barH > 0 ? by - 5 : 94}
                            textAnchor="middle"
                            className="fill-slate-700 dark:fill-slate-200 text-[11px] font-mono font-semibold"
                          >
                            {bin.count}
                          </text>
                          <text
                            x={bx + barW / 2}
                            y={117}
                            textAnchor="middle"
                            className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                          >
                            {bin.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>

              {/* Sector / Donut Chart */}
              <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PieChart
                      className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      {t.chartSectorTitle}
                    </h3>
                  </div>

                  {activeSlice && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {activeSlice.count} ({activeSlice.percent}%)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 sm:gap-5">
                  <div className="relative w-28 h-28 shrink-0">
                    <svg
                      viewBox="0 0 100 100"
                      className="w-full h-full -rotate-90"
                      role="img"
                      aria-label={t.chartSectorTitle}
                    >
                      <circle
                        cx={50}
                        cy={50}
                        r={38}
                        fill="none"
                        strokeWidth={13}
                        className="stroke-slate-100 dark:stroke-slate-800"
                      />
                      {donutSegments.map((seg) => {
                        const isDimmed = hoveredSliceId !== null && hoveredSliceId !== seg.id;
                        return (
                          <circle
                            key={seg.id}
                            cx={50}
                            cy={50}
                            r={seg.radius}
                            fill="none"
                            stroke={seg.color}
                            strokeWidth={hoveredSliceId === seg.id ? 15 : 13}
                            strokeDasharray={`${seg.dashLength} ${seg.circumference}`}
                            strokeDashoffset={seg.dashOffset}
                            onMouseEnter={() => setHoveredSliceId(seg.id)}
                            onMouseLeave={() => setHoveredSliceId(null)}
                            onClick={() =>
                              setHoveredSliceId((prev) => (prev === seg.id ? null : seg.id))
                            }
                            className="cursor-pointer transition-all duration-150"
                            style={{ opacity: isDimmed ? 0.35 : 1 }}
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-none">
                        {activeSlice ? `${activeSlice.percent}%` : `${stats.passRate ?? 0}%`}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-1 truncate max-w-[66px]">
                        {activeSlice
                          ? t.chartStudentsUnit(activeSlice.count)
                          : t.chartPassCenter}
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    {stats.sectorSlices.map((slice) => {
                      const isActive = hoveredSliceId === slice.id;
                      return (
                        <button
                          key={slice.id}
                          type="button"
                          onMouseEnter={() => setHoveredSliceId(slice.id)}
                          onMouseLeave={() => setHoveredSliceId(null)}
                          onClick={() =>
                            setHoveredSliceId((prev) => (prev === slice.id ? null : slice.id))
                          }
                          className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-slate-100 dark:bg-slate-800'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-xs shrink-0"
                              style={{ backgroundColor: slice.color }}
                              aria-hidden="true"
                            />
                            <span className="text-slate-700 dark:text-slate-200 truncate">
                              {slice.label}
                            </span>
                          </span>
                          <span
                            className="font-mono tabular-nums text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0"
                            dir="ltr"
                          >
                            {slice.count} ({slice.percent}%)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
