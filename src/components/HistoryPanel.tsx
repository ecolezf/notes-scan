import React, { useMemo, useState } from 'react';
import {
  Camera,
  FileSpreadsheet,
  FolderOpen,
  History,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import { computeStudentAverage, type ScanHistoryRecord } from '../types/gradeSheet.ts';

interface HistoryPanelProps {
  lang: Lang;
  records: ScanHistoryRecord[];
  activeRecordId: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onRetryLoad: () => void;
  onOpenRecord: (record: ScanHistoryRecord, targetTab: 'tableau' | 'injection') => void;
  onDeleteRecord: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onGoToCapture: () => void;
}

type HistorySort = 'newest' | 'oldest' | 'class';

function computeRecordAverage(record: ScanHistoryRecord): number | null {
  const { sheetData } = record;
  const scale = sheetData.metadata.baremeParDefaut > 0 ? sheetData.metadata.baremeParDefaut : 10;
  const valid = sheetData.students
    .map((s) => computeStudentAverage(s, sheetData.columns, scale))
    .filter((v): v is number => v !== null);
  if (valid.length === 0) return null;
  return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 100) / 100;
}

function formatDateTime(iso: string, lang: Lang): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : 'fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleDateString();
  }
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  lang,
  records,
  activeRecordId,
  isLoading,
  errorMessage,
  onRetryLoad,
  onOpenRecord,
  onDeleteRecord,
  onClearAll,
  onGoToCapture,
}) => {
  const t = TRANSLATIONS[lang].history;
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<HistorySort>('newest');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [isClearingAll, setIsClearingAll] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const displayedRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = records.filter((rec) => {
      if (!q) return true;
      const meta = rec.sheetData.metadata;
      const studentMatch = rec.sheetData.students.some(
        (st) =>
          st.nom.toLowerCase().includes(q) ||
          st.prenom.toLowerCase().includes(q) ||
          st.matricule.toLowerCase().includes(q)
      );
      return (
        meta.titre.toLowerCase().includes(q) ||
        meta.classe.toLowerCase().includes(q) ||
        meta.matiere.toLowerCase().includes(q) ||
        meta.etablissement.toLowerCase().includes(q) ||
        meta.professeur.toLowerCase().includes(q) ||
        (rec.templateFileName || '').toLowerCase().includes(q) ||
        studentMatch
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === 'oldest') {
        return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
      }
      if (sortMode === 'class') {
        const labelA = `${a.sheetData.metadata.classe} ${a.sheetData.metadata.matiere}`.trim();
        const labelB = `${b.sheetData.metadata.classe} ${b.sheetData.metadata.matiere}`.trim();
        return labelA.localeCompare(labelB, lang);
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [records, searchQuery, sortMode, lang]);

  const handleConfirmDelete = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      await onDeleteRecord(id);
      setConfirmDeleteId(null);
    } catch {
      setActionError(t.deleteErr);
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmClearAll = async () => {
    setActionError(null);
    setIsClearingAll(true);
    try {
      await onClearAll();
      setConfirmClearAll(false);
    } catch {
      setActionError(t.deleteErr);
    } finally {
      setIsClearingAll(false);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {t.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {records.length > 0 ? t.countLabel(records.length) : t.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {records.length > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isClearingAll}
                  onClick={handleConfirmClearAll}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {t.confirmClearBtn}
                </button>
                <button
                  type="button"
                  disabled={isClearingAll}
                  onClick={() => setConfirmClearAll(false)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {t.cancelBtn}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.clearAllBtn}</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onGoToCapture}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.scanFirstBtn}</span>
          </button>
        </div>
      </div>

      {/* Search & Sort Toolbar */}
      {records.length > 0 && (
        <div className="flex items-center justify-between gap-3 flex-wrap border-t border-slate-200 dark:border-slate-800 pt-4">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPh}
              className="w-full min-h-[40px] ps-9 pe-3 py-1.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
            />
          </div>

          <select
            aria-label={t.sortNewest}
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as HistorySort)}
            className="min-h-[40px] px-3 py-1.5 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
          >
            <option value="newest">{t.sortNewest}</option>
            <option value="oldest">{t.sortOldest}</option>
            <option value="class">{t.sortClass}</option>
          </select>
        </div>
      )}

      {/* Error State */}
      {(errorMessage || actionError) && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 flex items-center justify-between gap-3 flex-wrap text-sm text-red-800 dark:text-red-200"
        >
          <span>{actionError || errorMessage || t.loadErr}</span>
          <button
            type="button"
            onClick={onRetryLoad}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-red-200 dark:border-red-700 text-xs font-medium text-red-900 dark:text-red-200 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.retryBtn}</span>
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {isLoading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex items-center justify-between gap-4 animate-pulse"
            >
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <div className="w-14 h-16 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                <div className="space-y-2 flex-1 max-w-md">
                  <div className="h-3 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-5 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-3 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                </div>
              </div>
              <div className="h-9 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg shrink-0" />
            </div>
          ))}
        </div>
      ) : records.length === 0 ? (
        /* Empty State */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 sm:p-12 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mx-auto text-slate-600 dark:text-slate-300">
            <History className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.emptyTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.emptySub}</p>
          </div>
          <button
            type="button"
            onClick={onGoToCapture}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.scanFirstBtn}</span>
          </button>
        </div>
      ) : displayedRecords.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.noMatchTitle}
        </div>
      ) : (
        /* Populated List */
        <div className="space-y-3">
          {displayedRecords.map((rec) => {
            const meta = rec.sheetData.metadata;
            const scale = meta.baremeParDefaut > 0 ? meta.baremeParDefaut : 10;
            const avg = computeRecordAverage(rec);
            const isActive = rec.id === activeRecordId;
            const isConfirming = confirmDeleteId === rec.id;
            const isDeleting = deletingId === rec.id;
            const titleText =
              [meta.classe, meta.matiere].filter(Boolean).join(' — ') ||
              meta.titre ||
              t.title;
            const formattedDate = formatDateTime(rec.updatedAt, lang);

            return (
              <article
                key={rec.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0 flex-1">
                  {/* Thumbnail or clean typographic/icon fallback */}
                  {rec.thumbnailDataUrl ? (
                    <img
                      src={rec.thumbnailDataUrl}
                      alt={titleText}
                      referrerPolicy="no-referrer"
                      className="w-14 h-16 sm:w-16 sm:h-20 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="w-14 h-16 sm:w-16 sm:h-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 shrink-0"
                    >
                      <History className="w-5 h-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-1">
                    {/* Unboxed 1-line metadata kicker (zero pills) */}
                    <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                      {formattedDate && (
                        <span className="font-mono tabular-nums">{formattedDate}</span>
                      )}
                      {meta.periode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{meta.periode}</span>
                        </>
                      )}
                      {rec.templateFileName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[200px]">{rec.templateFileName}</span>
                        </>
                      )}
                      {isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {t.activeLabel}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                      {titleText}
                    </h2>

                    {/* Tabular metrics row */}
                    <div className="flex items-center gap-2 flex-wrap text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                      <span>{t.studentsUnit(rec.sheetData.students.length)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.colsUnit(rec.sheetData.columns.length)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.pagesUnit(rec.pageCount || 1)}</span>
                      {avg !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100" dir="ltr">
                            {t.avgLabel} {avg.toFixed(2)}/{scale}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 flex-wrap sm:shrink-0 justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(rec, 'tableau')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.openBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRecord(rec, 'injection')}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.excelBtn}</span>
                  </button>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleConfirmDelete(rec.id)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 dark:bg-red-600 dark:hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {t.confirmDeleteBtn}
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer whitespace-nowrap"
                      >
                        {t.cancelBtn}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(rec.id)}
                      title={t.deleteBtn}
                      aria-label={t.deleteBtn}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
