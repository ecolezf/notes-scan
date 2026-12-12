import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Crop,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  PlayCircle,
  RotateCcw,
  Table2,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import { GuideVideoModal } from './GuideVideoModal.tsx';

import guideExcelImg from '../assets/images/guide_step_excel_1796002319073.jpg';
import guideCaptureImg from '../assets/images/guide_step_capture_1796002320079.jpg';
import guideTableImg from '../assets/images/guide_step_table_1796002319968.jpg';
import guideExportImg from '../assets/images/guide_step_export_1796002320676.jpg';
import guideHistoryImg from '../assets/images/guide_step_history_1796002321309.jpg';

interface GuideSectionProps {
  lang: Lang;
  onStartCapture: () => void;
  onGoToTemplate: () => void;
  onGoToTable?: () => void;
  onGoToHistory?: () => void;
}

const STEP_IMAGES: Record<string, string> = {
  excel: guideExcelImg,
  capture: guideCaptureImg,
  scan: guideCaptureImg,
  table: guideTableImg,
  tableau: guideTableImg,
  verify: guideTableImg,
  'table & verify': guideTableImg,
  export: guideExportImg,
  exporty: guideExportImg,
  'export to excel': guideExportImg,
  history: guideHistoryImg,
  historique: guideHistoryImg,
};

