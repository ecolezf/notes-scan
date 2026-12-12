import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Globe,
  Info,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import {
  computeMention,
  computeObservationBasis,
  detectDefaultObservationSourceColId,
  OBSERVATION_TIERS,
  type GradeColumn,
  type StudentRow,
} from '../types/gradeSheet.ts';

interface ObservationManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Lang;
  defaultObsLang?: 'ar' | 'fr';
  sourceColId?: string | null;
  students: StudentRow[];
  columns: GradeColumn[];
  scale: number;
  onApply: (updatedStudents: StudentRow[], nextSourceColId: string | null) => void;
}

export const ObservationManagerModal: React.FC<ObservationManagerModalProps> = ({
  isOpen,
  onClose,
  lang,
  defaultObsLang,
  sourceColId,
  students,
  columns,
  scale,
  onApply,
}) => {
  const t = TRANSLATIONS[lang].spreadsheet;
  const [obsLang, setObsLang] = useState<'ar' | 'fr'>(defaultObsLang ?? (lang === 'ar' ? 'ar' : 'fr'));
  const [fillMode, setFillMode] = useState<'empty_only' | 'overwrite_all'>('empty_only');
  const [selectedSourceColId, setSelectedSourceColId] = useState<string | null>(() =>
    sourceColId !== undefined ? sourceColId : detectDefaultObservationSourceColId(columns)
  );
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setObsLang(defaultObsLang ?? (lang === 'ar' ? 'ar' : 'fr'));
    setSelectedSourceColId(
      sourceColId !== undefined ? sourceColId : detectDefaultObservationSourceColId(columns)
    );
  }, [isOpen, defaultObsLang, lang, sourceColId, columns]);

  const activeSourceCol = useMemo(
    () => (selectedSourceColId ? columns.find((c) => c.id === selectedSourceColId) ?? null : null),
    [columns, selectedSourceColId]
  );
  const displayScale = activeSourceCol && activeSourceCol.maxScore > 0 ? activeSourceCol.maxScore : scale;

  // Calculate live distribution of students across observation tiers
  const tierStats = useMemo(() => {
    const counts: Record<string, number> = {};
    OBSERVATION_TIERS.forEach((tier) => {
      counts[tier.id] = 0;
    });

    let withAverageCount = 0;

    students.forEach((student) => {
      const basis = computeObservationBasis(student, columns, scale, selectedSourceColId);
      if (basis.value !== null && basis.scale > 0) {
        withAverageCount++;
        const gradeOn10 = (basis.value / basis.scale) * 10;
        const rounded = Math.round(gradeOn10 * 100) / 100;

        if (rounded >= 9.75) counts['excellent'] = (counts['excellent'] || 0) + 1;
        else if (rounded >= 9.0) counts['very_good'] = (counts['very_good'] || 0) + 1;
        else if (rounded >= 8.0) counts['good'] = (counts['good'] || 0) + 1;
        else if (rounded >= 7.0) counts['fair'] = (counts['fair'] || 0) + 1;
        else if (rounded >= 6.0) counts['above_avg'] = (counts['above_avg'] || 0) + 1;
        else if (rounded >= 5.0) counts['average'] = (counts['average'] || 0) + 1;
        else counts['needs_support'] = (counts['needs_support'] || 0) + 1;
      }
    });

    return { counts, withAverageCount };
  }, [students, columns, scale, selectedSourceColId]);

  const targetCount = useMemo(() => {
    if (fillMode === 'overwrite_all') {
      return tierStats.withAverageCount;
    }
    return students.filter((s) => {
      const basis = computeObservationBasis(s, columns, scale, selectedSourceColId);
      return basis.value !== null && (!s.observation || !s.observation.trim());
    }).length;
  }, [students, columns, scale, selectedSourceColId, fillMode, tierStats.withAverageCount]);

  if (!isOpen) return null;

  const handleApply = () => {
    let modified = 0;
    const updated = students.map((s) => {
      const basis = computeObservationBasis(s, columns, scale, selectedSourceColId);
      if (basis.value === null) return s;

      const hasObservation = Boolean(s.observation && s.observation.trim());
      if (fillMode === 'empty_only' && hasObservation) {
        return s;
      }

      const mention = computeMention(basis.value, basis.scale, obsLang);
      modified++;
      return { ...s, observation: mention };
    });

    onApply(updated, selectedSourceColId);
    setAppliedCount(modified);
    setTimeout(() => {
      setAppliedCount(null);
      onClose();
    }, 1200);
  };

  const handleClear = () => {
    const updated = students.map((s) => ({ ...s, observation: '' }));
    onApply(updated, selectedSourceColId);
    setAppliedCount(0);
    setTimeout(() => {
      setAppliedCount(null);
      onClose();
    }, 1000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="obs-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
              <Award className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="obs-modal-title"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                {t.obsModalTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.obsScaleSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body content */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Success Banner */}
          {appliedCount !== null && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
              <span>
                {appliedCount === 0 ? t.obsClearedToast : t.obsAppliedToast(appliedCount)}
              </span>
            </div>
          )}

          {/* Scale Table Display */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t.obsScaleHeader}
              </h3>
              <span className="text-[11px] text-slate-400 dark:text-slate-500" dir="ltr">
                Base 10 · {activeSourceCol ? `${activeSourceCol.label} (/${displayScale})` : `/${displayScale}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {OBSERVATION_TIERS.map((tier) => {
                const count = tierStats.counts[tier.id] || 0;
                const percent =
                  tierStats.withAverageCount > 0
                    ? Math.round((count / tierStats.withAverageCount) * 100)
                    : 0;

                // Equivalent range on active scale
                const scaleMin = ((tier.min / 10) * displayScale).toFixed(displayScale === 10 ? 2 : 1);
                const scaleMax = ((tier.max / 10) * displayScale).toFixed(displayScale === 10 ? 2 : 1);

                return (
                  <div
                    key={tier.id}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${tier.badgeClass}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm">
                          {tier.labelAr}
                        </span>
                        <span className="text-xs opacity-75 font-normal">
                          · {tier.labelFr}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-80 mt-0.5 font-mono" dir="ltr">
                        {tier.min} – {tier.max} /10 {displayScale !== 10 && `(${scaleMin}–${scaleMax})`}
                      </div>
                    </div>

                    <div className="text-end shrink-0">
                      <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-white/70 dark:bg-black/30 border border-current/20 tabular-nums">
                        {count} {lang === 'ar' ? 'تلميذ' : 'él.'}
                      </span>
                      <div className="text-[10px] opacity-70 mt-0.5 text-center">
                        {percent}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Configuration for Auto-fill */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-4">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>{t.obsAutoApplyTitle}</span>
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t.obsAutoApplyDesc}
              </p>
            </div>

            {columns.length > 1 && (
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  {lang === 'ar'
                    ? 'تُحسب الملاحظات انطلاقاً من :'
                    : 'Calculer les observations d’après :'}
                </label>
                <select
                  value={selectedSourceColId ?? '__avg__'}
                  onChange={(e) =>
                    setSelectedSourceColId(e.target.value === '__avg__' ? null : e.target.value)
                  }
                  className="w-full min-h-[38px] px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                >
                  <option value="__avg__">
                    {lang === 'ar'
                      ? `المعدل العام (/${scale})`
                      : `Moyenne générale (/${scale})`}
                  </option>
                  {columns.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.label} (/{col.maxScore})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Language Selection */}
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Langue des mentions / لغة الملاحظات :</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setObsLang('ar')}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors text-center cursor-pointer ${
                    obsLang === 'ar'
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="font-semibold block">العربية</span>
                  <span className="text-[10px] opacity-80 block truncate">ممتاز، جيد جدا، حسن...</span>
                </button>

                <button
                  type="button"
                  onClick={() => setObsLang('fr')}
                  className={`px-3 py-2 rounded-lg border text-xs font-medium transition-colors text-center cursor-pointer ${
                    obsLang === 'fr'
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600 shadow-xs'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="font-semibold block">Français</span>
                  <span className="text-[10px] opacity-80 block truncate">Excellent, Très bien...</span>
                </button>
              </div>
            </div>

            {/* Target mode selection */}
            <div className="space-y-1.5 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="radio"
                  name="obs-fill-mode"
                  value="empty_only"
                  checked={fillMode === 'empty_only'}
                  onChange={() => setFillMode('empty_only')}
                  className="w-4 h-4 text-emerald-700 focus:ring-emerald-500"
                />
                <span>{t.obsFillEmptyOnly}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                <input
                  type="radio"
                  name="obs-fill-mode"
                  value="overwrite_all"
                  checked={fillMode === 'overwrite_all'}
                  onChange={() => setFillMode('overwrite_all')}
                  className="w-4 h-4 text-emerald-700 focus:ring-emerald-500"
                />
                <span>{t.obsOverwriteAll}</span>
              </label>
            </div>
          </div>

          <div className="flex items-start gap-2 p-3 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/40 rounded-xl text-xs text-blue-900 dark:text-blue-200">
            <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {lang === 'ar'
                ? 'يمكنك دائماً تعديل أي ملاحظة مباشرة بالنقر على حقل الملاحظات في الجدول، أو اختيار ملاحظة سريعة بنقرة واحدة.'
                : 'Vous pouvez modifier chaque appréciation directement dans le tableau ou utiliser les suggestions rapides au clic.'}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={handleClear}
            className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.obsClearBtn}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer"
            >
              {t.close}
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={targetCount === 0}
              className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.obsApplyBtn(targetCount)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
