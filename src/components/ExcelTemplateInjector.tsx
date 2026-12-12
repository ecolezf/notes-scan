import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ClipboardCopy,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import {
  computeMention,
  computeObservationBasis,
  detectDefaultObservationSourceColId,
  detectPreferredObservationLang,
  getTargetedSheetNames,
  isAutoObservationLabel,
  OBSERVATION_TIERS,
  resolveGradeTarget,
  type CrossSheetColumnTarget,
  type ExcelTemplateMapping,
  type GradeSheetData,
  type LoadedExcelTemplate,
  type MultiSheetInjectionJob,
  type SheetObservationMapping,
} from '../types/gradeSheet.ts';
import {
  computeStudentMatches,
  detectSheetObservationCol,
  getExcelRowDisplayName,
  injectMultipleSheetsIntoExcelWorkbook,
  reanalyzeExcelSheetRows,
} from '../utils/excelTemplate.ts';

function encodeCrossSheetTarget(
  sheets: LoadedExcelTemplate['sheets'],
  target: CrossSheetColumnTarget | null
): string {
  if (!target) return '';
  const sheetIdx = sheets.findIndex((s) => s.name === target.sheetName);
  if (sheetIdx < 0) return '';
  return `${sheetIdx}:${target.colIndex}`;
}

function decodeCrossSheetTarget(
  sheets: LoadedExcelTemplate['sheets'],
  encoded: string
): CrossSheetColumnTarget | null {
  if (!encoded) return null;
  const sep = encoded.indexOf(':');
  if (sep < 0) return null;
  const sheetIdx = Number(encoded.slice(0, sep));
  const colIndex = Number(encoded.slice(sep + 1));
  if (!Number.isInteger(sheetIdx) || !Number.isInteger(colIndex) || colIndex <= 0) {
    return null;
  }
  const sheet = sheets[sheetIdx];
  if (!sheet) return null;
  return { sheetName: sheet.name, colIndex };
}

interface ExcelTemplateInjectorProps {
  lang: Lang;
  template: LoadedExcelTemplate | null;
  mapping: ExcelTemplateMapping | null;
  gradeData: GradeSheetData | null;
  savedSheetJobs: Record<string, MultiSheetInjectionJob>;
  onSaveSheetJob: (job: MultiSheetInjectionJob) => void;
  onSaveSheetAndScanNext: (job: MultiSheetInjectionJob) => void;
  onUpdateGradeData: (next: GradeSheetData) => void;
  onUploadTemplateFile: (file: File) => Promise<void>;
  onUpdateMapping: (next: ExcelTemplateMapping) => void;
  onUpdateTemplateSheet: (
    sheetName: string,
    updatedSummary: LoadedExcelTemplate['sheets'][number]
  ) => void;
  onCopyForExcel: () => void;
  copiedJustNow: boolean;
  onGoToCapture: () => void;
  onGoToTable: () => void;
}

