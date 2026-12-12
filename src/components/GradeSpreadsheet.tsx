import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ClipboardCopy,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  SpellCheck,
  Trash2,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import {
  computeMention,
  computeObservationBasis,
  computeRanks,
  computeStudentAverage,
  detectDefaultObservationSourceColId,
  detectPreferredObservationLang,
  isAutoObservationLabel,
  OBSERVATION_TIERS,
  type GradeColumn,
  type GradeSheetData,
  type SheetMetadata,
  type StudentRow,
} from '../types/gradeSheet.ts';
import { ObservationManagerModal } from './ObservationManagerModal.tsx';

interface GradeSpreadsheetProps {
  lang: Lang;
  data: GradeSheetData;
  hasTemplate: boolean;
  onChange: (updated: GradeSheetData) => void;
  onGoToInjection: () => void;
  onCopyForExcel: () => void;
  copiedJustNow: boolean;
  onVerifyNames?: () => void;
  onSaveToHistory?: () => void;
  isSavingHistory?: boolean;
  isHistorySaved?: boolean;
}

type SortMode = 'original' | 'name' | 'average_desc';
type FilterMode = 'all' | 'uncertain';

function normalizeNumericInput(rawInput: string): number | null {
  const normalized = rawInput
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٫,]/g, '.')
    .trim();

  if (normalized !== '' && /^-?\d+(\.\d+)?$/.test(normalized)) {
    return Math.round(Number(normalized) * 100) / 100;
  }
  return null;
}