export const GuideSection: React.FC<GuideSectionProps> = ({
  lang,
  onStartCapture,
  onGoToTemplate,
  onGoToTable,
  onGoToHistory,
}) => {
  const t = TRANSLATIONS[lang].guide;
  const steps = t.steps;

  const [activeIndex, setActiveIndex] = useState(0);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [showHotspots, setShowHotspots] = useState(true);
  const [selectedHotspotIdx, setSelectedHotspotIdx] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  // Step 1 sandbox state (Excel structure)
  const [simMultiSheet, setSimMultiSheet] = useState(false);
  const [simActiveSheet, setSimActiveSheet] = useState<'3A' | '3B'>('3A');
  const [simSelectedCol, setSimSelectedCol] = useState<'student' | 'formula' | 'target'>('target');

  // Step 2 sandbox state (Scale + Auto-crop)
  const [simScale, setSimScale] = useState<10 | 20 | 40>(10);
  const [simCropped, setSimCropped] = useState(false);

  // Step 3 sandbox state (OCR verification + live mini stats)
  const [simSpellApplied, setSimSpellApplied] = useState(false);
  const [simGradeValidated, setSimGradeValidated] = useState(false);

  // Step 4 sandbox state (Export mode + multi-sheet readiness)
  const [simExportMode, setSimExportMode] = useState<'match' | 'seq'>('match');
  const [simSheetValidated, setSimSheetValidated] = useState(false);

  // Step 5 sandbox state (FAQ accordion)
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const currentStep = steps[activeIndex] ?? steps[0];
  const isCompleted = completedIds.includes(currentStep.id);
  const currentHotspot =
    currentStep.hotspots[selectedHotspotIdx] ?? currentStep.hotspots[0] ?? null;

  const selectStep = (index: number) => {
    const bounded = Math.max(0, Math.min(steps.length - 1, index));
    setActiveIndex(bounded);
    setSelectedHotspotIdx(0);
  };

  const toggleCompleted = (stepId: string) => {
    setCompletedIds((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  const handleStepAction = (target: 'injection' | 'capture' | 'tableau' | 'historique') => {
    if (!completedIds.includes(currentStep.id)) {
      setCompletedIds((prev) => [...prev, currentStep.id]);
    }
    if (target === 'injection') {
      onGoToTemplate();
    } else if (target === 'capture') {
      onStartCapture();
    } else if (target === 'tableau') {
      if (onGoToTable) onGoToTable();
      else onStartCapture();
    } else if (target === 'historique') {
      if (onGoToHistory) onGoToHistory();
      else onStartCapture();
    }
  };

  const getStepIcon = (stepId: string) => {
    switch (stepId) {
      case 'excel':
      case 'export':
        return FileSpreadsheet;
      case 'capture':
        return Camera;
      case 'table':
      case 'tableau':
        return Table2;
      default:
        return History;
    }
  };

  const StepStageIcon = getStepIcon(currentStep.id);
  const imageSrc =
    STEP_IMAGES[currentStep.id] ||
    (currentStep.id.includes('table') || currentStep.id.includes('verify')
      ? guideTableImg
      : currentStep.id.includes('export')
      ? guideExportImg
      : currentStep.id.includes('hist')
      ? guideHistoryImg
      : currentStep.id.includes('capt') || currentStep.id.includes('scan')
      ? guideCaptureImg
      : activeIndex === 0
      ? guideExcelImg
      : activeIndex === 1
      ? guideCaptureImg
      : activeIndex === 2
      ? guideTableImg
      : activeIndex === 3
      ? guideExportImg
      : guideHistoryImg);
  const imageBroken = Boolean(failedImages[currentStep.id]) || !imageSrc;

  // Derived Step 3 simulated metrics
  const simAverage = simGradeValidated ? '7,8 / 10' : '6,9 / 10';
  const simPassRate = simGradeValidated ? '100%' : '67%';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header & Progress Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1
            className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
            style={{ textWrap: 'balance' }}
          >
            {t.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{t.subtitle}</p>
        </div>

        <div className="flex items-center gap-3 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setIsVideoModalOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {lang === 'ar'
                ? 'فيديو شرح بالصوت'
                : lang === 'en'
                ? 'Video Guide (Audio)'
                : 'Vidéo guide (avec son)'}
            </span>
          </button>
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
            {t.progressLabel(activeIndex + 1, steps.length, completedIds.length)}
          </span>
          {completedIds.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCompletedIds([]);
                selectStep(0);
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.resetTourBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Track + Stepper Tabs */}
      <div className="space-y-3">
        <div
          className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
          role="progressbar"
          aria-valuenow={activeIndex + 1}
          aria-valuemin={1}
          aria-valuemax={steps.length}
        >
          <div
            className="h-full bg-emerald-700 dark:bg-emerald-500 transition-all duration-200"
            style={{ width: `${((activeIndex + 1) / steps.length) * 100}%` }}
          />
        </div>

        <div
          className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto"
          role="tablist"
          aria-label={t.title}
        >
          {steps.map((step, idx) => {
            const active = idx === activeIndex;
            const done = completedIds.includes(step.id);
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectStep(idx)}
                className={`flex-1 min-w-max min-h-[42px] px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {done && (
                  <Check
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{step.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Zone Interactive Walkthrough Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Top Zone: Illustrated Visual Stage + Interactive Mini-Lab */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {/* Stage Toolbar */}
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t.hotspotHint}
              </span>
              <button
                type="button"
                onClick={() => setShowHotspots((prev) => !prev)}
                className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {showHotspots ? (
                  <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{showHotspots ? t.hotspotsToggleOn : t.hotspotsToggleOff}</span>
              </button>
            </div>

            {/* 16:9 Image Container with Interactive Pins */}
            <div className="relative aspect-video bg-slate-100 dark:bg-slate-950 overflow-hidden">
              {imageBroken ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 bg-gradient-to-br from-slate-100 via-emerald-50 to-slate-200 dark:from-slate-900 dark:via-emerald-950/60 dark:to-slate-900 text-slate-600 dark:text-slate-300">
                  <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                    <StepStageIcon className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-center max-w-md">
                    {currentStep.title}
                  </p>
                </div>
              ) : (
                <img
                  src={imageSrc}
                  alt={currentStep.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [currentStep.id]: true }))
                  }
                  className="w-full h-full object-cover select-none"
                />
              )}

              {/* Clickable Numbered Pins */}
              {showHotspots &&
                currentStep.hotspots.map((spot, idx) => {
                  const isSpotActive = idx === selectedHotspotIdx;
                  return (
                    <button
                      key={`${currentStep.id}_spot_${idx}`}
                      type="button"
                      onClick={() => setSelectedHotspotIdx(idx)}
                      aria-label={`${idx + 1}. ${spot.label}`}
                      aria-pressed={isSpotActive}
                      style={{
                        left: `${spot.xPercent}%`,
                        top: `${spot.yPercent}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full text-xs font-bold tabular-nums flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                        isSpotActive
                          ? 'bg-emerald-700 text-white scale-110 ring-4 ring-white/80 shadow-md'
                          : 'bg-white/95 text-slate-900 hover:scale-105 ring-2 ring-slate-900/20 shadow-sm'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}

              {/* Scrim Overlay for Active Hotspot Explanation */}
              {showHotspots && currentHotspot && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/65 to-transparent px-4 pt-8 pb-3.5 text-white">
                  <div className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-md bg-emerald-600 text-white text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                      {selectedHotspotIdx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold leading-snug">
                        {currentHotspot.label}
                      </p>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {currentHotspot.detail}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Mini-Sandbox ("Démonstration interactive") */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.sandboxTitle}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {currentStep.shortLabel}
              </span>
            </div>

            {/* Sandbox 1: Excel Sheet & Column Inspector */}
            {(currentStep.id === 'excel' || activeIndex === 0) && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setSimMultiSheet(false)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        !simMultiSheet
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.simExcel.singleSheet}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimMultiSheet(true)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        simMultiSheet
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.simExcel.multiSheet}
                    </button>
                  </div>

                  {simMultiSheet && (
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">
                        {t.simExcel.sheetLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSimActiveSheet('3A')}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                          simActiveSheet === '3A'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        3ème A
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimActiveSheet('3B')}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md font-medium whitespace-nowrap cursor-pointer ${
                          simActiveSheet === '3B'
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        3ème B
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {t.simExcel.clickColHint}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'student', label: t.simExcel.colStudent, sample: simActiveSheet === '3B' ? 'ZIANI Sara' : 'ALAMI Youssef' },
                      { key: 'formula', label: t.simExcel.colFormula, sample: '=MOYENNE(C2:D2)' },
                      { key: 'target', label: t.simExcel.colTarget, sample: '8,5 / 10' },
                    ] as const
                  ).map((col) => {
                    const selected = simSelectedCol === col.key;
                    return (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => setSimSelectedCol(col.key)}
                        className={`text-start p-3 rounded-lg border transition-colors cursor-pointer ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50/70 dark:border-emerald-500 dark:bg-emerald-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {col.label}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {col.sample}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 pt-0.5">
                  {simSelectedCol === 'target'
                    ? t.simExcel.filledNote
                    : t.simExcel.preservedNote}
                </p>
              </div>
            )}

            {/* Sandbox 2: Scale Presets & Auto-Crop Simulator */}
            {(currentStep.id === 'capture' || currentStep.id === 'scan' || activeIndex === 1) && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.simCapture.scaleTitle}
                  </span>
                  <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    {([10, 20, 40] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setSimScale(sc)}
                        className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold tabular-nums rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          simScale === sc
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                        }`}
                      >
                        /{sc}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div
                    className={`w-44 h-24 rounded-md bg-white dark:bg-slate-900 border-2 p-2.5 flex flex-col justify-between transition-transform duration-200 shrink-0 ${
                      simCropped
                        ? 'rotate-0 border-emerald-600 dark:border-emerald-500'
                        : '-rotate-3 border-amber-500 border-dashed'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      <span>Relevé</span>
                      <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                        /{simScale}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-slate-700" />
                      <div className="h-1.5 w-3/5 rounded bg-slate-200 dark:bg-slate-700" />
                    </div>
                  </div>

                  <div className="flex-1 space-y-2.5 text-center sm:text-start">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {simCropped ? t.simCapture.croppedStatus : t.simCapture.tiltedStatus}
                    </p>
                    <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setSimCropped(true)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                      >
                        <Crop className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{t.simCapture.cropBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSimCropped(false)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                      >
                        {t.simCapture.tiltBtn}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Sandbox 3: OCR Verification & Live Mini Stats */}
            {(currentStep.id === 'table' || currentStep.id === 'tableau' || currentStep.id.includes('table') || currentStep.id.includes('verify') || activeIndex === 2) && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {t.simTable.ocrFlagLabel}
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-xs font-semibold ${
                          simSpellApplied
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {simSpellApplied
                          ? t.simTable.spellAppliedLabel
                          : 'BENALl Karim → BENALI Karim'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSimSpellApplied((prev) => !prev)}
                        className="min-h-[34px] px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap cursor-pointer"
                      >
                        {simSpellApplied ? t.resetTourBtn : t.simTable.applySpellBtn}
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {t.simTable.uncertainLabel}
                    </div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          simGradeValidated
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {simGradeValidated
                          ? t.simTable.validatedGradeLabel
                          : '8,5 ? / 10'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSimGradeValidated((prev) => !prev)}
                        className="min-h-[34px] px-2.5 py-1 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                      >
                        {simGradeValidated ? t.resetTourBtn : t.simTable.validateGradeBtn}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-6 text-xs text-slate-600 dark:text-slate-400 tabular-nums pt-1">
                  <span>
                    {t.simTable.avgPreview}{' '}
                    <strong className="text-slate-900 dark:text-slate-100">{simAverage}</strong>
                  </span>
                  <span>
                    {t.simTable.passPreview}{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">{simPassRate}</strong>
                  </span>
                </div>
              </div>
            )}

            {/* Sandbox 4: Export Matching & Multi-Sheet Ready Toggle */}
            {(currentStep.id === 'export' || currentStep.id === 'exporty' || currentStep.id.includes('export') || activeIndex === 3) && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setSimExportMode('match')}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        simExportMode === 'match'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.simExport.modeMatch}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimExportMode('seq')}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        simExportMode === 'seq'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.simExport.modeSeq}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSimSheetValidated((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      simSheetValidated
                        ? 'bg-emerald-700 text-white'
                        : 'bg-teal-700 hover:bg-teal-800 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {simSheetValidated
                        ? t.simExport.sheetReadyDone
                        : t.simExport.sheetReadyBtn}
                    </span>
                  </button>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    {simExportMode === 'match'
                      ? t.simExport.matchedStatus
                      : t.simExport.seqStatus}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.simExport.downloadReadyNote}
                  </p>
                </div>
              </div>
            )}

            {/* Sandbox 5: Interactive FAQ Accordion */}
            {(currentStep.id === 'history' || currentStep.id === 'historique' || currentStep.id.includes('hist') || activeIndex === 4) && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.faqTitle}
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {t.simChecklist.map((item, idx) => {
                    const expanded = openFaqIdx === idx;
                    return (
                      <div key={idx} className="bg-slate-50/70 dark:bg-slate-800/40">
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(expanded ? null : idx)}
                          aria-expanded={expanded}
                          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-start text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span>{item.q}</span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 text-slate-500 transition-transform duration-150 ${
                              expanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        {expanded && (
                          <div className="px-3.5 pb-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right/Bottom Zone: Step Details, Tips & Controls */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{currentStep.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{currentStep.duration}</span>
              {isCompleted && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    {t.doneLabel}
                  </span>
                </>
              )}
            </div>

            <h2
              className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 leading-snug"
              style={{ textWrap: 'balance' }}
            >
              {currentStep.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {currentStep.summary}
            </p>
          </div>

          {/* Numbered Key Points */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.tipsTitle}
            </h3>
            <ul className="space-y-2.5">
              {currentStep.tips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Step Completion + Contextual Launch Action */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleStepAction(currentStep.actionTarget)}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              >
                <span>{currentStep.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => toggleCompleted(currentStep.id)}
                aria-pressed={isCompleted}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isCompleted
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isCompleted ? t.doneLabel : t.markDoneBtn}</span>
              </button>
            </div>

            {/* Previous / Next Navigation */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={activeIndex === 0}
                onClick={() => selectStep(activeIndex - 1)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                <span>{t.prevBtn}</span>
              </button>

              <button
                type="button"
                disabled={activeIndex === steps.length - 1}
                onClick={() => {
                  if (!completedIds.includes(currentStep.id)) {
                    setCompletedIds((prev) => [...prev, currentStep.id]);
                  }
                  selectStep(activeIndex + 1);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <span>{t.nextBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Quick Action Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.ctaTitle}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {t.ctaSub}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onGoToTemplate}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {t.importExcelBtn}
          </button>
          <button
            type="button"
            onClick={onStartCapture}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {t.scanPhotoBtn}
          </button>
        </div>
      </div>

      <GuideVideoModal
        isOpen={isVideoModalOpen}
        lang={lang}
        onClose={() => setIsVideoModalOpen(false)}
      />
    </div>
  );
};