function parseNumericInput(rawInput: string): number | null {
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

export const ExcelTemplateInjector: React.FC<ExcelTemplateInjectorProps> = ({
  lang,
  template,
  mapping,
  gradeData,
  savedSheetJobs,
  onSaveSheetJob,
  onSaveSheetAndScanNext,
  onUpdateGradeData,
  onUploadTemplateFile,
  onUpdateMapping,
  onUpdateTemplateSheet,
  onCopyForExcel,
  copiedJustNow,
  onGoToCapture,
  onGoToTable,
}) => {
  const t = TRANSLATIONS[lang].injector;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [manualOverrides, setManualOverrides] = useState<Record<string, number | null>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isInjecting, setIsInjecting] = useState(false);

  const activeSheet = useMemo(() => {
    if (!template || !mapping) return null;
    return template.sheets.find((s) => s.name === mapping.sheetName) ?? template.sheets[0] ?? null;
  }, [template, mapping]);

  const emptyColumnsCount = useMemo(() => {
    if (!activeSheet) return 0;
    return activeSheet.columns.filter((c) => c.isEmpty).length;
  }, [activeSheet]);

  const targetedSheetNames = useMemo(() => {
    if (!mapping) return [];
    if (!gradeData) return [mapping.sheetName];
    return getTargetedSheetNames(mapping, gradeData.columns);
  }, [mapping, gradeData]);

  const resolvedObsMap = useMemo(() => {
    const result: Record<string, SheetObservationMapping> = {};
    if (!template || !mapping) return result;
    for (const sName of targetedSheetNames) {
      const explicit = mapping.crossSheetObservationMappings?.[sName];
      if (explicit) {
        result[sName] = explicit;
      } else if (sName === mapping.sheetName) {
        result[sName] = {
          colTarget:
            mapping.observationCol !== null
              ? { sheetName: mapping.sheetName, colIndex: mapping.observationCol }
              : null,
          sourceColId: mapping.observationSourceColId,
        };
      } else {
        const sheetSummary = template.sheets.find((s) => s.name === sName);
        const obsColIdx = sheetSummary ? detectSheetObservationCol(sheetSummary) : null;
        result[sName] = {
          colTarget: obsColIdx !== null ? { sheetName: sName, colIndex: obsColIdx } : null,
        };
      }
    }
    return result;
  }, [template, mapping, targetedSheetNames]);

  const hasAnyMappedObservation = useMemo(
    () => Object.values(resolvedObsMap).some((cfg) => cfg.colTarget !== null),
    [resolvedObsMap]
  );

  const activeSheetObsConfig = useMemo(() => {
    if (!activeSheet || !mapping) return null;
    const direct = resolvedObsMap[activeSheet.name];
    if (direct?.colTarget?.sheetName === activeSheet.name) {
      return { sourceSheetName: activeSheet.name, ...direct };
    }
    for (const [srcName, cfg] of Object.entries(resolvedObsMap)) {
      if (cfg.colTarget?.sheetName === activeSheet.name) {
        return { sourceSheetName: srcName, ...cfg };
      }
    }
    return null;
  }, [activeSheet, mapping, resolvedObsMap]);

  const obsTargetCol = useMemo(() => {
    if (!activeSheet || !mapping) return null;
    const colIdx = activeSheetObsConfig
      ? activeSheetObsConfig.colTarget?.colIndex ?? null
      : mapping.observationCol;
    if (!colIdx) return null;
    return activeSheet.columns.find((c) => c.colIndex === colIdx) ?? null;
  }, [activeSheet, mapping, activeSheetObsConfig]);

  const effectiveObsLang: 'ar' | 'fr' = useMemo(() => {
    if (mapping?.observationLang) return mapping.observationLang;
    if (gradeData) {
      return detectPreferredObservationLang(gradeData, lang, obsTargetCol?.headerLabel);
    }
    return lang === 'ar' ? 'ar' : 'fr';
  }, [mapping?.observationLang, gradeData, lang, obsTargetCol?.headerLabel]);

  const autoFillObs = mapping?.autoFillObservations !== false;

  const effectiveObsSourceColId = useMemo(() => {
    if (mapping?.observationSourceColId !== undefined) {
      return mapping.observationSourceColId;
    }
    if (!gradeData) return null;
    if (gradeData.metadata.observationSourceColId !== undefined) {
      return gradeData.metadata.observationSourceColId;
    }
    const mappedHeaders: Record<string, string> = {};
    if (activeSheet && mapping) {
      for (const [colId, colIdx] of Object.entries(mapping.gradeMappings)) {
        if (colIdx !== null) {
          const header = activeSheet.columns.find((c) => c.colIndex === colIdx)?.headerLabel;
          if (header) mappedHeaders[colId] = header;
        }
      }
    }
    return detectDefaultObservationSourceColId(gradeData.columns, mappedHeaders);
  }, [mapping, gradeData, activeSheet]);

  const activeSheetObsBasisCols = useMemo(() => {
    if (!gradeData || !mapping || !activeSheet) return [];
    const srcSheet = activeSheetObsConfig?.sourceSheetName ?? activeSheet.name;
    const colsForSheet = gradeData.columns.filter((c) => {
      const target = resolveGradeTarget(mapping, c.id);
      return target?.sheetName === srcSheet;
    });
    return colsForSheet.length > 0 ? colsForSheet : gradeData.columns;
  }, [gradeData, mapping, activeSheet, activeSheetObsConfig]);

  const isMultiSheetTargetActive = useMemo(
    () =>
      targetedSheetNames.length > 1 ||
      (targetedSheetNames.length === 1 &&
        mapping !== null &&
        targetedSheetNames[0] !== mapping.sheetName),
    [targetedSheetNames, mapping]
  );

  const studentMatches = useMemo(() => {
    if (!activeSheet || !mapping || !gradeData) return {};
    return computeStudentMatches(activeSheet, mapping, gradeData.students);
  }, [activeSheet, mapping, gradeData]);

  // Reverse lookup: for each Excel reference rowIndex -> which scanned student is assigned to it
  const excelRowToStudent = useMemo(() => {
    const map: Record<number, GradeSheetData['students'][number]> = {};
    if (!gradeData) return map;
    for (const s of gradeData.students) {
      const override = manualOverrides[s.id];
      const autoRow = studentMatches[s.id]?.matchedExcelRowIndex ?? null;
      const effective = override !== undefined ? override : autoRow;
      if (effective !== null && !map[effective]) {
        map[effective] = s;
      }
    }
    return map;
  }, [gradeData, studentMatches, manualOverrides]);

  const matchStats = useMemo(() => {
    if (!gradeData) return { total: 0, matched: 0, unmatched: 0 };
    let matched = 0;
    let unmatched = 0;
    for (const s of gradeData.students) {
      const override = manualOverrides[s.id];
      const autoRow = studentMatches[s.id]?.matchedExcelRowIndex ?? null;
      const finalRow = override !== undefined ? override : autoRow;
      if (finalRow !== null) matched++;
      else unmatched++;
    }
    return { total: gradeData.students.length, matched, unmatched };
  }, [gradeData, studentMatches, manualOverrides]);

  const handleFile = async (file: File) => {
    setErrorMessage(null);
    setStatusMessage(null);
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > 20 * 1024 * 1024) {
      setErrorMessage(t.errFormatXlsx);
      return;
    }
    try {
      await onUploadTemplateFile(file);
      setManualOverrides({});
    } catch {
      setErrorMessage(t.errReadXlsx);
    }
  };

  const handleRowBoundsChange = async (headerRow: number, startRow: number) => {
    if (!template || !mapping) return;
    const safeHeader = Math.max(1, headerRow);
    const safeStart = Math.max(safeHeader + 1, startRow);
    try {
      const updatedSummary = await reanalyzeExcelSheetRows(
        template.buffer,
        mapping.sheetName,
        safeHeader,
        safeStart
      );
      onUpdateTemplateSheet(mapping.sheetName, updatedSummary);
      onUpdateMapping({
        ...mapping,
        headerRowIndex: safeHeader,
        startDataRowIndex: safeStart,
      });
    } catch {
      setErrorMessage(t.errRereadRows);
    }
  };

  const handleAssignStudentToExcelRow = (excelRowIndex: number, newStudentId: string) => {
    if (!gradeData) return;
    setManualOverrides((prev) => {
      const next = { ...prev };
      // Clear any previous student manually or automatically pinned to this excelRowIndex
      for (const s of gradeData.students) {
        const current = next[s.id] !== undefined ? next[s.id] : studentMatches[s.id]?.matchedExcelRowIndex ?? null;
        if (current === excelRowIndex) {
          next[s.id] = null;
        }
      }
      if (newStudentId) {
        next[newStudentId] = excelRowIndex;
      }
      return next;
    });
  };

  const handleEditPlacedGrade = (studentId: string, colId: string, rawInput: string) => {
    if (!gradeData) return;
    const numericValue = parseNumericInput(rawInput);
    const scale =
      gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;

    onUpdateGradeData({
      ...gradeData,
      students: gradeData.students.map((s) => {
        if (s.id !== studentId) return s;
        const updatedScores = {
          ...s.scores,
          [colId]: {
            value: numericValue,
            rawText: rawInput,
            uncertain: false,
          },
        };
        const updatedStudent = { ...s, scores: updatedScores };
        if (autoFillObs && isAutoObservationLabel(s.observation)) {
          const basis = computeObservationBasis(
            updatedStudent,
            gradeData.columns,
            scale,
            effectiveObsSourceColId
          );
          updatedStudent.observation =
            basis.value !== null
              ? computeMention(basis.value, basis.scale, effectiveObsLang)
              : '';
        }
        return updatedStudent;
      }),
    });
  };

  const handleEditPlacedObservation = (studentId: string, rawObs: string) => {
    if (!gradeData) return;
    onUpdateGradeData({
      ...gradeData,
      students: gradeData.students.map((s) =>
        s.id === studentId ? { ...s, observation: rawObs } : s
      ),
    });
  };

  const handleChangeObsLang = (nextObsLang: 'ar' | 'fr') => {
    if (!mapping) return;
    onUpdateMapping({
      ...mapping,
      observationLang: nextObsLang,
    });
    if (gradeData) {
      const scale =
        gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;
      onUpdateGradeData({
        ...gradeData,
        students: gradeData.students.map((s) => {
          if (!isAutoObservationLabel(s.observation)) return s;
          const basis = computeObservationBasis(
            s,
            gradeData.columns,
            scale,
            effectiveObsSourceColId
          );
          if (basis.value === null) return s;
          return {
            ...s,
            observation: computeMention(basis.value, basis.scale, nextObsLang),
          };
        }),
      });
    }
  };

  const handleChangeObsSourceCol = (nextSourceColId: string | null) => {
    if (!mapping) return;
    onUpdateMapping({
      ...mapping,
      observationSourceColId: nextSourceColId,
    });
    if (gradeData) {
      const scale =
        gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;
      onUpdateGradeData({
        ...gradeData,
        metadata: {
          ...gradeData.metadata,
          observationSourceColId: nextSourceColId,
        },
        students: gradeData.students.map((s) => {
          if (!isAutoObservationLabel(s.observation)) return s;
          const basis = computeObservationBasis(s, gradeData.columns, scale, nextSourceColId);
          if (basis.value === null) {
            return s.observation ? { ...s, observation: '' } : s;
          }
          return {
            ...s,
            observation: computeMention(basis.value, basis.scale, effectiveObsLang),
          };
        }),
      });
    }
  };

  const handleToggleAutoFillObs = (enabled: boolean) => {
    if (!mapping) return;
    onUpdateMapping({
      ...mapping,
      autoFillObservations: enabled,
    });
    if (enabled && gradeData) {
      const scale =
        gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;
      onUpdateGradeData({
        ...gradeData,
        students: gradeData.students.map((s) => {
          if (s.observation.trim() !== '') return s;
          const basis = computeObservationBasis(
            s,
            gradeData.columns,
            scale,
            effectiveObsSourceColId
          );
          if (basis.value === null) return s;
          return {
            ...s,
            observation: computeMention(basis.value, basis.scale, effectiveObsLang),
          };
        }),
      });
    }
  };

  const handleSelectGradeTarget = (colId: string, encodedValue: string) => {
    if (!template || !mapping || !gradeData) return;
    const decoded = decodeCrossSheetTarget(template.sheets, encodedValue);

    const nextCrossGrade: Record<string, CrossSheetColumnTarget | null> = {};
    for (const c of gradeData.columns) {
      nextCrossGrade[c.id] =
        c.id === colId ? decoded : resolveGradeTarget(mapping, c.id);
    }

    const nextGradeMappings: Record<string, number | null> = {
      ...mapping.gradeMappings,
      [colId]: decoded && decoded.sheetName === mapping.sheetName ? decoded.colIndex : null,
    };

    const nextObsMap: Record<string, SheetObservationMapping> = {
      ...resolvedObsMap,
    };
    if (decoded && !nextObsMap[decoded.sheetName]) {
      const targetSheet = template.sheets.find((s) => s.name === decoded.sheetName);
      const obsCol = targetSheet ? detectSheetObservationCol(targetSheet) : null;
      nextObsMap[decoded.sheetName] = {
        colTarget: obsCol !== null ? { sheetName: decoded.sheetName, colIndex: obsCol } : null,
      };
    }

    onUpdateMapping({
      ...mapping,
      gradeMappings: nextGradeMappings,
      crossSheetGradeMappings: nextCrossGrade,
      crossSheetObservationMappings: nextObsMap,
    });
  };

  const handleSelectObsTarget = (sourceSheetName: string, encodedValue: string) => {
    if (!template || !mapping || !gradeData) return;
    const decoded = decodeCrossSheetTarget(template.sheets, encodedValue);
    const targetSheet = decoded
      ? template.sheets.find((s) => s.name === decoded.sheetName)
      : undefined;
    const nextHeader = decoded
      ? targetSheet?.columns.find((c) => c.colIndex === decoded.colIndex)?.headerLabel
      : undefined;
    const nextObsLang = nextHeader
      ? detectPreferredObservationLang(gradeData, effectiveObsLang, nextHeader)
      : effectiveObsLang;

    const currentEntry = resolvedObsMap[sourceSheetName] ?? { colTarget: null };
    const nextObsMap: Record<string, SheetObservationMapping> = {
      ...resolvedObsMap,
      [sourceSheetName]: {
        ...currentEntry,
        colTarget: decoded,
      },
    };

    const nextObservationCol =
      sourceSheetName === mapping.sheetName
        ? decoded && decoded.sheetName === mapping.sheetName
          ? decoded.colIndex
          : null
        : mapping.observationCol;

    onUpdateMapping({
      ...mapping,
      observationCol: nextObservationCol,
      observationLang: nextObsLang,
      crossSheetObservationMappings: nextObsMap,
    });
  };

  const handleChangeSheetObsSourceCol = (
    sourceSheetName: string,
    nextVal: string
  ) => {
    if (!mapping || !gradeData) return;
    // '__sheet_avg__' means average ONLY columns mapped to sourceSheetName (sourceColId = null).
    // '__avg__' (single-sheet) also maps to sourceColId = null.
    const nextSourceColId =
      nextVal === '__sheet_avg__' || nextVal === '__avg__' ? null : nextVal;

    const currentEntry = resolvedObsMap[sourceSheetName] ?? { colTarget: null };
    const nextObsMap: Record<string, SheetObservationMapping> = {
      ...resolvedObsMap,
      [sourceSheetName]: {
        ...currentEntry,
        sourceColId: nextSourceColId,
      },
    };

    if (!isMultiSheetTargetActive && sourceSheetName === mapping.sheetName) {
      onUpdateMapping({
        ...mapping,
        observationSourceColId: nextSourceColId,
        crossSheetObservationMappings: nextObsMap,
      });
      const scale =
        gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;
      onUpdateGradeData({
        ...gradeData,
        metadata: {
          ...gradeData.metadata,
          observationSourceColId: nextSourceColId,
        },
        students: gradeData.students.map((s) => {
          if (!isAutoObservationLabel(s.observation)) return s;
          const basis = computeObservationBasis(s, gradeData.columns, scale, nextSourceColId);
          if (basis.value === null) {
            return s.observation ? { ...s, observation: '' } : s;
          }
          return {
            ...s,
            observation: computeMention(basis.value, basis.scale, effectiveObsLang),
          };
        }),
      });
    } else {
      onUpdateMapping({
        ...mapping,
        crossSheetObservationMappings: nextObsMap,
      });
    }
  };

  const renderAllSheetColumnOptions = () => {
    if (!template || !activeSheet) return null;
    if (template.sheets.length <= 1) {
      return activeSheet.columns.map((ec) => {
        const sIdx = template.sheets.findIndex((s) => s.name === activeSheet.name);
        return (
          <option key={`${sIdx}:${ec.colIndex}`} value={`${sIdx}:${ec.colIndex}`}>
            {t.colLetterPrefix} {ec.colLetter} · {ec.headerLabel}
            {ec.isEmpty ? ` ${t.emptyColTag}` : ec.hasFormulas ? ` ${t.formulaTag}` : ''}
          </option>
        );
      });
    }
    return template.sheets.map((sheet, sIdx) => (
      <optgroup key={sheet.name} label={sheet.name}>
        {sheet.columns.map((ec) => (
          <option key={`${sIdx}:${ec.colIndex}`} value={`${sIdx}:${ec.colIndex}`}>
            {sheet.name} · {t.colLetterPrefix} {ec.colLetter} · {ec.headerLabel}
            {ec.isEmpty ? ` ${t.emptyColTag}` : ec.hasFormulas ? ` ${t.formulaTag}` : ''}
          </option>
        ))}
      </optgroup>
    ));
  };

  const computePreviewObsForActiveSheet = (
    student: GradeSheetData['students'][number]
  ): string => {
    if (!gradeData || !mapping) return '';
    const storedObs = student.observation.trim();
    if (
      !isMultiSheetTargetActive &&
      (storedObs !== '' || !autoFillObs)
    ) {
      return storedObs;
    }
    if (
      storedObs !== '' &&
      (!autoFillObs || !isAutoObservationLabel(storedObs))
    ) {
      return storedObs;
    }
    if (!autoFillObs) return storedObs;

    const scale =
      gradeData.metadata.baremeParDefaut > 0 ? gradeData.metadata.baremeParDefaut : 10;
    const basisCols =
      activeSheetObsBasisCols.length > 0 ? activeSheetObsBasisCols : gradeData.columns;
    const explicitSourceColId = activeSheetObsConfig?.sourceColId;
    const resolvedSourceColId =
      explicitSourceColId !== undefined
        ? explicitSourceColId
        : isMultiSheetTargetActive
        ? basisCols.length === 1
          ? basisCols[0].id
          : detectDefaultObservationSourceColId(basisCols)
        : effectiveObsSourceColId;

    const basis = computeObservationBasis(
      student,
      resolvedSourceColId ? gradeData.columns : basisCols,
      scale,
      resolvedSourceColId
    );
    if (basis.value === null) return '';
    return computeMention(basis.value, basis.scale, effectiveObsLang);
  };

  const buildCurrentJob = (): MultiSheetInjectionJob | null => {
    if (!mapping || !gradeData) return null;
    const writtenCount =
      mapping.writeMode === 'fill_sequential'
        ? gradeData.students.length
        : matchStats.matched + (mapping.appendUnmatched ? matchStats.unmatched : 0);

    return {
      sheetName: mapping.sheetName,
      mapping,
      gradeData,
      matches: studentMatches,
      manualOverrides,
      writtenCount,
    };
  };

  const handleSaveCurrentSheetForNext = () => {
    const currentJob = buildCurrentJob();
    if (!currentJob) return;
    setErrorMessage(null);
    onSaveSheetAndScanNext(currentJob);
    setManualOverrides({});
  };

  const handleInjectAndDownload = async () => {
    if (!template || !mapping || !gradeData) return;
    const currentJob = buildCurrentJob();
    if (!currentJob) return;

    setIsInjecting(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      onSaveSheetJob(currentJob);
      const combinedJobs: Record<string, MultiSheetInjectionJob> = {
        ...savedSheetJobs,
        [currentJob.sheetName]: currentJob,
      };
      const jobList = Object.values(combinedJobs);

      const { blob, totalWrittenCount, sheetsFilled } =
        await injectMultipleSheetsIntoExcelWorkbook(
          template.buffer,
          jobList,
          template.sheets
        );

      const baseName =
        template.fileName
          .replace(/\.xlsx$/i, '')
          .replace(/[\\/:*?"<>|\u0000-\u001F]+/g, '_')
          .trim() || 'releve_notes';
      const outputName = `${baseName}_rempli.xlsx`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = outputName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusMessage(
        sheetsFilled.length > 1
          ? t.successMultiSheetInjected(totalWrittenCount, sheetsFilled.length, outputName)
          : t.successInjected(totalWrittenCount, outputName)
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : t.errInject);
    } finally {
      setIsInjecting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.title}</h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">{t.subtitle}</p>
        </div>

        <div className="flex items-center gap-3">
          {gradeData ? (
            <button
              type="button"
              onClick={onGoToTable}
              className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {t.backToTable}
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToCapture}
              className="text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              {t.goToCapture}
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 dark:bg-red-950/50 dark:border-red-800 dark:text-red-200"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Step 1: Import user's own .xlsx reference file */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t.step1Title}</h2>
            {template && activeSheet ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t.step1Info(template.fileName, activeSheet.name, activeSheet.columns.length)} ·{' '}
                {t.referenceSummary(activeSheet.existingRows.length, emptyColumnsCount)}
                {template.sheets.length > 1 && ` · ${t.multiSheetCount(template.sheets.length)}`}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.step1Hint}</p>
            )}
          </div>

          {template && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.changeExcel}</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />

        {!template ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`min-h-[180px] rounded-lg border-2 border-dashed flex flex-col items-center justify-center p-6 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:border-slate-400 dark:hover:border-slate-600'
            }`}
          >
            <FileSpreadsheet className="w-8 h-8 text-teal-700 dark:text-teal-400 mb-3" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.dropExcelTitle}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">{t.dropExcelSub}</p>
            <span className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100">
              <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.browseXlsx}</span>
            </span>
          </div>
        ) : (
          activeSheet &&
          mapping && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {t.sheetLabel}
                </label>
                <select
                  value={mapping.sheetName}
                  onChange={async (e) => {
                    const nextSheet = template.sheets.find((s) => s.name === e.target.value);
                    if (!nextSheet) return;
                    onUpdateTemplateSheet(nextSheet.name, nextSheet);
                    setManualOverrides({});
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                >
                  {template.sheets.map((s) => {
                    const isFilled = Boolean(savedSheetJobs[s.name]);
                    return (
                      <option key={s.name} value={s.name}>
                        {isFilled ? '✓ ' : ''}
                        {s.name} ({t.linesCount(s.existingRows.length)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {t.headerRowLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  dir="ltr"
                  value={mapping.headerRowIndex}
                  onChange={(e) =>
                    handleRowBoundsChange(
                      Number(e.target.value) || 1,
                      mapping.startDataRowIndex
                    )
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {t.startRowLabel}
                </label>
                <input
                  type="number"
                  min={mapping.headerRowIndex + 1}
                  dir="ltr"
                  value={mapping.startDataRowIndex}
                  onChange={(e) =>
                    handleRowBoundsChange(
                      mapping.headerRowIndex,
                      Number(e.target.value) || mapping.headerRowIndex + 1
                    )
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                />
              </div>
            </div>
          )
        )}

        {template && Object.keys(savedSheetJobs).length > 0 && (
          <p className="text-xs font-medium text-teal-800 dark:text-teal-300 pt-1">
            {t.savedSheetsList(Object.keys(savedSheetJobs).join(', '))}
          </p>
        )}
      </div>

      {template && activeSheet && mapping && (
        <>
          {!gradeData ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex items-center justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {t.readyTitle(template.fileName)}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{t.readySub}</p>
              </div>
              <button
                type="button"
                onClick={onGoToCapture}
                className="min-h-[48px] px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.goCaptureBtn}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Step 2: Column & Mode Mapping */}
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.step2Title}</h2>
                  <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMapping({ ...mapping, writeMode: 'match_existing' })
                      }
                      className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                        mapping.writeMode === 'match_existing'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {t.modeMatchTitle}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMapping({ ...mapping, writeMode: 'fill_sequential' })
                      }
                      className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                        mapping.writeMode === 'fill_sequential'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {t.modeSeqTitle}
                    </button>
                  </div>

                  <div className="space-y-2 pt-0.5">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mapping.pasteOnlyGrades}
                        onChange={(e) =>
                          onUpdateMapping({ ...mapping, pasteOnlyGrades: e.target.checked })
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {t.pasteOnlyGradesLabel}
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mapping.onlyFillEmptyCells}
                        onChange={(e) =>
                          onUpdateMapping({ ...mapping, onlyFillEmptyCells: e.target.checked })
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-700"
                      />
                      <span className="text-xs text-slate-700 dark:text-slate-300">{t.onlyFillEmptyLabel}</span>
                    </label>

                    {mapping.writeMode === 'match_existing' && !mapping.pasteOnlyGrades && (
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mapping.appendUnmatched}
                          onChange={(e) =>
                            onUpdateMapping({ ...mapping, appendUnmatched: e.target.checked })
                          }
                          className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-700"
                        />
                        <span className="text-xs text-slate-700 dark:text-slate-300">{t.appendUnmatched}</span>
                      </label>
                    )}
                  </div>
                </div>

                {/* Column mapping selectors */}
                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{t.mappingTitle}</p>

                  <div className="space-y-2.5">
                    {gradeData.columns.map((gCol) => {
                      const currentTarget = resolveGradeTarget(mapping, gCol.id);
                      const selectValue = encodeCrossSheetTarget(
                        template.sheets,
                        currentTarget
                      );
                      return (
                        <div key={gCol.id} className="grid grid-cols-12 items-center gap-2">
                          <div
                            className="col-span-5 text-xs font-medium text-slate-800 dark:text-slate-200 truncate"
                            title={`${gCol.label} /${gCol.maxScore}`}
                          >
                            {t.notePrefix} : {gCol.label}
                            <span className="text-slate-400 dark:text-slate-500 font-mono ms-1" dir="ltr">
                              /{gCol.maxScore}
                            </span>
                          </div>
                          <div className="col-span-7">
                            <select
                              value={selectValue}
                              onChange={(e) =>
                                handleSelectGradeTarget(gCol.id, e.target.value)
                              }
                              className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                            >
                              <option value="">{t.dontPaste}</option>
                              {renderAllSheetColumnOptions()}
                            </select>
                          </div>
                        </div>
                      );
                    })}

                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      {targetedSheetNames.length > 1 && (
                        <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 pt-1">
                          {t.obsBySheetTitle}
                        </p>
                      )}

                      {targetedSheetNames.map((srcSheetName) => {
                        const obsCfg = resolvedObsMap[srcSheetName];
                        const encodedObsVal = encodeCrossSheetTarget(
                          template.sheets,
                          obsCfg?.colTarget ?? null
                        );
                        const obsLabel =
                          targetedSheetNames.length > 1
                            ? `${t.fieldObs} · ${srcSheetName}`
                            : t.fieldObs;

                        return (
                          <div
                            key={`obs_row_${srcSheetName}`}
                            className="grid grid-cols-12 items-center gap-2"
                          >
                            <div
                              className="col-span-5 text-xs font-medium text-slate-800 dark:text-slate-200 truncate"
                              title={obsLabel}
                            >
                              {obsLabel}
                            </div>
                            <div className="col-span-7">
                              <select
                                value={encodedObsVal}
                                onChange={(e) =>
                                  handleSelectObsTarget(srcSheetName, e.target.value)
                                }
                                className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                              >
                                <option value="">{t.ignoreOption}</option>
                                {renderAllSheetColumnOptions()}
                              </select>
                            </div>
                          </div>
                        );
                      })}

                      {hasAnyMappedObservation && (
                        <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                          <div className="grid grid-cols-2 gap-1 bg-slate-200/70 dark:bg-slate-900/60 p-0.5 rounded-md">
                            <button
                              type="button"
                              onClick={() => handleChangeObsLang('ar')}
                              className={`py-1 px-2 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                                effectiveObsLang === 'ar'
                                  ? 'bg-white dark:bg-slate-700 text-emerald-800 dark:text-emerald-200 shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                              }`}
                            >
                              العربية (ممتاز…)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleChangeObsLang('fr')}
                              className={`py-1 px-2 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                                effectiveObsLang === 'fr'
                                  ? 'bg-white dark:bg-slate-700 text-emerald-800 dark:text-emerald-200 shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                              }`}
                            >
                              Français (Excellent…)
                            </button>
                          </div>

                          {gradeData.columns.length > 1 &&
                            (!isMultiSheetTargetActive ? (
                              <div className="space-y-1">
                                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                  {t.obsBasisLabel}
                                </label>
                                <select
                                  value={effectiveObsSourceColId ?? '__avg__'}
                                  onChange={(e) =>
                                    handleChangeObsSourceCol(
                                      e.target.value === '__avg__' ? null : e.target.value
                                    )
                                  }
                                  className="w-full min-h-[34px] px-2 py-1 text-[11px] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                                >
                                  <option value="__avg__">{t.obsGlobalAvgOption}</option>
                                  {gradeData.columns.map((col) => (
                                    <option key={col.id} value={col.id}>
                                      {col.label} (/{col.maxScore})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <div className="space-y-1.5">
                                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                  {t.obsBasisLabel}
                                </p>
                                {targetedSheetNames.map((srcSheetName) => {
                                  const obsCfg = resolvedObsMap[srcSheetName];
                                  if (!obsCfg?.colTarget) return null;

                                  const sheetMappedCols = gradeData.columns.filter(
                                    (c) =>
                                      resolveGradeTarget(mapping, c.id)?.sheetName ===
                                      srcSheetName
                                  );
                                  const otherCols = gradeData.columns.filter(
                                    (c) =>
                                      resolveGradeTarget(mapping, c.id)?.sheetName !==
                                      srcSheetName
                                  );

                                  const autoSheetSource =
                                    sheetMappedCols.length === 1
                                      ? sheetMappedCols[0].id
                                      : sheetMappedCols.length > 1
                                      ? detectDefaultObservationSourceColId(sheetMappedCols) ??
                                        '__sheet_avg__'
                                      : '__avg__';

                                  const selectedBasisVal =
                                    obsCfg.sourceColId !== undefined
                                      ? obsCfg.sourceColId === null
                                        ? sheetMappedCols.length > 1
                                          ? '__sheet_avg__'
                                          : '__avg__'
                                        : obsCfg.sourceColId
                                      : autoSheetSource;

                                  return (
                                    <div
                                      key={`obs_basis_${srcSheetName}`}
                                      className="grid grid-cols-12 items-center gap-1.5"
                                    >
                                      <span
                                        className="col-span-5 text-[11px] text-slate-700 dark:text-slate-300 truncate"
                                        title={srcSheetName}
                                      >
                                        {srcSheetName}
                                      </span>
                                      <select
                                        value={selectedBasisVal}
                                        onChange={(e) =>
                                          handleChangeSheetObsSourceCol(
                                            srcSheetName,
                                            e.target.value
                                          )
                                        }
                                        className="col-span-7 min-h-[30px] px-2 py-0.5 text-[11px] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                                      >
                                        {sheetMappedCols.length > 1 && (
                                          <option value="__sheet_avg__">
                                            {t.obsSheetAvgOption(srcSheetName)}
                                          </option>
                                        )}
                                        {sheetMappedCols.map((col) => (
                                          <option key={col.id} value={col.id}>
                                            {col.label} (/{col.maxScore})
                                          </option>
                                        ))}
                                        {otherCols.length > 0 && (
                                          <optgroup label={t.otherScannedColsGroup}>
                                            {sheetMappedCols.length <= 1 && (
                                              <option value="__avg__">
                                                {t.obsGlobalAvgOption}
                                              </option>
                                            )}
                                            {otherCols.map((col) => (
                                              <option key={col.id} value={col.id}>
                                                {col.label} (/{col.maxScore})
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                      </select>
                                    </div>
                                  );
                                })}
                              </div>
                            ))}

                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={autoFillObs}
                              onChange={(e) => handleToggleAutoFillObs(e.target.checked)}
                              className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-700"
                            />
                            <span className="text-[11px] text-slate-700 dark:text-slate-300">
                              {t.obsAutoCalcLabel}
                            </span>
                          </label>
                        </div>
                      )}
                    </div>
                  </div>

                  <details className="border-t border-slate-100 dark:border-slate-800 pt-3" open={!mapping.pasteOnlyGrades}>
                    <summary className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer select-none">
                      {t.idColumnsSummary}
                    </summary>
                    <div className="space-y-2.5 pt-2.5">
                      {[
                        { label: t.fieldFullName, key: 'fullNameCol' as const },
                        { label: t.fieldLastName, key: 'nomCol' as const },
                        { label: t.fieldFirstName, key: 'prenomCol' as const },
                        { label: t.fieldMatricule, key: 'matriculeCol' as const },
                        { label: t.fieldNumero, key: 'numeroCol' as const },
                      ].map((field) => (
                        <div key={field.key} className="grid grid-cols-12 items-center gap-2">
                          <div className="col-span-5 text-xs text-slate-600 dark:text-slate-400 truncate">
                            {field.label}
                          </div>
                          <div className="col-span-7">
                            <select
                              value={mapping[field.key] ?? ''}
                              onChange={(e) =>
                                onUpdateMapping({
                                  ...mapping,
                                  [field.key]: e.target.value ? Number(e.target.value) : null,
                                })
                              }
                              className="w-full min-h-[36px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-md focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                            >
                              <option value="">{t.ignoreOption}</option>
                              {activeSheet.columns.map((ec) => (
                                <option key={ec.colIndex} value={ec.colIndex}>
                                  {t.colLetterPrefix} {ec.colLetter} · {ec.headerLabel}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </details>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={isInjecting}
                    onClick={handleInjectAndDownload}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{isInjecting ? t.injecting : t.injectBtn}</span>
                  </button>

                  {template.sheets.length > 1 && (
                    <button
                      type="button"
                      onClick={handleSaveCurrentSheetForNext}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100/80 dark:hover:bg-teal-950/50 text-teal-900 dark:text-teal-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.saveSheetAndNext}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onCopyForExcel}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                  >
                    {copiedJustNow ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    ) : (
                      <ClipboardCopy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{copiedJustNow ? t.copiedClipboard : t.copyFallbackBtn}</span>
                  </button>
                </div>
              </div>

              {/* Step 3: Reference Excel Table View showing grades placed directly in their empty columns */}
              <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap bg-slate-50 dark:bg-slate-800/60">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.step3Title}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {mapping.writeMode === 'match_existing'
                        ? t.matchSummary(matchStats.matched, matchStats.total)
                        : t.seqSummary(mapping.startDataRowIndex)}
                    </p>
                  </div>

                  {mapping.writeMode === 'match_existing' && matchStats.unmatched > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-amber-800 dark:text-amber-300 font-medium">
                      <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      <span>{t.unmatchedCount(matchStats.unmatched)}</span>
                    </div>
                  )}
                </div>

                {mapping.writeMode === 'match_existing' && activeSheet.existingRows.length > 0 ? (
                  <>
                    {/* Mobile Reference Cards (< 768px) */}
                    <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
                      {activeSheet.existingRows.map((exRow) => {
                        const matchedStudent = excelRowToStudent[exRow.rowIndex];
                        return (
                          <div key={exRow.rowIndex} className="p-4 space-y-2.5 bg-white dark:bg-slate-900">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {getExcelRowDisplayName(exRow, mapping)}
                              </span>
                              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                {t.rowPrefix(exRow.rowIndex)}
                              </span>
                            </div>

                            <select
                              value={matchedStudent?.id ?? ''}
                              onChange={(e) =>
                                handleAssignStudentToExcelRow(exRow.rowIndex, e.target.value)
                              }
                              className="w-full min-h-[42px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                            >
                              <option value="">{t.noScanMatch}</option>
                              {gradeData.students.map((st) => (
                                <option key={st.id} value={st.id}>
                                  {st.nom.toUpperCase()} {st.prenom}
                                </option>
                              ))}
                            </select>

                            {matchedStudent && (
                              <div className="grid grid-cols-2 gap-2">
                                {gradeData.columns.map((gCol) => {
                                  const target = resolveGradeTarget(mapping, gCol.id);
                                  if (!target) return null;
                                  const isSameSheet = target.sheetName === activeSheet.name;
                                  const targetSheet = template.sheets.find(
                                    (s) => s.name === target.sheetName
                                  );
                                  const targetCol = targetSheet?.columns.find(
                                    (c) => c.colIndex === target.colIndex
                                  );
                                  const existingVal = isSameSheet
                                    ? exRow.cells[target.colIndex] || ''
                                    : '';
                                  const isLocked =
                                    isSameSheet &&
                                    mapping.onlyFillEmptyCells &&
                                    existingVal !== '';
                                  const entry = matchedStudent.scores[gCol.id];
                                  const valStr =
                                    entry?.rawText !== ''
                                      ? entry?.rawText ?? ''
                                      : entry?.value !== null && entry?.value !== undefined
                                      ? String(entry.value)
                                      : '';

                                  return (
                                    <div key={gCol.id} className="space-y-1">
                                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                                        {!isSameSheet ? `${target.sheetName} · ` : ''}
                                        {t.colLetterPrefix} {targetCol?.colLetter} · {targetCol?.headerLabel}
                                      </label>
                                      {isLocked ? (
                                        <div className="min-h-[42px] px-3 flex items-center justify-between rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-600 dark:text-slate-300">
                                          <span>{existingVal}</span>
                                          <span>{t.existingKept}</span>
                                        </div>
                                      ) : (
                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          dir="ltr"
                                          value={valStr}
                                          placeholder="—"
                                          onChange={(e) =>
                                            handleEditPlacedGrade(
                                              matchedStudent.id,
                                              gCol.id,
                                              e.target.value
                                            )
                                          }
                                          className="w-full min-h-[42px] px-3 text-right font-mono tabular-nums text-sm rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50/40 dark:bg-sky-950/30 text-slate-900 dark:text-sky-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-sky-700 dark:focus:border-sky-500"
                                        />
                                      )}
                                    </div>
                                  );
                                })}

                                {obsTargetCol && (() => {
                                  const existingObs = exRow.cells[obsTargetCol.colIndex] || '';
                                  const isObsLocked = mapping.onlyFillEmptyCells && existingObs !== '';
                                  const obsDisplay = computePreviewObsForActiveSheet(matchedStudent);

                                  return (
                                    <div className="col-span-2 space-y-1">
                                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 truncate">
                                        {t.colLetterPrefix} {obsTargetCol.colLetter} · {obsTargetCol.headerLabel}
                                      </label>
                                      {isObsLocked ? (
                                        <div className="min-h-[40px] px-3 flex items-center justify-between rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                                          <span>{existingObs}</span>
                                          <span>{t.existingKept}</span>
                                        </div>
                                      ) : (
                                        <input
                                          type="text"
                                          list="injector-obs-tiers"
                                          value={obsDisplay}
                                          placeholder="—"
                                          onChange={(e) =>
                                            handleEditPlacedObservation(
                                              matchedStudent.id,
                                              e.target.value
                                            )
                                          }
                                          className="w-full min-h-[40px] px-3 text-sm rounded-lg border border-sky-300 dark:border-sky-700 bg-sky-50/40 dark:bg-sky-950/30 text-slate-900 dark:text-sky-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-sky-700 dark:focus:border-sky-500"
                                        />
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop Reference Excel Table (>= 768px) */}
                    <div className="hidden md:block overflow-x-auto max-h-[580px]">
                      <table className="w-full text-xs border-collapse text-start">
                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold">
                          <tr>
                            <th className="px-3 py-2.5 w-16 text-center border-e border-slate-200 dark:border-slate-700">
                              #
                            </th>
                            <th className="px-3 py-2.5 min-w-[180px] border-e border-slate-200 dark:border-slate-700">
                              {t.thReferenceStudent}
                            </th>
                            <th className="px-3 py-2.5 min-w-[170px] border-e border-slate-200 dark:border-slate-700">
                              {t.thScannedSource}
                            </th>
                            {gradeData.columns.map((gCol) => {
                              const target = resolveGradeTarget(mapping, gCol.id);
                              const isSameSheet = target?.sheetName === activeSheet.name;
                              const targetSheet = target
                                ? template.sheets.find((s) => s.name === target.sheetName)
                                : undefined;
                              const targetCol =
                                target && targetSheet
                                  ? targetSheet.columns.find((c) => c.colIndex === target.colIndex)
                                  : undefined;
                              return (
                                <th
                                  key={gCol.id}
                                  className="px-3 py-2.5 min-w-[110px] text-center border-e border-slate-200 dark:border-slate-700 bg-sky-50/60 dark:bg-sky-950/40 text-sky-950 dark:text-sky-200"
                                >
                                  {targetCol && target ? (
                                    <>
                                      {!isSameSheet && (
                                        <span className="block text-[10px] font-semibold text-teal-800 dark:text-teal-300 truncate max-w-[160px] mx-auto">
                                          {target.sheetName}
                                        </span>
                                      )}
                                      <span className="block">
                                        {t.colLetterPrefix} {targetCol.colLetter} · {targetCol.headerLabel}
                                      </span>
                                      {targetCol.isEmpty && (
                                        <span className="block text-[10px] font-normal text-sky-700 dark:text-sky-400">
                                          {t.emptyColTag}
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    t.thIgnored
                                  )}
                                </th>
                              );
                            })}
                            {obsTargetCol && (
                              <th className="px-3 py-2.5 min-w-[140px] text-center border-e border-slate-200 dark:border-slate-700 bg-sky-50/60 dark:bg-sky-950/40 text-sky-950 dark:text-sky-200">
                                <span className="block">
                                  {t.colLetterPrefix} {obsTargetCol.colLetter} · {obsTargetCol.headerLabel}
                                </span>
                                {obsTargetCol.isEmpty && (
                                  <span className="block text-[10px] font-normal text-sky-700 dark:text-sky-400">
                                    {t.emptyColTag}
                                  </span>
                                )}
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {activeSheet.existingRows.map((exRow) => {
                            const matchedStudent = excelRowToStudent[exRow.rowIndex];

                            return (
                              <tr key={exRow.rowIndex} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                                <td className="px-2 py-2 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 border-e border-slate-100 dark:border-slate-800">
                                  {exRow.rowIndex}
                                </td>

                                <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 border-e border-slate-100 dark:border-slate-800">
                                  {getExcelRowDisplayName(exRow, mapping)}
                                </td>

                                <td className="px-2.5 py-1.5 border-e border-slate-100 dark:border-slate-800">
                                  <select
                                    aria-label={getExcelRowDisplayName(exRow, mapping)}
                                    value={matchedStudent?.id ?? ''}
                                    onChange={(e) =>
                                      handleAssignStudentToExcelRow(exRow.rowIndex, e.target.value)
                                    }
                                    className={`w-full px-2 py-1.5 rounded border text-xs ${
                                      matchedStudent
                                        ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-400 dark:text-slate-500'
                                    }`}
                                  >
                                    <option value="">{t.noScanMatch}</option>
                                    {gradeData.students.map((st) => (
                                      <option key={st.id} value={st.id}>
                                        {st.nom.toUpperCase()} {st.prenom}
                                      </option>
                                    ))}
                                  </select>
                                </td>

                                {gradeData.columns.map((gCol) => {
                                  const target = resolveGradeTarget(mapping, gCol.id);
                                  if (!target) {
                                    return (
                                      <td
                                        key={gCol.id}
                                        className="px-3 py-2 text-center text-slate-400 dark:text-slate-500 border-e border-slate-100 dark:border-slate-800"
                                      >
                                        —
                                      </td>
                                    );
                                  }

                                  const isSameSheet = target.sheetName === activeSheet.name;
                                  const existingVal = isSameSheet
                                    ? exRow.cells[target.colIndex] || ''
                                    : '';
                                  const isLocked =
                                    isSameSheet &&
                                    mapping.onlyFillEmptyCells &&
                                    existingVal !== '';

                                  if (isLocked) {
                                    return (
                                      <td
                                        key={gCol.id}
                                        className="px-3 py-2 text-center font-mono tabular-nums text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border-e border-slate-100 dark:border-slate-800"
                                        title={t.existingKept}
                                      >
                                        {existingVal}
                                      </td>
                                    );
                                  }

                                  if (!matchedStudent) {
                                    return (
                                      <td
                                        key={gCol.id}
                                        className="px-3 py-2 text-center text-slate-300 dark:text-slate-600 border-e border-slate-100 dark:border-slate-800"
                                      >
                                        —
                                      </td>
                                    );
                                  }

                                  const entry = matchedStudent.scores[gCol.id];
                                  const valStr =
                                    entry?.rawText !== ''
                                      ? entry?.rawText ?? ''
                                      : entry?.value !== null && entry?.value !== undefined
                                      ? String(entry.value)
                                      : '';

                                  return (
                                    <td
                                      key={gCol.id}
                                      className="p-0 border-e border-slate-100 dark:border-slate-800 bg-sky-50/35 dark:bg-sky-950/25"
                                    >
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        dir="ltr"
                                        value={valStr}
                                        placeholder="—"
                                        onChange={(e) =>
                                          handleEditPlacedGrade(
                                            matchedStudent.id,
                                            gCol.id,
                                            e.target.value
                                          )
                                        }
                                        className="w-full h-9 px-2.5 text-right font-mono tabular-nums font-semibold text-xs text-sky-950 dark:text-sky-200 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-sky-700 dark:focus:ring-sky-500"
                                      />
                                    </td>
                                  );
                                })}

                                {obsTargetCol && (() => {
                                  const existingObs = exRow.cells[obsTargetCol.colIndex] || '';
                                  const isObsLocked = mapping.onlyFillEmptyCells && existingObs !== '';

                                  if (isObsLocked) {
                                    return (
                                      <td
                                        className="px-3 py-2 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 border-e border-slate-100 dark:border-slate-800"
                                        title={t.existingKept}
                                      >
                                        {existingObs}
                                      </td>
                                    );
                                  }

                                  if (!matchedStudent) {
                                    return (
                                      <td className="px-3 py-2 text-center text-slate-300 dark:text-slate-600 border-e border-slate-100 dark:border-slate-800">
                                        —
                                      </td>
                                    );
                                  }

                                  const obsDisplay = computePreviewObsForActiveSheet(matchedStudent);

                                  return (
                                    <td className="p-0 border-e border-slate-100 dark:border-slate-800 bg-sky-50/35 dark:bg-sky-950/25">
                                      <input
                                        type="text"
                                        list="injector-obs-tiers"
                                        value={obsDisplay}
                                        placeholder="—"
                                        onChange={(e) =>
                                          handleEditPlacedObservation(
                                            matchedStudent.id,
                                            e.target.value
                                          )
                                        }
                                        className="w-full h-9 px-2.5 text-xs font-medium text-sky-950 dark:text-sky-200 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-sky-700 dark:focus:ring-sky-500"
                                      />
                                    </td>
                                  );
                                })()}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  /* Sequential mode preview for empty template */
                  <div className="overflow-x-auto max-h-[560px]">
                    <table className="w-full text-xs border-collapse text-start">
                      <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold">
                        <tr>
                          <th className="px-3 py-2.5 border-e border-slate-200 dark:border-slate-700">{t.thTargetRow}</th>
                          <th className="px-3 py-2.5 border-e border-slate-200 dark:border-slate-700">{t.thStudentPhoto}</th>
                          {gradeData.columns.map((gCol) => {
                            const target = resolveGradeTarget(mapping, gCol.id);
                            const isSameSheet = target?.sheetName === activeSheet.name;
                            const targetSheet = target
                              ? template.sheets.find((s) => s.name === target.sheetName)
                              : undefined;
                            const targetCol =
                              target && targetSheet
                                ? targetSheet.columns.find((c) => c.colIndex === target.colIndex)
                                : undefined;
                            return (
                              <th
                                key={gCol.id}
                                className="px-3 py-2.5 text-end border-e border-slate-200 dark:border-slate-700 bg-sky-50/60 dark:bg-sky-950/40 text-sky-950 dark:text-sky-200"
                              >
                                {targetCol && target
                                  ? `${!isSameSheet ? `[${target.sheetName}] ` : ''}${t.colLetterPrefix} ${targetCol.colLetter} · ${targetCol.headerLabel}`
                                  : t.thIgnored}
                              </th>
                            );
                          })}
                          {obsTargetCol && (
                            <th className="px-3 py-2.5 min-w-[140px] text-center border-e border-slate-200 dark:border-slate-700 bg-sky-50/60 dark:bg-sky-950/40 text-sky-950 dark:text-sky-200">
                              {`${t.colLetterPrefix} ${obsTargetCol.colLetter} · ${obsTargetCol.headerLabel}`}
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {gradeData.students.map((student, idx) => {
                          const obsDisplay = computePreviewObsForActiveSheet(student);

                          return (
                            <tr key={student.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                              <td className="px-3 py-2 font-mono tabular-nums text-slate-600 dark:text-slate-400 border-e border-slate-100 dark:border-slate-800">
                                {t.rowPrefix(mapping.startDataRowIndex + idx)}
                              </td>
                              <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100 border-e border-slate-100 dark:border-slate-800">
                                {student.nom.toUpperCase()} {student.prenom}
                              </td>
                              {gradeData.columns.map((gCol) => {
                                const target = resolveGradeTarget(mapping, gCol.id);
                                const entry = student.scores[gCol.id];
                                const valStr =
                                  entry?.value !== null && entry?.value !== undefined
                                    ? entry.value.toFixed(2)
                                    : entry?.rawText || '—';
                                return (
                                  <td
                                    key={gCol.id}
                                    dir="ltr"
                                    className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-sky-950 dark:text-sky-200 bg-sky-50/30 dark:bg-sky-950/25 border-e border-slate-100 dark:border-slate-800"
                                  >
                                    {target ? valStr : '—'}
                                  </td>
                                );
                              })}
                              {obsTargetCol && (
                                <td className="p-0 border-e border-slate-100 dark:border-slate-800 bg-sky-50/30 dark:bg-sky-950/25">
                                  <input
                                    type="text"
                                    list="injector-obs-tiers"
                                    value={obsDisplay}
                                    placeholder="—"
                                    onChange={(e) =>
                                      handleEditPlacedObservation(student.id, e.target.value)
                                    }
                                    className="w-full h-9 px-2.5 text-xs font-medium text-sky-950 dark:text-sky-200 bg-transparent focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-sky-700 dark:focus:ring-sky-500"
                                  />
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
      <datalist id="injector-obs-tiers">
        {OBSERVATION_TIERS.map((tier) => (
          <option key={`ar_${tier.id}`} value={tier.labelAr} />
        ))}
        {OBSERVATION_TIERS.map((tier) => (
          <option key={`fr_${tier.id}`} value={tier.labelFr} />
        ))}
      </datalist>
    </div>
  );
};
