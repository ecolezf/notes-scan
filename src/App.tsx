import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, FileSpreadsheet, History, Megaphone, Plus } from 'lucide-react';
import { TopBar, type ActiveTab } from './components/TopBar.tsx';
import { CapturePanel } from './components/CapturePanel.tsx';
import { ImageInspector } from './components/ImageInspector.tsx';
import { GradeSpreadsheet } from './components/GradeSpreadsheet.tsx';
import { GradeStatsDashboard } from './components/GradeStatsDashboard.tsx';
import { ExcelTemplateInjector } from './components/ExcelTemplateInjector.tsx';
import { GuideSection } from './components/GuideSection.tsx';
import { HistoryPanel } from './components/HistoryPanel.tsx';
import { PromoPreviewModal } from './components/PromoPreviewModal.tsx';
import { LicenseGate } from './components/LicenseGate.tsx';
import { VendorLicenseModal } from './components/VendorLicenseModal.tsx';
import { TRANSLATIONS, type Lang } from './i18n/translations.ts';
import {
  autoSuggestCrossSheetMappings,
  autoSuggestMapping,
  buildTsvColumnsForPaste,
  computeStudentMatches,
  findBestMatchingSheet,
  getExcelRowDisplayName,
  inspectExcelTemplate,
} from './utils/excelTemplate.ts';
import {
  clearAllHistoryRecords,
  createThumbnailDataUrl,
  deleteHistoryRecord,
  fetchHistoryRecords,
  saveHistoryRecord,
} from './utils/historyClient.ts';
import { getApiUrl } from './utils/apiConfig.ts';
import {
  checkLicenseStatus,
  clearMemoryLicenseToken,
  deactivateLocalSession,
  getDeviceAuthHeaders,
  notifyIfLicenseRejected,
  setOnLicenseInvalidated,
} from './utils/licenseClient.ts';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import type { DeviceLicenseSession } from './types/license.ts';
import {
  extractReferenceStudents,
  verifyStudentNamesAgainstReference,
} from './utils/nameSpellChecker.ts';
import {
  detectPreferredObservationLang,
  populateAutoObservations,
  type ExcelTemplateMapping,
  type ExcelWorksheetSummary,
  GradeSheetData,
  LoadedExcelTemplate,
  MultiSheetInjectionJob,
  PageImage,
  ScanHistoryRecord,
} from './types/gradeSheet.ts';

export type Theme = 'light' | 'dark';