export const GradeSpreadsheet: React.FC<GradeSpreadsheetProps> = ({
  lang,
  data,
  hasTemplate,
  onChange,
  onGoToInjection,
  onCopyForExcel,
  copiedJustNow,
  onVerifyNames,
  onSaveToHistory,
  isSavingHistory = false,
  isHistorySaved = false,
}) => {
  const t = TRANSLATIONS[lang].spreadsheet;
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('original');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [editingColumnId, setEditingColumnId] = useState<string | null>(null);
  const [showMetaDetails, setShowMetaDetails] = useState<boolean>(false);
  const [isObsModalOpen, setIsObsModalOpen] = useState<boolean>(false);

  const scale = data.metadata.baremeParDefaut > 0 ? data.metadata.baremeParDefaut : 10;

  const uncertainCount = useMemo(() => {
    let count = 0;
    for (const s of data.students) {
      for (const col of data.columns) {
        if (s.scores[col.id]?.uncertain) count++;
      }
    }
    return count;
  }, [data.students, data.columns]);

  const spellStats = useMemo(() => {
    let autoCorrected = 0;
    let suggestions = 0;
    let unmatched = 0;
    for (const s of data.students) {
      if (s.nameCheck?.status === 'auto_corrected') autoCorrected++;
      else if (s.nameCheck?.status === 'suggestion') suggestions++;
      else if (s.nameCheck?.status === 'unmatched') unmatched++;
    }
    return { autoCorrected, suggestions, unmatched };
  }, [data.students]);

  const hasSpellSummary =
    spellStats.autoCorrected > 0 || spellStats.suggestions > 0 || spellStats.unmatched > 0;

  const ranks = useMemo(
    () => computeRanks(data.students, data.columns, scale),
    [data.students, data.columns, scale]
  );

  const displayedStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = data.students.filter((s) => {
      if (filterMode === 'uncertain') {
        const hasUncertain = data.columns.some((c) => s.scores[c.id]?.uncertain);
        if (!hasUncertain && s.confidence === 'haute') return false;
      }
      if (!q) return true;
      return (
        s.nom.toLowerCase().includes(q) ||
        s.prenom.toLowerCase().includes(q) ||
        s.matricule.toLowerCase().includes(q)
      );
    });

    if (sortMode === 'name') {
      list = [...list].sort((a, b) => a.nom.localeCompare(b.nom, lang));
    } else if (sortMode === 'average_desc') {
      list = [...list].sort((a, b) => {
        const avgA = computeStudentAverage(a, data.columns, scale) ?? -1;
        const avgB = computeStudentAverage(b, data.columns, scale) ?? -1;
        return avgB - avgA;
      });
    }
    return list;
  }, [data.students, data.columns, searchQuery, filterMode, sortMode, scale, lang]);

  const preferredObsLang = useMemo(
    () => detectPreferredObservationLang(data, lang),
    [data, lang]
  );

  const resolvedObsSourceColId = useMemo(
    () =>
      data.metadata.observationSourceColId !== undefined
        ? data.metadata.observationSourceColId
        : detectDefaultObservationSourceColId(data.columns),
    [data.metadata.observationSourceColId, data.columns]
  );

  const syncAutoObservations = (
    nextData: GradeSheetData,
    onlyStudentId?: string
  ): GradeSheetData => {
    const nextScale = nextData.metadata.baremeParDefaut > 0 ? nextData.metadata.baremeParDefaut : 10;
    const obsLang = detectPreferredObservationLang(nextData, preferredObsLang);
    const nextSourceColId =
      nextData.metadata.observationSourceColId !== undefined
        ? nextData.metadata.observationSourceColId
        : detectDefaultObservationSourceColId(nextData.columns);

    return {
      ...nextData,
      students: nextData.students.map((s) => {
        if (onlyStudentId && s.id !== onlyStudentId) return s;
        if (!isAutoObservationLabel(s.observation)) return s;
        const basis = computeObservationBasis(s, nextData.columns, nextScale, nextSourceColId);
        if (basis.value === null) {
          return s.observation ? { ...s, observation: '' } : s;
        }
        return { ...s, observation: computeMention(basis.value, basis.scale, obsLang) };
      }),
    };
  };

  const updateMetadata = <K extends keyof SheetMetadata>(key: K, value: SheetMetadata[K]) => {
    const nextData: GradeSheetData = {
      ...data,
      metadata: {
        ...data.metadata,
        [key]: value,
      },
    };
    onChange(key === 'baremeParDefaut' ? syncAutoObservations(nextData) : nextData);
  };

  const updateStudentField = (
    studentId: string,
    field: 'nom' | 'prenom' | 'matricule' | 'observation',
    value: string
  ) => {
    onChange({
      ...data,
      students: data.students.map((s) => {
        if (s.id !== studentId) return s;
        if (field === 'nom' || field === 'prenom') {
          const next = { ...s, [field]: value };
          delete next.nameCheck;
          return next;
        }
        return { ...s, [field]: value };
      }),
    });
  };

  const handleRevertOcrName = (studentId: string) => {
    onChange({
      ...data,
      students: data.students.map((s) => {
        if (s.id !== studentId || !s.nameCheck) return s;
        return {
          ...s,
          nom: s.nameCheck.originalNom,
          prenom: s.nameCheck.originalPrenom,
          nameCheck: {
            ...s.nameCheck,
            status: 'suggestion',
          },
        };
      }),
    });
  };

  const handleApplyNameSuggestion = (studentId: string) => {
    onChange({
      ...data,
      students: data.students.map((s) => {
        if (s.id !== studentId || !s.nameCheck) return s;
        return {
          ...s,
          nom: s.nameCheck.suggestedNom,
          prenom: s.nameCheck.suggestedPrenom,
          nameCheck: {
            ...s.nameCheck,
            status: 'verified',
          },
        };
      }),
    });
  };

  const handleApplyAllSuggestions = () => {
    onChange({
      ...data,
      students: data.students.map((s) => {
        if (!s.nameCheck) return s;
        if (s.nameCheck.status === 'suggestion') {
          return {
            ...s,
            nom: s.nameCheck.suggestedNom,
            prenom: s.nameCheck.suggestedPrenom,
            nameCheck: { ...s.nameCheck, status: 'verified' },
          };
        }
        if (s.nameCheck.status === 'auto_corrected') {
          return {
            ...s,
            nameCheck: { ...s.nameCheck, status: 'verified' },
          };
        }
        return s;
      }),
    });
  };

  const handleDismissSpellCheckBanner = () => {
    onChange({
      ...data,
      students: data.students.map((s) => {
        if (!s.nameCheck) return s;
        if (s.nameCheck.status === 'auto_corrected' || s.nameCheck.status === 'verified') {
          return {
            ...s,
            nameCheck: { ...s.nameCheck, status: 'verified' },
          };
        }
        const copy = { ...s };
        delete copy.nameCheck;
        return copy;
      }),
    });
  };

  const updateStudentScore = (studentId: string, colId: string, rawInput: string) => {
    const numericValue = normalizeNumericInput(rawInput);

    const nextData: GradeSheetData = {
      ...data,
      students: data.students.map((s) => {
        if (s.id !== studentId) return s;
        return {
          ...s,
          confidence: 'haute',
          scores: {
            ...s.scores,
            [colId]: {
              value: numericValue,
              rawText: rawInput,
              uncertain: false,
            },
          },
        };
      }),
    };

    onChange(syncAutoObservations(nextData, studentId));
  };

  const handleConfirmAllUncertain = () => {
    onChange({
      ...data,
      students: data.students.map((s) => {
        const nextScores: StudentRow['scores'] = {};
        for (const [k, cell] of Object.entries(s.scores)) {
          nextScores[k] = { ...cell, uncertain: false };
        }
        return { ...s, confidence: 'haute', scores: nextScores };
      }),
    });
    setFilterMode('all');
  };

  const handleAddStudent = () => {
    const nextNum = data.students.length + 1;
    const emptyScores: StudentRow['scores'] = {};
    for (const col of data.columns) {
      emptyScores[col.id] = { value: null, rawText: '', uncertain: false };
    }
    const newStudent: StudentRow = {
      id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      numero: nextNum,
      matricule: '',
      nom: '',
      prenom: '',
      scores: emptyScores,
      observation: '',
      confidence: 'haute',
    };
    onChange({
      ...data,
      students: [...data.students, newStudent],
    });
  };

  const handleDeleteStudent = (studentId: string) => {
    const remaining = data.students
      .filter((s) => s.id !== studentId)
      .map((s, idx) => ({ ...s, numero: idx + 1 }));
    onChange({
      ...data,
      students: remaining,
    });
  };

  const handleAddColumn = () => {
    const idx = data.columns.length + 1;
    const newCol: GradeColumn = {
      id: `col_${Date.now().toString(36)}`,
      label: `${t.newEvalPrefix} ${idx}`,
      maxScore: scale,
      coefficient: 1,
    };
    onChange({
      ...data,
      columns: [...data.columns, newCol],
      students: data.students.map((s) => ({
        ...s,
        scores: {
          ...s.scores,
          [newCol.id]: { value: null, rawText: '', uncertain: false },
        },
      })),
    });
    setEditingColumnId(newCol.id);
  };

  const handleUpdateColumn = (colId: string, patch: Partial<GradeColumn>) => {
    const nextData: GradeSheetData = {
      ...data,
      columns: data.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    };
    onChange(
      patch.maxScore !== undefined || patch.coefficient !== undefined
        ? syncAutoObservations(nextData)
        : nextData
    );
  };

  const handleDeleteColumn = (colId: string) => {
    if (data.columns.length <= 1) return;
    onChange({
      ...data,
      columns: data.columns.filter((c) => c.id !== colId),
    });
    setEditingColumnId(null);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
      {/* Top Action & Metadata Header */}
      <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{data.metadata.classe || t.unnamedClass}</span>
              <span aria-hidden="true">·</span>
              <span>{data.metadata.matiere || t.subjectDefault}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums" dir="ltr">
                {t.scalePrefix} /{scale}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {data.metadata.titre || t.sheetDefaultTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsObsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>{t.obsManageBtn}</span>
            </button>

            {onVerifyNames && (
              <button
                type="button"
                onClick={onVerifyNames}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SpellCheck className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <span>{t.spellCheckBtn}</span>
              </button>
            )}

            {onSaveToHistory && (
              <button
                type="button"
                disabled={isSavingHistory}
                onClick={onSaveToHistory}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSavingHistory ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : isHistorySaved ? (
                  <BookmarkCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isSavingHistory
                    ? t.savingHistory
                    : isHistorySaved
                    ? t.savedHistory
                    : t.saveHistory}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onCopyForExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedJustNow ? (
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              ) : (
                <ClipboardCopy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{copiedJustNow ? t.copied : t.copyBtn}</span>
            </button>

            <button
              type="button"
              onClick={onGoToInjection}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{hasTemplate ? t.pasteInMyExcel : t.importExcelAndPaste}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Editable Metadata Grid */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => setShowMetaDetails((v) => !v)}
              className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              {showMetaDetails ? t.hideHeader : t.editHeader}
            </button>
          </div>
          {showMetaDetails && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {t.metaClass}
                </label>
                <input
                  type="text"
                  value={data.metadata.classe}
                  placeholder={t.metaClassPh}
                  onChange={(e) => updateMetadata('classe', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {t.metaSubject}
                </label>
                <input
                  type="text"
                  value={data.metadata.matiere}
                  placeholder={t.metaSubjectPh}
                  onChange={(e) => updateMetadata('matiere', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {t.metaPeriod}
                </label>
                <input
                  type="text"
                  value={data.metadata.periode}
                  placeholder={t.metaPeriodPh}
                  onChange={(e) => updateMetadata('periode', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {t.metaSchool}
                </label>
                <input
                  type="text"
                  value={data.metadata.etablissement}
                  placeholder={t.metaSchoolPh}
                  onChange={(e) => updateMetadata('etablissement', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {t.metaTeacher}
                </label>
                <input
                  type="text"
                  value={data.metadata.professeur}
                  placeholder={t.metaTeacherPh}
                  onChange={(e) => updateMetadata('professeur', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {t.metaScale}
                </label>
                <div className="flex items-center gap-1.5">
                  {[10, 20, 40].map((val) => (
                    <button
                      key={val}
                      type="button"
                      dir="ltr"
                      onClick={() => updateMetadata('baremeParDefaut', val)}
                      className={`px-2 py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                        scale === val
                          ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      /{val}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    dir="ltr"
                    value={scale}
                    onChange={(e) =>
                      updateMetadata('baremeParDefaut', Math.max(1, Number(e.target.value) || 10))
                    }
                    className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Verification Warning Banner */}
      {uncertainCount > 0 && (
        <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
            <span>{t.uncertainAlert(uncertainCount)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setFilterMode((m) => (m === 'uncertain' ? 'all' : 'uncertain'))
              }
              className="px-2.5 py-1 rounded text-xs font-medium bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {filterMode === 'uncertain' ? t.showAll : t.filterUncertain}
            </button>
            <button
              type="button"
              onClick={handleConfirmAllUncertain}
              className="px-2.5 py-1 rounded text-xs font-medium bg-amber-700 hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500 text-white cursor-pointer whitespace-nowrap"
            >
              {t.validateAll}
            </button>
          </div>
        </div>
      )}

      {/* Name Spell-Check Summary Banner */}
      {hasSpellSummary && (
        <div className="px-4 py-2.5 bg-teal-50/80 dark:bg-teal-950/30 border-b border-teal-200 dark:border-teal-800 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-teal-900 dark:text-teal-200">
            <SpellCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
            <span>
              {t.spellSummaryBanner(
                spellStats.autoCorrected,
                spellStats.suggestions,
                spellStats.unmatched
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {spellStats.suggestions > 0 && (
              <button
                type="button"
                onClick={handleApplyAllSuggestions}
                className="px-2.5 py-1 rounded text-xs font-medium bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white cursor-pointer whitespace-nowrap"
              >
                {t.applyAllSuggestions}
              </button>
            )}
            <button
              type="button"
              onClick={handleDismissSpellCheckBanner}
              className="px-2.5 py-1 rounded text-xs font-medium bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              {t.dismissSpellBanner}
            </button>
          </div>
        </div>
      )}

      {/* Table Filter / Add Controls */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPh}
              className="ps-8 pe-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 w-48"
            />
          </div>

          <select
            aria-label={t.sortOriginal}
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
          >
            <option value="original">{t.sortOriginal}</option>
            <option value="name">{t.sortName}</option>
            <option value="average_desc">{t.sortAvgDesc}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleAddColumn}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.addColumn}</span>
          </button>
          <button
            type="button"
            onClick={handleAddStudent}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-700 dark:bg-emerald-600 hover:bg-emerald-800 dark:hover:bg-emerald-500 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.addStudent}</span>
          </button>
        </div>
      </div>

      {/* Column Editor Bar */}
      {editingColumnId && (
        <div className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3 flex-wrap text-xs">
          {(() => {
            const col = data.columns.find((c) => c.id === editingColumnId);
            if (!col) return null;
            return (
              <>
                <span className="font-semibold text-slate-700 dark:text-slate-200">{t.selectedColumn}</span>
                <input
                  type="text"
                  value={col.label}
                  onChange={(e) => handleUpdateColumn(col.id, { label: e.target.value })}
                  className="px-2 py-1 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded text-xs w-36"
                  aria-label={t.selectedColumn}
                />
                <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <span>{t.colScale}</span>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={col.maxScore}
                    onChange={(e) =>
                      handleUpdateColumn(col.id, { maxScore: Math.max(1, Number(e.target.value) || 10) })
                    }
                    className="px-2 py-1 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded text-xs font-mono w-16"
                  />
                </label>
                <label className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <span>{t.colCoef}</span>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    dir="ltr"
                    value={col.coefficient}
                    onChange={(e) =>
                      handleUpdateColumn(col.id, {
                        coefficient: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="px-2 py-1 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded text-xs font-mono w-16"
                  />
                </label>
                {data.columns.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteColumn(col.id)}
                    className="text-red-700 dark:text-red-400 hover:underline font-medium cursor-pointer"
                  >
                    {t.deleteCol}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingColumnId(null)}
                  className="ms-auto px-2.5 py-1 bg-emerald-700 dark:bg-emerald-600 text-white rounded text-xs font-medium cursor-pointer"
                >
                  {t.close}
                </button>
              </>
            );
          })()}
        </div>
      )}

      {/* Mobile Touch Card List (< 768px) */}
      <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
        {displayedStudents.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">{t.noMatch}</div>
        ) : (
          displayedStudents.map((student) => {
            const avg = computeStudentAverage(student, data.columns, scale);
            const rank = ranks[student.id];
            const obsBasis = computeObservationBasis(
              student,
              data.columns,
              scale,
              resolvedObsSourceColId
            );
            const autoMention = computeMention(
              obsBasis.value,
              obsBasis.scale,
              preferredObsLang
            );

            const nc = student.nameCheck;
            return (
              <div key={student.id} className="p-4 space-y-3 bg-white dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    <span>#{student.numero}</span>
                    {nc?.status === 'verified' && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                        aria-label={t.spellVerifiedTitle}
                      />
                    )}
                    {avg !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100" dir="ltr">
                          {t.thAvg} {avg.toFixed(2)}/{scale}
                        </span>
                      </>
                    )}
                    {rank !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {t.thRank} {rank}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteStudent(student.id)}
                    title={t.deleteStudentTitle}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={student.nom}
                      placeholder={t.lastNamePh}
                      onChange={(e) => updateStudentField(student.id, 'nom', e.target.value)}
                      className={`min-h-[44px] px-3 text-sm font-medium text-slate-900 dark:text-slate-100 border rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 ${
                        nc?.status === 'auto_corrected'
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                          : nc?.status === 'suggestion'
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    />
                    <input
                      type="text"
                      value={student.prenom}
                      placeholder={t.firstNamePh}
                      onChange={(e) => updateStudentField(student.id, 'prenom', e.target.value)}
                      className={`min-h-[44px] px-3 text-sm text-slate-800 dark:text-slate-200 border rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 ${
                        nc?.status === 'auto_corrected'
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
                          : nc?.status === 'suggestion'
                          ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                      }`}
                    />
                  </div>

                  {nc?.status === 'auto_corrected' && (
                    <div className="flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300 px-0.5">
                      <span className="inline-flex items-center gap-1 truncate">
                        <SpellCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {t.spellCorrectedFrom(`${nc.originalNom} ${nc.originalPrenom}`.trim())}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRevertOcrName(student.id)}
                        className="inline-flex items-center gap-1 font-medium underline hover:text-emerald-950 dark:hover:text-emerald-100 shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>{t.revertOcrBtn}</span>
                      </button>
                    </div>
                  )}

                  {nc?.status === 'suggestion' && (
                    <div className="flex items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300 px-0.5">
                      <button
                        type="button"
                        onClick={() => handleApplyNameSuggestion(student.id)}
                        title={t.applySuggestionTitle}
                        className="inline-flex items-center gap-1 font-medium hover:underline truncate cursor-pointer"
                      >
                        <SpellCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {t.spellSuggestionPrefix} {`${nc.suggestedNom} ${nc.suggestedPrenom}`.trim()}
                        </span>
                      </button>
                    </div>
                  )}

                  {nc?.status === 'unmatched' && (
                    <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 px-0.5">
                      <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.spellUnmatchedHint}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {data.columns.map((col) => {
                    const entry = student.scores[col.id] ?? {
                      value: null,
                      rawText: '',
                      uncertain: false,
                    };
                    const displayVal =
                      entry.rawText !== ''
                        ? entry.rawText
                        : entry.value !== null
                        ? String(entry.value)
                        : '';
                    const isUncertain = entry.uncertain;
                    const outOfRange =
                      entry.value !== null && (entry.value < 0 || entry.value > col.maxScore);

                    return (
                      <div key={col.id} className="space-y-1">
                        <label className="flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                          {isUncertain && (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                          )}
                          <span className="truncate">
                            {col.label} (/{col.maxScore})
                          </span>
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          dir="ltr"
                          value={displayVal}
                          placeholder="—"
                          onChange={(e) =>
                            updateStudentScore(student.id, col.id, e.target.value)
                          }
                          className={`w-full min-h-[44px] px-3 text-right font-mono tabular-nums text-sm rounded-lg border focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500 ${
                            outOfRange
                              ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200 font-semibold'
                              : isUncertain
                              ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-200 font-semibold'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    list="observation-tiers-list"
                    value={student.observation}
                    placeholder={autoMention}
                    onChange={(e) =>
                      updateStudentField(student.id, 'observation', e.target.value)
                    }
                    className="flex-1 min-h-[40px] px-3 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                  />
                  {!student.observation.trim() && obsBasis.value !== null && (
                    <button
                      type="button"
                      onClick={() => updateStudentField(student.id, 'observation', autoMention)}
                      title={`${t.obsQuickPick} ${autoMention}`}
                      className="min-h-[40px] px-2.5 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-xs font-medium shrink-0 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop High-Density Editable Spreadsheet Table (>= 768px) */}
      <div className="hidden md:block overflow-x-auto max-h-[540px]">
        <table className="w-full border-collapse text-start">
          <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <tr>
              <th className="px-3 py-2.5 w-11 text-center border-e border-slate-200 dark:border-slate-700">{t.thNum}</th>
              <th className="px-3 py-2.5 min-w-[130px] border-e border-slate-200 dark:border-slate-700">{t.thLastName}</th>
              <th className="px-3 py-2.5 min-w-[130px] border-e border-slate-200 dark:border-slate-700">{t.thFirstName}</th>
              {data.columns.map((col) => (
                <th
                  key={col.id}
                  className="px-2.5 py-2 min-w-[96px] text-center border-e border-slate-200 dark:border-slate-700"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setEditingColumnId((prev) => (prev === col.id ? null : col.id))
                    }
                    className="w-full text-center hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    <span className="block truncate">{col.label}</span>
                    <span className="block text-[10px] font-mono font-normal text-slate-500 dark:text-slate-400" dir="ltr">
                      /{col.maxScore}
                      {col.coefficient !== 1 ? ` · ×${col.coefficient}` : ''}
                    </span>
                  </button>
                </th>
              ))}
              <th className="px-3 py-2.5 w-24 text-end border-e border-slate-200 dark:border-slate-700 bg-slate-200/50 dark:bg-slate-700/60">
                {t.thAvg} /{scale}
              </th>
              <th className="px-2.5 py-2.5 w-14 text-center border-e border-slate-200 dark:border-slate-700">{t.thRank}</th>
              <th className="px-3 py-2.5 min-w-[160px] border-e border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsObsModalOpen(true)}
                  className="inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                  title={t.obsManageBtn}
                >
                  <span>{t.thObs}</span>
                  <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                </button>
              </th>
              <th className="px-2 py-2.5 w-10 text-center" aria-label={t.deleteStudentTitle} />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {displayedStudents.length === 0 ? (
              <tr>
                <td
                  colSpan={6 + data.columns.length}
                  className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                >
                  {t.noMatch}
                </td>
              </tr>
            ) : (
              displayedStudents.map((student) => {
                const avg = computeStudentAverage(student, data.columns, scale);
                const rank = ranks[student.id];
                const obsBasis = computeObservationBasis(
                  student,
                  data.columns,
                  scale,
                  resolvedObsSourceColId
                );
                const autoMention = computeMention(
                  obsBasis.value,
                  obsBasis.scale,
                  preferredObsLang
                );

                const nc = student.nameCheck;
                const hasNameSubline =
                  nc?.status === 'auto_corrected' ||
                  nc?.status === 'suggestion' ||
                  nc?.status === 'unmatched';

                return (
                  <tr
                    key={student.id}
                    className="hover:bg-slate-50/90 dark:hover:bg-slate-800/60 transition-colors group"
                  >
                    <td className="px-2 py-1 text-center font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 border-e border-slate-100 dark:border-slate-800">
                      {student.numero}
                    </td>

                    <td
                      className={`p-0 border-e border-slate-100 dark:border-slate-800 align-top ${
                        nc?.status === 'auto_corrected'
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : nc?.status === 'suggestion'
                          ? 'bg-amber-50/40 dark:bg-amber-950/20'
                          : ''
                      }`}
                    >
                      <div className="flex items-center">
                        <input
                          type="text"
                          value={student.nom}
                          placeholder={t.lastNamePh}
                          onChange={(e) => updateStudentField(student.id, 'nom', e.target.value)}
                          className={`w-full px-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 bg-transparent focus:bg-emerald-50/40 dark:focus:bg-emerald-950/30 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-emerald-700 dark:focus:ring-emerald-500 ${
                            hasNameSubline ? 'h-8' : 'h-10'
                          }`}
                        />
                        {nc?.status === 'verified' && (
                          <span title={t.spellVerifiedTitle} className="me-1.5 shrink-0 inline-flex">
                            <CheckCircle2
                              className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400"
                              aria-label={t.spellVerifiedTitle}
                            />
                          </span>
                        )}
                      </div>

                      {nc?.status === 'auto_corrected' && (
                        <div className="px-2.5 pb-1 flex items-center justify-between gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                          <span className="truncate">
                            {t.spellCorrectedFrom(`${nc.originalNom} ${nc.originalPrenom}`.trim())}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRevertOcrName(student.id)}
                            className="inline-flex items-center gap-0.5 font-medium underline hover:text-emerald-900 dark:hover:text-emerald-200 shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>{t.revertOcrBtn}</span>
                          </button>
                        </div>
                      )}

                      {nc?.status === 'suggestion' && (
                        <div className="px-2.5 pb-1 flex items-center text-[11px]">
                          <button
                            type="button"
                            onClick={() => handleApplyNameSuggestion(student.id)}
                            title={t.applySuggestionTitle}
                            className="inline-flex items-center gap-1 font-medium text-amber-800 dark:text-amber-300 hover:underline truncate cursor-pointer"
                          >
                            <SpellCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {t.spellSuggestionPrefix} {`${nc.suggestedNom} ${nc.suggestedPrenom}`.trim()}
                            </span>
                          </button>
                        </div>
                      )}

                      {nc?.status === 'unmatched' && (
                        <div className="px-2.5 pb-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <HelpCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{t.spellUnmatchedHint}</span>
                        </div>
                      )}
                    </td>

                    <td
                      className={`p-0 border-e border-slate-100 dark:border-slate-800 align-top ${
                        nc?.status === 'auto_corrected'
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                          : nc?.status === 'suggestion'
                          ? 'bg-amber-50/40 dark:bg-amber-950/20'
                          : ''
                      }`}
                    >
                      <input
                        type="text"
                        value={student.prenom}
                        placeholder={t.firstNamePh}
                        onChange={(e) => updateStudentField(student.id, 'prenom', e.target.value)}
                        className="w-full h-10 px-2.5 text-sm text-slate-800 dark:text-slate-200 bg-transparent focus:bg-emerald-50/40 dark:focus:bg-emerald-950/30 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-emerald-700 dark:focus:ring-emerald-500"
                      />
                    </td>

                    {data.columns.map((col) => {
                      const entry = student.scores[col.id] ?? {
                        value: null,
                        rawText: '',
                        uncertain: false,
                      };
                      const displayVal =
                        entry.rawText !== ''
                          ? entry.rawText
                          : entry.value !== null
                          ? String(entry.value)
                          : '';
                      const isUncertain = entry.uncertain;
                      const outOfRange =
                        entry.value !== null && (entry.value < 0 || entry.value > col.maxScore);

                      return (
                        <td
                          key={col.id}
                          className={`p-0 border-e border-slate-100 dark:border-slate-800 relative ${
                            outOfRange
                              ? 'bg-red-50 dark:bg-red-950/40'
                              : isUncertain
                              ? 'bg-amber-50 dark:bg-amber-950/40'
                              : ''
                          }`}
                        >
                          <div className="flex items-center h-10">
                            {isUncertain && (
                              <AlertTriangle
                                className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 ms-1.5 shrink-0"
                                aria-label={t.uncertainTitle}
                              />
                            )}
                            <input
                              type="text"
                              inputMode="decimal"
                              dir="ltr"
                              value={displayVal}
                              placeholder="—"
                              onChange={(e) =>
                                updateStudentScore(student.id, col.id, e.target.value)
                              }
                              title={
                                outOfRange
                                  ? t.outOfRangeTitle(col.maxScore)
                                  : isUncertain
                                  ? t.uncertainTitle
                                  : undefined
                              }
                              className={`w-full h-10 px-2 text-right font-mono tabular-nums text-sm bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-emerald-700 dark:focus:ring-emerald-500 ${
                                outOfRange
                                  ? 'text-red-800 dark:text-red-200 font-semibold'
                                  : isUncertain
                                  ? 'text-amber-950 dark:text-amber-200 font-semibold'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            />
                          </div>
                        </td>
                      );
                    })}

                    <td className="px-3 py-1 text-end font-mono tabular-nums font-semibold text-sm text-slate-900 dark:text-slate-100 bg-slate-50 dark:bg-slate-800/50 border-e border-slate-100 dark:border-slate-800">
                      {avg !== null ? avg.toFixed(2) : '—'}
                    </td>

                    <td className="px-2 py-1 text-center font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 border-e border-slate-100 dark:border-slate-800">
                      {rank !== null ? String(rank) : '—'}
                    </td>

                    <td className="p-0 border-e border-slate-100 dark:border-slate-800">
                      <div className="flex items-center">
                        <input
                          type="text"
                          list="observation-tiers-list"
                          value={student.observation}
                          placeholder={autoMention}
                          onChange={(e) =>
                            updateStudentField(student.id, 'observation', e.target.value)
                          }
                          className="w-full h-10 px-2.5 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-transparent focus:bg-emerald-50/40 dark:focus:bg-emerald-950/30 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-emerald-700 dark:focus:ring-emerald-500"
                        />
                        {!student.observation.trim() && obsBasis.value !== null && (
                          <button
                            type="button"
                            onClick={() => updateStudentField(student.id, 'observation', autoMention)}
                            title={`${t.obsQuickPick} ${autoMention}`}
                            className="px-1.5 h-10 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteStudent(student.id)}
                        title={t.deleteStudentTitle}
                        className="p-1.5 rounded text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 opacity-70 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <datalist id="observation-tiers-list">
        {OBSERVATION_TIERS.map((tier) => (
          <option key={tier.id} value={lang === 'ar' ? tier.labelAr : tier.labelFr} />
        ))}
        {OBSERVATION_TIERS.map((tier) => (
          <option key={`${tier.id}_alt`} value={lang === 'ar' ? tier.labelFr : tier.labelAr} />
        ))}
      </datalist>

      {data.notesExtraction && (
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-800 dark:text-slate-100">{t.extractionNotes}</span>
          {data.notesExtraction}
        </div>
      )}

      <ObservationManagerModal
        isOpen={isObsModalOpen}
        onClose={() => setIsObsModalOpen(false)}
        lang={lang}
        defaultObsLang={preferredObsLang}
        sourceColId={resolvedObsSourceColId}
        students={data.students}
        columns={data.columns}
        scale={scale}
        onApply={(updatedStudents, nextSourceColId) => {
          onChange({
            ...data,
            metadata: {
              ...data.metadata,
              observationSourceColId: nextSourceColId,
            },
            students: updatedStudents,
          });
        }}
      />
    </div>
  );
};