const EMPTY_DASHBOARD_DATA: GradeSheetData = {
  metadata: {
    titre: '',
    etablissement: '',
    classe: '',
    matiere: '',
    periode: '',
    date: '',
    professeur: '',
    baremeParDefaut: 10,
  },
  columns: [{ id: 'col_1', label: 'Note', maxScore: 10, coefficient: 1 }],
  students: [],
};

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('relevescan_lang');
    if (saved === 'ar' || saved === 'fr' || saved === 'en') return saved;
  } catch {
    // ignore storage errors
  }
  return 'fr';
}

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem('relevescan_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export default function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [activeTab, setActiveTab] = useState<ActiveTab>('capture');
  const [sheetData, setSheetData] = useState<GradeSheetData | null>(null);
  const [pages, setPages] = useState<PageImage[]>([]);
  const [loadedTemplate, setLoadedTemplate] = useState<LoadedExcelTemplate | null>(null);
  const [templateMapping, setTemplateMapping] = useState<ExcelTemplateMapping | null>(null);
  const [savedSheetJobs, setSavedSheetJobs] = useState<Record<string, MultiSheetInjectionJob>>({});
  const [manualSheetLocked, setManualSheetLocked] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedJustNow, setCopiedJustNow] = useState(false);

  const [historyRecords, setHistoryRecords] = useState<ScanHistoryRecord[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(null);
  const [isSavingHistory, setIsSavingHistory] = useState(false);
  const [isHistorySynced, setIsHistorySynced] = useState(false);
  const autoSaveTimerRef = useRef<number | null>(null);

  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);

  const [isLicenseChecking, setIsLicenseChecking] = useState(true);
  const [licenseSession, setLicenseSession] = useState<DeviceLicenseSession>({
    activated: false,
  });
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [prefilledLicenseKey, setPrefilledLicenseKey] = useState('');

  const t = TRANSLATIONS[lang];

  const loadHistory = useCallback(async () => {
    setIsHistoryLoading(true);
    setHistoryError(null);
    try {
      const records = await fetchHistoryRecords();
      setHistoryRecords(records);
    } catch (err: unknown) {
      setHistoryError(err instanceof Error ? err.message : t.history.loadErr);
    } finally {
      setIsHistoryLoading(false);
    }
  }, [t.history.loadErr]);

  const refreshLicenseSession = useCallback(async () => {
    try {
      const session = await checkLicenseStatus();
      setLicenseSession(session);
      if (session.activated) {
        loadHistory();
      }
    } catch {
      setLicenseSession({ activated: false });
    } finally {
      setIsLicenseChecking(false);
    }
  }, [loadHistory]);

  const clearWorkspaceState = useCallback(() => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setHistoryRecords([]);
    setHistoryError(null);
    setCurrentHistoryId(null);
    setIsHistorySynced(false);
    setSheetData(null);
    setPages([]);
    setLoadedTemplate(null);
    setTemplateMapping(null);
    setSavedSheetJobs({});
    setManualSheetLocked(false);
    setErrorMessage(null);
    setActiveTab('capture');
  }, []);

  const handleDisconnectLicense = useCallback(async () => {
    await deactivateLocalSession();
    setLicenseSession({ activated: false });
    clearWorkspaceState();
  }, [clearWorkspaceState]);

  useEffect(() => {
    void refreshLicenseSession();
  }, [refreshLicenseSession]);

  useEffect(() => {
    setOnLicenseInvalidated(() => {
      setLicenseSession({ activated: false });
      clearWorkspaceState();
    });

    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('vendor') === '1' || window.location.hash === '#vendor') {
        setIsVendorModalOpen(true);
        params.delete('vendor');
        const nextSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
        window.history.replaceState({}, '', cleanUrl);
      }
    } catch {
      // ignore URL parsing errors
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        setIsVendorModalOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      setOnLicenseInvalidated(null);
      clearMemoryLicenseToken();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t.pageTitle;
    try {
      localStorage.setItem('relevescan_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [lang, t.pageTitle]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0F172A' : '#047857');
    }
    try {
      localStorage.setItem('relevescan_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const applyNameSpellCheck = useCallback(
    (
      targetSheetData: GradeSheetData,
      template: LoadedExcelTemplate,
      mapping: ExcelTemplateMapping
    ): GradeSheetData => {
      const targetSheet =
        template.sheets.find((s) => s.name === mapping.sheetName) ?? template.sheets[0];
      if (!targetSheet) return targetSheetData;
      const refStudents = extractReferenceStudents(targetSheet, mapping);
      if (refStudents.length === 0) return targetSheetData;
      const summary = verifyStudentNamesAgainstReference(
        targetSheetData.students,
        refStudents
      );
      return {
        ...targetSheetData,
        students: summary.students,
      };
    },
    []
  );

  const handleUploadTemplateFile = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const inspected = await inspectExcelTemplate(buffer, file.name);
    setLoadedTemplate(inspected);
    setSavedSheetJobs({});
    setManualSheetLocked(false);

    let nextMapping: ExcelTemplateMapping | null = null;
    if (sheetData && inspected.sheets.length > 1) {
      const best = findBestMatchingSheet(inspected.sheets, sheetData);
      nextMapping = best.mapping;
    } else {
      const firstSheet = inspected.sheets[0];
      if (firstSheet) {
        const placeholderGrades: GradeSheetData = sheetData ?? {
          metadata: {
            titre: '',
            etablissement: '',
            classe: '',
            matiere: '',
            periode: '',
            date: '',
            professeur: '',
            baremeParDefaut: 10,
          },
          columns: [{ id: 'col_1', label: 'Note', maxScore: 10, coefficient: 1 }],
          students: [],
        };
        nextMapping = autoSuggestMapping(firstSheet, placeholderGrades);
      }
    }

    if (nextMapping) {
      setTemplateMapping(nextMapping);
      if (sheetData) {
        let updated = applyNameSpellCheck(sheetData, inspected, nextMapping);
        const obsLang =
          nextMapping.observationLang ?? detectPreferredObservationLang(updated, lang);
        const shouldRefreshFromExamCol =
          updated.metadata.observationSourceColId == null &&
          Boolean(nextMapping.observationSourceColId);
        updated = populateAutoObservations(
          updated,
          obsLang,
          shouldRefreshFromExamCol,
          nextMapping.observationSourceColId
        );
        setSheetData(updated);
      }
    }
  };

  const handleSelectCaptureSheetName = (sheetName: string) => {
    if (!loadedTemplate) return;
    const target = loadedTemplate.sheets.find((s) => s.name === sheetName);
    if (!target) return;
    setManualSheetLocked(true);
    const baseGrades: GradeSheetData = sheetData ?? {
      metadata: {
        titre: '',
        etablissement: '',
        classe: '',
        matiere: '',
        periode: '',
        date: '',
        professeur: '',
        baremeParDefaut: 10,
      },
      columns: [{ id: 'col_1', label: 'Note', maxScore: 10, coefficient: 1 }],
      students: [],
    };
    const baseMapping = autoSuggestMapping(target, baseGrades);
    const nextMapping = sheetData
      ? autoSuggestCrossSheetMappings(loadedTemplate.sheets, baseMapping, sheetData)
      : baseMapping;
    setTemplateMapping(nextMapping);
    if (sheetData) {
      let updated = applyNameSpellCheck(sheetData, loadedTemplate, nextMapping);
      const obsLang =
        nextMapping.observationLang ?? detectPreferredObservationLang(updated, lang);
      updated = populateAutoObservations(
        updated,
        obsLang,
        false,
        nextMapping.observationSourceColId
      );
      setSheetData(updated);
    }
  };

  const handleUpdateTemplateSheet = (
    sheetName: string,
    updatedSummary: ExcelWorksheetSummary
  ) => {
    if (!loadedTemplate) return;
    setManualSheetLocked(true);
    const nextSheets = loadedTemplate.sheets.map((s) =>
      s.name === sheetName ? updatedSummary : s
    );
    const nextTemplate = { ...loadedTemplate, sheets: nextSheets };
    setLoadedTemplate(nextTemplate);
    if (sheetData) {
      const nextMapping = autoSuggestCrossSheetMappings(
        nextSheets,
        autoSuggestMapping(updatedSummary, sheetData),
        sheetData
      );
      setTemplateMapping(nextMapping);
      let updated = applyNameSpellCheck(sheetData, nextTemplate, nextMapping);
      const obsLang =
        nextMapping.observationLang ?? detectPreferredObservationLang(updated, lang);
      updated = populateAutoObservations(
        updated,
        obsLang,
        false,
        nextMapping.observationSourceColId
      );
      setSheetData(updated);
    } else {
      const placeholderGrades: GradeSheetData = {
        metadata: {
          titre: '',
          etablissement: '',
          classe: '',
          matiere: '',
          periode: '',
          date: '',
          professeur: '',
          baremeParDefaut: 10,
        },
        columns: [{ id: 'col_1', label: 'Note', maxScore: 10, coefficient: 1 }],
        students: [],
      };
      setTemplateMapping(autoSuggestMapping(updatedSummary, placeholderGrades));
    }
  };

  const handleAnalyzeImage = async ({
    dataUrl,
    mimeType,
    defaultScale,
    appendToExisting,
  }: {
    dataUrl: string;
    mimeType: string;
    defaultScale: number;
    appendToExisting: boolean;
  }) => {
    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const activeRefSheet =
        loadedTemplate && templateMapping
          ? loadedTemplate.sheets.find((s) => s.name === templateMapping.sheetName) ??
            loadedTemplate.sheets[0]
          : loadedTemplate?.sheets[0];

      const referenceStudents =
        activeRefSheet && templateMapping
          ? activeRefSheet.existingRows
              .map((r) => getExcelRowDisplayName(r, templateMapping))
              .filter(Boolean)
          : undefined;

      const targetColumns = activeRefSheet
        ? activeRefSheet.columns.filter((c) => c.isEmpty).map((c) => c.headerLabel)
        : undefined;

      const response = await fetch(getApiUrl('/api/extract-grades'), {
        method: 'POST',
        headers: await getDeviceAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          imageBase64: dataUrl,
          mimeType,
          defaultScale,
          uiLang: lang,
          referenceStudents,
          targetColumns,
          existingColumns:
            appendToExisting && sheetData ? sheetData.columns : undefined,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as GradeSheetData & {
        error?: string;
        code?: string;
      };
      if (!response.ok) {
        notifyIfLicenseRejected(response.status, payload.code);
        throw new Error(payload.error || t.errors.extractFailed);
      }

      const pagePrefix = lang === 'ar' ? 'صفحة' : 'Page';
      let nextSheetData: GradeSheetData;
      let nextPages: PageImage[];
      if (appendToExisting && sheetData) {
        const startNum = sheetData.students.length;
        const appendedStudents = payload.students.map((st, idx) => ({
          ...st,
          numero: startNum + idx + 1,
        }));

        nextSheetData = {
          ...sheetData,
          students: [...sheetData.students, ...appendedStudents],
          notesExtraction:
            [sheetData.notesExtraction, payload.notesExtraction]
              .filter(Boolean)
              .join(' · ') || undefined,
        };
        nextPages = [
          ...pages,
          {
            id: `page_${Date.now()}`,
            dataUrl,
            label: `${pagePrefix} ${pages.length + 1}`,
          },
        ];
      } else {
        nextSheetData = payload;
        nextPages = [
          {
            id: `page_${Date.now()}`,
            dataUrl,
            label: `${pagePrefix} 1`,
          },
        ];
      }

      if (loadedTemplate && activeRefSheet) {
        let resolvedMapping: ExcelTemplateMapping;
        if (loadedTemplate.sheets.length > 1) {
          const currentMapping = autoSuggestMapping(activeRefSheet, nextSheetData);
          const currentMatches = computeStudentMatches(
            activeRefSheet,
            currentMapping,
            nextSheetData.students
          );
          const currentMatchedCount = Object.values(currentMatches).filter(
            (m) => m.matchedExcelRowIndex !== null
          ).length;

          if (!manualSheetLocked || currentMatchedCount === 0) {
            const best = findBestMatchingSheet(loadedTemplate.sheets, nextSheetData);
            if (best.matchedCount > currentMatchedCount || !manualSheetLocked) {
              resolvedMapping = best.mapping;
            } else {
              resolvedMapping = autoSuggestCrossSheetMappings(
                loadedTemplate.sheets,
                currentMapping,
                nextSheetData
              );
            }
          } else {
            resolvedMapping = autoSuggestCrossSheetMappings(
              loadedTemplate.sheets,
              currentMapping,
              nextSheetData
            );
          }
        } else {
          resolvedMapping = autoSuggestCrossSheetMappings(
            loadedTemplate.sheets,
            autoSuggestMapping(activeRefSheet, nextSheetData),
            nextSheetData
          );
        }
        setTemplateMapping(resolvedMapping);
        nextSheetData = applyNameSpellCheck(nextSheetData, loadedTemplate, resolvedMapping);
        nextSheetData = populateAutoObservations(
          nextSheetData,
          resolvedMapping.observationLang ?? detectPreferredObservationLang(nextSheetData, lang),
          false,
          resolvedMapping.observationSourceColId
        );
      } else {
        nextSheetData = populateAutoObservations(
          nextSheetData,
          detectPreferredObservationLang(nextSheetData, lang)
        );
      }

      setPages(nextPages);
      setSheetData(nextSheetData);

      // Persist scanned sheet automatically to local history file
      try {
        const firstPageUrl = nextPages[0]?.dataUrl || dataUrl;
        const thumbnailDataUrl = await createThumbnailDataUrl(firstPageUrl);
        const saved = await saveHistoryRecord({
          id: appendToExisting ? currentHistoryId : null,
          sheetData: nextSheetData,
          thumbnailDataUrl,
          pageCount: nextPages.length,
          templateFileName: loadedTemplate?.fileName,
        });
        setCurrentHistoryId(saved.id);
        setIsHistorySynced(true);
        setHistoryRecords((prev) => {
          const without = prev.filter((r) => r.id !== saved.id);
          return [saved, ...without];
        });
      } catch (saveErr) {
        console.warn('Auto-save to local history file skipped:', saveErr);
        setIsHistorySynced(false);
      }

      if (loadedTemplate && activeRefSheet) {
        // Since the user's Excel file IS the reference file, go directly to the Reference Excel injection view!
        setActiveTab('injection');
      } else {
        setActiveTab('tableau');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : t.errors.genericAnalyze);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const persistSheetToHistory = useCallback(
    async (targetSheet: GradeSheetData, targetHistoryId: string | null) => {
      setIsSavingHistory(true);
      try {
        const thumbnailDataUrl = pages[0]?.dataUrl
          ? await createThumbnailDataUrl(pages[0].dataUrl)
          : undefined;
        const saved = await saveHistoryRecord({
          id: targetHistoryId,
          sheetData: targetSheet,
          thumbnailDataUrl,
          pageCount: Math.max(1, pages.length),
          templateFileName: loadedTemplate?.fileName,
        });
        setCurrentHistoryId(saved.id);
        setIsHistorySynced(true);
        setHistoryRecords((prev) => {
          const without = prev.filter((r) => r.id !== saved.id);
          return [saved, ...without];
        });
      } catch (err) {
        console.warn('Failed to update history file:', err);
      } finally {
        setIsSavingHistory(false);
      }
    },
    [loadedTemplate?.fileName, pages]
  );

  const handleSheetDataEdited = useCallback(
    (updated: GradeSheetData) => {
      setSheetData(updated);
      setIsHistorySynced(false);
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      if (currentHistoryId) {
        autoSaveTimerRef.current = window.setTimeout(() => {
          persistSheetToHistory(updated, currentHistoryId);
        }, 1200);
      }
    },
    [currentHistoryId, persistSheetToHistory]
  );

  const handleManualSaveHistory = useCallback(() => {
    if (!sheetData) return;
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    persistSheetToHistory(sheetData, currentHistoryId);
  }, [currentHistoryId, persistSheetToHistory, sheetData]);

  const handleVerifyStudentNames = useCallback(() => {
    if (!sheetData || !loadedTemplate) return;
    const activeSheet =
      (templateMapping &&
        loadedTemplate.sheets.find((s) => s.name === templateMapping.sheetName)) ??
      loadedTemplate.sheets[0];
    if (!activeSheet) return;
    const activeMapping =
      templateMapping && templateMapping.sheetName === activeSheet.name
        ? templateMapping
        : autoSuggestMapping(activeSheet, sheetData);
    const checked = applyNameSpellCheck(sheetData, loadedTemplate, activeMapping);
    handleSheetDataEdited(checked);
  }, [applyNameSpellCheck, handleSheetDataEdited, loadedTemplate, sheetData, templateMapping]);

  const handleOpenHistoryRecord = (
    record: ScanHistoryRecord,
    targetTab: 'tableau' | 'injection'
  ) => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    setSheetData(record.sheetData);
    setCurrentHistoryId(record.id);
    setIsHistorySynced(true);
    setErrorMessage(null);
    if (record.thumbnailDataUrl) {
      setPages([
        {
          id: `hist_preview_${record.id}`,
          dataUrl: record.thumbnailDataUrl,
          label: t.history.savedPreviewLabel,
        },
      ]);
    } else {
      setPages([]);
    }

    if (loadedTemplate) {
      if (loadedTemplate.sheets.length > 1) {
        const best = findBestMatchingSheet(loadedTemplate.sheets, record.sheetData);
        setTemplateMapping(best.mapping);
      } else {
        const activeSheet =
          (templateMapping &&
            loadedTemplate.sheets.find((s) => s.name === templateMapping.sheetName)) ??
          loadedTemplate.sheets[0];
        if (activeSheet) {
          setTemplateMapping(
            autoSuggestCrossSheetMappings(
              loadedTemplate.sheets,
              autoSuggestMapping(activeSheet, record.sheetData),
              record.sheetData
            )
          );
        }
      }
    }

    setActiveTab(targetTab);
  };

  const handleSaveSheetJob = useCallback((job: MultiSheetInjectionJob) => {
    setSavedSheetJobs((prev) => ({
      ...prev,
      [job.sheetName]: job,
    }));
  }, []);

  const handleSaveSheetAndScanNext = useCallback(
    (job: MultiSheetInjectionJob) => {
      const nextJobs = {
        ...savedSheetJobs,
        [job.sheetName]: job,
      };
      setSavedSheetJobs(nextJobs);

      // Prepare for next sheet scan cleanly
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      setSheetData(null);
      setPages([]);
      setCurrentHistoryId(null);
      setIsHistorySynced(false);
      setManualSheetLocked(false);

      if (loadedTemplate) {
        const nextUnfilled =
          loadedTemplate.sheets.find((s) => !nextJobs[s.name]) ?? loadedTemplate.sheets[0];
        if (nextUnfilled) {
          const placeholder: GradeSheetData = {
            metadata: {
              titre: '',
              etablissement: '',
              classe: '',
              matiere: '',
              periode: '',
              date: '',
              professeur: '',
              baremeParDefaut: 10,
            },
            columns: [{ id: 'col_1', label: 'Note', maxScore: 10, coefficient: 1 }],
            students: [],
          };
          setTemplateMapping(autoSuggestMapping(nextUnfilled, placeholder));
        }
      }

      setActiveTab('capture');
    },
    [loadedTemplate, savedSheetJobs]
  );

  const handleDeleteHistoryRecord = async (id: string) => {
    await deleteHistoryRecord(id);
    setHistoryRecords((prev) => prev.filter((r) => r.id !== id));
    if (currentHistoryId === id) {
      setCurrentHistoryId(null);
      setIsHistorySynced(false);
    }
  };

  const handleClearAllHistory = async () => {
    await clearAllHistoryRecords();
    setHistoryRecords([]);
    setCurrentHistoryId(null);
    setIsHistorySynced(false);
  };

  const handleCopyForExcel = async () => {
    if (!sheetData) return;
    try {
      const onlyGrades = Boolean(loadedTemplate && templateMapping?.pasteOnlyGrades);
      const tsv = buildTsvColumnsForPaste(sheetData, onlyGrades);
      await navigator.clipboard.writeText(tsv);
      setCopiedJustNow(true);
      setTimeout(() => setCopiedJustNow(false), 3000);
    } catch {
      setErrorMessage(t.errors.clipboardDenied);
    }
  };

  const handleCreateManualTable = useCallback(() => {
    const activeSheet =
      loadedTemplate &&
      ((templateMapping &&
        loadedTemplate.sheets.find((s) => s.name === templateMapping.sheetName)) ??
        loadedTemplate.sheets[0]);

    const colId = 'col_1';
    const baseCol = { id: colId, label: lang === 'ar' ? 'نقطة 1' : 'Note 1', maxScore: 10, coefficient: 1 };

    let initialStudents: GradeSheetData['students'] = [];
    if (activeSheet && loadedTemplate) {
      const mapping =
        templateMapping && templateMapping.sheetName === activeSheet.name
          ? templateMapping
          : autoSuggestMapping(activeSheet, EMPTY_DASHBOARD_DATA);
      const refs = extractReferenceStudents(activeSheet, mapping);
      initialStudents = refs.map((ref, idx) => ({
        id: `stu_${Date.now()}_${idx}`,
        numero: idx + 1,
        matricule: ref.matricule,
        nom: ref.nom,
        prenom: ref.prenom,
        scores: { [colId]: { value: null, rawText: '', uncertain: false } },
        observation: '',
        confidence: 'haute',
        nameCheck: {
          status: 'verified',
          originalNom: ref.nom,
          originalPrenom: ref.prenom,
          suggestedNom: ref.nom,
          suggestedPrenom: ref.prenom,
          similarity: 1,
        },
      }));
    }

    const fresh: GradeSheetData = {
      metadata: {
        titre: activeSheet ? activeSheet.name : '',
        etablissement: '',
        classe: activeSheet ? activeSheet.name : '',
        matiere: '',
        periode: '',
        date: '',
        professeur: '',
        baremeParDefaut: 10,
      },
      columns: [baseCol],
      students: initialStudents,
    };

    setSheetData(fresh);
    setPages([]);
    setCurrentHistoryId(null);
    setIsHistorySynced(false);
    setErrorMessage(null);
  }, [lang, loadedTemplate, templateMapping]);

  if (isLicenseChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-700 border-t-transparent animate-spin" />
          <p className="text-sm font-medium">
            {lang === 'ar'
              ? 'جارٍ التحقق من الترخيص...'
              : lang === 'en'
              ? 'Verifying your license...'
              : 'Vérification de la licence...'}
          </p>
        </div>
      </div>
    );
  }

  if (!licenseSession.activated) {
    return (
      <>
        <LicenseGate
          lang={lang}
          onChangeLang={setLang}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          prefilledKey={prefilledLicenseKey}
          onPrefilledKeyChange={setPrefilledLicenseKey}
          onActivated={(session) => {
            setLicenseSession(session);
            setPrefilledLicenseKey('');
            loadHistory();
          }}
          onOpenVendorConsole={() => setIsVendorModalOpen(true)}
        />
        <VendorLicenseModal
          isOpen={isVendorModalOpen}
          lang={lang}
          onClose={() => setIsVendorModalOpen(false)}
          onUseGeneratedKey={(plainKey) => setPrefilledLicenseKey(plainKey)}
          onLicenseMutated={refreshLicenseSession}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      <TopBar
        lang={lang}
        onChangeLang={setLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasData={Boolean(sheetData)}
        hasTemplate={Boolean(loadedTemplate)}
        studentCount={sheetData?.students.length ?? 0}
        historyCount={historyRecords.length}
        onGoToInjection={() => setActiveTab('injection')}
        onGoToCapture={() => setActiveTab('capture')}
        onOpenVendorConsole={() => setIsVendorModalOpen(true)}
        licenseLabel={
          licenseSession.license?.customerName ||
          licenseSession.license?.keyMasked ||
          null
        }
        licenseMasked={licenseSession.license?.keyMasked || null}
        onDisconnectLicense={handleDisconnectLicense}
      />

      <main className="flex-1 pb-24 md:pb-6">
        {activeTab === 'capture' && (
          <CapturePanel
            lang={lang}
            hasExistingData={Boolean(sheetData)}
            loadedTemplate={loadedTemplate}
            selectedSheetName={templateMapping?.sheetName ?? null}
            onSelectSheetName={handleSelectCaptureSheetName}
            isAnalyzing={isAnalyzing}
            errorMessage={errorMessage}
            onUploadTemplateFile={handleUploadTemplateFile}
            onAnalyzeImage={handleAnalyzeImage}
            onCancelToTable={sheetData ? () => setActiveTab('tableau') : undefined}
          />
        )}

        {activeTab === 'tableau' && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 dark:bg-red-950/50 dark:border-red-800 dark:text-red-200"
              >
                {errorMessage}
              </div>
            )}

            <GradeStatsDashboard lang={lang} data={sheetData ?? EMPTY_DASHBOARD_DATA} />

            {sheetData ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 lg:sticky lg:top-20">
                  <ImageInspector
                    lang={lang}
                    pages={pages}
                    onAddPage={() => setActiveTab('capture')}
                    onUpdatePageImage={(pageId, newDataUrl) =>
                      setPages((prev) =>
                        prev.map((p) => (p.id === pageId ? { ...p, dataUrl: newDataUrl } : p))
                      )
                    }
                  />
                </div>
                <div className="lg:col-span-7">
                  <GradeSpreadsheet
                    lang={lang}
                    data={sheetData}
                    hasTemplate={Boolean(loadedTemplate)}
                    onChange={handleSheetDataEdited}
                    onGoToInjection={() => setActiveTab('injection')}
                    onCopyForExcel={handleCopyForExcel}
                    copiedJustNow={copiedJustNow}
                    onVerifyNames={loadedTemplate ? handleVerifyStudentNames : undefined}
                    onSaveToHistory={handleManualSaveHistory}
                    isSavingHistory={isSavingHistory}
                    isHistorySaved={isHistorySynced}
                  />
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
                <div className="max-w-md mx-auto space-y-1.5">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t.dashboard.emptyTitle}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {t.dashboard.emptySub}
                  </p>
                </div>

                <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('capture')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium transition-colors cursor-pointer"
                  >
                    <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.dashboard.scanBtn}</span>
                  </button>

                  {(() => {
                    const activeExcelSheet =
                      loadedTemplate &&
                      ((templateMapping &&
                        loadedTemplate.sheets.find((s) => s.name === templateMapping.sheetName)) ??
                        loadedTemplate.sheets[0]);
                    const excelCount = activeExcelSheet?.existingRows.length ?? 0;

                    return (
                      <button
                        type="button"
                        onClick={handleCreateManualTable}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        {activeExcelSheet && excelCount > 0 ? (
                          <>
                            <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            <span>{t.dashboard.loadFromExcelBtn(activeExcelSheet.name, excelCount)}</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{t.dashboard.createBlankBtn}</span>
                          </>
                        )}
                      </button>
                    );
                  })()}

                  {historyRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('historique')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <History className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.dashboard.openHistoryBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'historique' && (
          <HistoryPanel
            lang={lang}
            records={historyRecords}
            activeRecordId={currentHistoryId}
            isLoading={isHistoryLoading}
            errorMessage={historyError}
            onRetryLoad={loadHistory}
            onOpenRecord={handleOpenHistoryRecord}
            onDeleteRecord={handleDeleteHistoryRecord}
            onClearAll={handleClearAllHistory}
            onGoToCapture={() => setActiveTab('capture')}
          />
        )}

        {activeTab === 'injection' && (
          <ExcelTemplateInjector
            lang={lang}
            template={loadedTemplate}
            mapping={templateMapping}
            gradeData={sheetData}
            savedSheetJobs={savedSheetJobs}
            onSaveSheetJob={handleSaveSheetJob}
            onSaveSheetAndScanNext={handleSaveSheetAndScanNext}
            onUpdateGradeData={handleSheetDataEdited}
            onUploadTemplateFile={handleUploadTemplateFile}
            onUpdateMapping={setTemplateMapping}
            onUpdateTemplateSheet={handleUpdateTemplateSheet}
            onCopyForExcel={handleCopyForExcel}
            copiedJustNow={copiedJustNow}
            onGoToCapture={() => setActiveTab('capture')}
            onGoToTable={() => setActiveTab('tableau')}
          />
        )}

        {activeTab === 'guide' && (
          <GuideSection
            lang={lang}
            onStartCapture={() => setActiveTab('capture')}
            onGoToTemplate={() => setActiveTab('injection')}
            onGoToTable={() => setActiveTab('tableau')}
            onGoToHistory={() => setActiveTab('historique')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-xs py-4 px-4 sm:px-6 transition-colors pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-4">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <img
              src="/src/assets/images/smartrelevescan_algeria_icon_1796305751319.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-4 h-4 rounded object-cover border border-emerald-900/15 dark:border-emerald-400/30 shadow-2xs shrink-0"
            />
            <span className="font-semibold text-slate-700 dark:text-slate-200">{t.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{t.footer.copyright(new Date().getFullYear())}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setIsPromoModalOpen(true)}
              className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 font-medium hover:underline cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.footer.promoBtn}</span>
            </button>
          </div>
          <p className="text-center sm:text-end text-[11px] text-slate-400 dark:text-slate-500">
            {t.footer.tagline}
          </p>
        </div>
      </footer>

      <PromoPreviewModal
        isOpen={isPromoModalOpen}
        lang={lang}
        onClose={() => setIsPromoModalOpen(false)}
      />

      <VendorLicenseModal
        isOpen={isVendorModalOpen}
        lang={lang}
        onClose={() => setIsVendorModalOpen(false)}
        onLicenseMutated={refreshLicenseSession}
      />

      <OfflineBanner lang={lang} />
    </div>
  );
}

function OfflineBanner({ lang }: { lang: Lang }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-20 md:bottom-4 start-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" aria-hidden="true" />
      <span>
        {lang === 'ar'
          ? 'وضع عدم الاتصال — الواجهة محفوظة مؤقتاً'
          : 'Mode hors ligne — interface en cache'}
      </span>
    </div>
  );
}
