import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Crop,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  RotateCw,
  ScanText,
  SwitchCamera,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import type { LoadedExcelTemplate } from '../types/gradeSheet.ts';
import {
  autoCropAndStraightenDocument,
  enhanceDocumentScan,
} from '../utils/documentAutoCrop.ts';

interface CapturePanelProps {
  lang: Lang;
  hasExistingData: boolean;
  loadedTemplate: LoadedExcelTemplate | null;
  selectedSheetName?: string | null;
  onSelectSheetName?: (sheetName: string) => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onUploadTemplateFile: (file: File) => Promise<void>;
  onAnalyzeImage: (params: {
    dataUrl: string;
    mimeType: string;
    defaultScale: number;
    appendToExisting: boolean;
  }) => void;
  onCancelToTable?: () => void;
}

type InputMode = 'upload' | 'camera';

async function rotateDataUrl90(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      resolve(canvas.toDataURL('image/jpeg', 0.95));
    };
    img.onerror = () => reject(new Error('Rotation failed'));
    img.src = dataUrl;
  });
}

const ALLOWED_RASTER_PASS_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_UPLOAD_XLSX_BYTES = 20 * 1024 * 1024;
const SCAN_TARGET_MAX_DIM = 3200;

async function compressBlobOrFileIfNeeded(
  file: Blob,
  mimeTypeHint?: string
): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const originalDataUrl = String(reader.result);
      const img = new Image();
      img.onload = () => {
        const maxDim = SCAN_TARGET_MAX_DIM;
        let { width, height } = img;
        const rawType = mimeTypeHint || file.type || 'image/jpeg';
        const normalizedType = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
        if (
          width <= maxDim &&
          height <= maxDim &&
          file.size <= 5_000_000 &&
          ALLOWED_RASTER_PASS_MIMES.has(normalizedType)
        ) {
          resolve({ dataUrl: originalDataUrl, mimeType: normalizedType });
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.95), mimeType: 'image/jpeg' });
      };
      img.onerror = () => reject(new Error('Image format unsupported'));
      img.src = originalDataUrl;
    };
    reader.onerror = () => reject(new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export const CapturePanel: React.FC<CapturePanelProps> = ({
  lang,
  hasExistingData,
  loadedTemplate,
  selectedSheetName,
  onSelectSheetName,
  isAnalyzing,
  errorMessage,
  onUploadTemplateFile,
  onAnalyzeImage,
  onCancelToTable,
}) => {
  const t = TRANSLATIONS[lang].capture;
  const [mode, setMode] = useState<InputMode>('upload');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [originalBeforeCropUrl, setOriginalBeforeCropUrl] = useState<string | null>(null);
  const [isAutoCropping, setIsAutoCropping] = useState<boolean>(false);
  const [isEnhancing, setIsEnhancing] = useState<boolean>(false);
  const [isEnhanced, setIsEnhanced] = useState<boolean>(false);
  const [autoEnhanceBeforeOcr, setAutoEnhanceBeforeOcr] = useState<boolean>(true);
  const [cropNotice, setCropNotice] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('image/jpeg');
  const [defaultScale, setDefaultScale] = useState<number>(10);
  const [appendToExisting, setAppendToExisting] = useState<boolean>(hasExistingData);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (facing: 'environment' | 'user') => {
      stopCamera();
      setCameraError(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(t.errCameraUnsupported);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 3840 },
            height: { ideal: 2160 },
          },
          audio: false,
        });
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.applyConstraints === 'function') {
          try {
            await videoTrack.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
            });
          } catch {
            // Focus constraints are optional depending on device/browser
          }
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch {
        setCameraError(t.errCameraDenied);
      }
    },
    [stopCamera, t.errCameraDenied, t.errCameraUnsupported]
  );

  useEffect(() => {
    if (mode === 'camera' && !previewUrl) {
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [mode, previewUrl, facingMode, startCamera, stopCamera]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      setLocalError(null);
      const mime = file.type.toLowerCase();
      if (!mime.startsWith('image/') || mime.includes('svg')) {
        setLocalError(t.errNotImage);
        return;
      }
      if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
        setLocalError(t.errNotImage);
        return;
      }
      try {
        const { dataUrl, mimeType } = await compressBlobOrFileIfNeeded(file);
        setPreviewUrl(dataUrl);
        setOriginalBeforeCropUrl(null);
        setIsEnhanced(false);
        setCropNotice(null);
        setPreviewMime(mimeType);
      } catch {
        setLocalError(t.errNotImage);
      }
    },
    [t.errNotImage]
  );

  const handleExcelSelected = async (file: File) => {
    setLocalError(null);
    if (!file.name.toLowerCase().endsWith('.xlsx') || file.size > MAX_UPLOAD_XLSX_BYTES) {
      setLocalError(t.errNotXlsx);
      return;
    }
    try {
      await onUploadTemplateFile(file);
    } catch {
      setLocalError(t.errReadExcel);
    }
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            setMode('upload');
            handleFileSelected(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFileSelected]);

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    // Prefer full-sensor hardware photo via ImageCapture API when available
    const videoTrack = streamRef.current?.getVideoTracks()[0];
    const ImageCaptureCtor = (
      window as unknown as {
        ImageCapture?: new (track: MediaStreamTrack) => { takePhoto: () => Promise<Blob> };
      }
    ).ImageCapture;

    if (videoTrack && ImageCaptureCtor) {
      try {
        const imageCapture = new ImageCaptureCtor(videoTrack);
        const photoBlob = await imageCapture.takePhoto();
        const { dataUrl, mimeType } = await compressBlobOrFileIfNeeded(
          photoBlob,
          photoBlob.type || 'image/jpeg'
        );
        setPreviewUrl(dataUrl);
        setOriginalBeforeCropUrl(null);
        setIsEnhanced(false);
        setCropNotice(null);
        setPreviewMime(mimeType);
        stopCamera();
        return;
      } catch {
        // Fallback to high-res video frame below
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    setPreviewUrl(dataUrl);
    setOriginalBeforeCropUrl(null);
    setIsEnhanced(false);
    setCropNotice(null);
    setPreviewMime('image/jpeg');
    stopCamera();
  };

  const handleRotatePreview = async () => {
    if (!previewUrl) return;
    try {
      const rotated = await rotateDataUrl90(previewUrl);
      setPreviewUrl(rotated);
      setOriginalBeforeCropUrl(null);
      setIsEnhanced(false);
      setCropNotice(null);
      setPreviewMime('image/jpeg');
    } catch {
      setLocalError(t.errRotate);
    }
  };

  const handleAutoCropPreview = async () => {
    if (!previewUrl || isAutoCropping || isEnhancing) return;
    setLocalError(null);
    setCropNotice(null);
    setIsAutoCropping(true);
    try {
      const result = await autoCropAndStraightenDocument(previewUrl);
      if (result.cropped) {
        if (!originalBeforeCropUrl) {
          setOriginalBeforeCropUrl(previewUrl);
        }
        setPreviewUrl(result.dataUrl);
        setIsEnhanced(false);
        setPreviewMime('image/jpeg');
        setCropNotice(t.cropApplied);
      } else {
        setCropNotice(t.cropNoEdges);
      }
    } catch {
      setCropNotice(t.cropNoEdges);
    } finally {
      setIsAutoCropping(false);
    }
  };

  const handleUndoCropPreview = () => {
    if (!originalBeforeCropUrl) return;
    setPreviewUrl(originalBeforeCropUrl);
    setOriginalBeforeCropUrl(null);
    setIsEnhanced(false);
    setCropNotice(null);
  };

  const handleStartExtraction = async () => {
    if (!previewUrl || isAnalyzing || isEnhancing) return;
    let finalUrl = previewUrl;
    let finalMime = previewMime;
    if (autoEnhanceBeforeOcr && !isEnhanced) {
      setIsEnhancing(true);
      try {
        finalUrl = await enhanceDocumentScan(previewUrl);
        if (!originalBeforeCropUrl) {
          setOriginalBeforeCropUrl(previewUrl);
        }
        setPreviewUrl(finalUrl);
        setIsEnhanced(true);
        finalMime = 'image/jpeg';
        setPreviewMime(finalMime);
      } catch {
        finalUrl = previewUrl;
      } finally {
        setIsEnhancing(false);
      }
    }
    onAnalyzeImage({
      dataUrl: finalUrl,
      mimeType: finalMime,
      defaultScale,
      appendToExisting: hasExistingData && appendToExisting,
    });
  };

  const activeError = errorMessage || localError;

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-4 lg:py-7">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* Left on Desktop / Second on Mobile: Excel Reference & Scale */}
        <div className="lg:col-span-5 order-2 lg:order-1 space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight text-balance">
              {t.title}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.subtitle}</p>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.excelSectionTitle}
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {t.optionalBeforeScan}
              </span>
            </div>

            <input
              ref={excelInputRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleExcelSelected(f);
                e.target.value = '';
              }}
            />

            {loadedTemplate ? (
              (() => {
                const activeSheet =
                  loadedTemplate.sheets.find((s) => s.name === selectedSheetName) ??
                  loadedTemplate.sheets[0];
                const isMultiSheet = loadedTemplate.sheets.length > 1;
                return (
                  <div className="space-y-2.5">
                    <div className="p-3.5 rounded-lg bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-teal-950 dark:text-teal-200 truncate">
                          <Check
                            className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">{loadedTemplate.fileName}</span>
                        </div>
                        <p className="text-xs text-teal-800 dark:text-teal-300 mt-0.5 font-mono tabular-nums">
                          {isMultiSheet
                            ? t.excelMultiSheetInfo(
                                loadedTemplate.sheets.length,
                                activeSheet?.columns.length ?? 0,
                                activeSheet?.existingRows.length ?? 0
                              )
                            : t.excelDetectedInfo(
                                activeSheet?.columns.length ?? 0,
                                activeSheet?.existingRows.length ?? 0
                              )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => excelInputRef.current?.click()}
                        className="min-h-[40px] px-3 py-1.5 rounded-md bg-white dark:bg-slate-800 border border-teal-200 dark:border-teal-700 text-xs font-medium text-teal-900 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {t.change}
                      </button>
                    </div>

                    {isMultiSheet && onSelectSheetName && (
                      <div className="flex items-center justify-between gap-3">
                        <label
                          htmlFor="capture-sheet-select"
                          className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
                        >
                          {t.sheetSelectLabel}
                        </label>
                        <select
                          id="capture-sheet-select"
                          value={activeSheet?.name ?? ''}
                          onChange={(e) => onSelectSheetName(e.target.value)}
                          className="flex-1 min-w-0 min-h-[40px] px-3 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
                        >
                          {loadedTemplate.sheets.map((s) => (
                            <option key={s.name} value={s.name}>
                              {s.name} ({s.existingRows.length})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="w-full min-h-[52px] p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/70 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileSpreadsheet
                    className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {t.importExcelBtn}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {t.importExcelSub}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 px-2.5 py-1.5 rounded bg-slate-100 dark:bg-slate-800 whitespace-nowrap shrink-0">
                  {t.choose}
                </span>
              </button>
            )}
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3">
            <label
              htmlFor="default-scale-select"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              {t.scaleLabel}
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {[10, 20, 40].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDefaultScale(val)}
                  dir="ltr"
                  className={`min-h-[44px] min-w-[52px] px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    defaultScale === val
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                  }`}
                >
                  /{val}
                </button>
              ))}
              <input
                id="default-scale-select"
                type="number"
                inputMode="numeric"
                min={1}
                max={1000}
                dir="ltr"
                value={defaultScale}
                onChange={(e) => setDefaultScale(Math.max(1, Number(e.target.value) || 10))}
                aria-label={t.customScaleAria}
                className="w-24 min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-700 dark:focus:border-emerald-500"
              />
            </div>

            {hasExistingData && (
              <div className="pt-2">
                <label className="flex items-start gap-3 min-h-[44px] py-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={appendToExisting}
                    onChange={(e) => setAppendToExisting(e.target.checked)}
                    className="mt-1 h-5 w-5 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-300">{t.appendLabel}</span>
                </label>
              </div>
            )}
          </div>

          {hasExistingData && onCancelToTable && (
            <button
              type="button"
              onClick={onCancelToTable}
              className="min-h-[44px] text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 underline underline-offset-4 cursor-pointer"
            >
              {t.backToTable}
            </button>
          )}
        </div>

        {/* Right on Desktop / First on Mobile: Camera & Photo Upload */}
        <div className="lg:col-span-7 order-1 lg:order-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setMode('upload');
                  setPreviewUrl(null);
                  setLocalError(null);
                }}
                className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'upload'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.tabUpload}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('camera');
                  setPreviewUrl(null);
                  setLocalError(null);
                }}
                className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === 'camera'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.tabCamera}</span>
              </button>
            </div>

            {previewUrl && !isAnalyzing && (
              <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-end">
                <button
                  type="button"
                  disabled={isAutoCropping || isEnhancing}
                  onClick={handleAutoCropPreview}
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAutoCropping ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  ) : (
                    <Crop className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{isAutoCropping ? t.autoCropping : t.autoCrop}</span>
                </button>
                {originalBeforeCropUrl && (
                  <button
                    type="button"
                    onClick={handleUndoCropPreview}
                    className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.undoCrop}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRotatePreview}
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.rotate90}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl(null);
                    setOriginalBeforeCropUrl(null);
                    setIsEnhanced(false);
                    setCropNotice(null);
                  }}
                  className="min-h-[44px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.changePhoto}</span>
                </button>
              </div>
            )}
          </div>

          {previewUrl ? (
            <div className="space-y-4">
              <div className="relative bg-slate-950 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex items-center justify-center max-h-[380px] sm:max-h-[460px]">
                <img
                  src={previewUrl}
                  alt={t.previewAlt}
                  referrerPolicy="no-referrer"
                  className="max-h-[380px] sm:max-h-[460px] w-auto object-contain"
                />
                {isAnalyzing && (
                  <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-xs flex flex-col items-center justify-center text-white p-6 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-400 mb-3" />
                    <p className="text-base font-semibold">{t.analyzingTitle}</p>
                    <p className="text-xs text-slate-300 mt-1 max-w-sm">{t.analyzingSub}</p>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                {!isEnhanced && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoEnhanceBeforeOcr}
                      onChange={(e) => setAutoEnhanceBeforeOcr(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-emerald-700 focus:ring-emerald-700"
                    />
                    <span>{t.autoEnhanceOcr}</span>
                  </label>
                )}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {cropNotice || t.checkOrientation}
                  </p>
                  <button
                    type="button"
                    disabled={isAnalyzing || isEnhancing}
                    onClick={handleStartExtraction}
                    className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isAnalyzing || isEnhancing ? (
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    ) : (
                      <ScanText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {isEnhancing
                        ? t.enhancingScan
                        : isAnalyzing
                        ? t.identifyingBtn
                        : t.identifyBtn}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : mode === 'upload' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected(file);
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
              className={`min-h-[190px] sm:min-h-[260px] rounded-lg border-2 border-dashed flex flex-col items-center justify-center p-5 sm:p-6 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-700 ${
                isDragging
                  ? 'border-emerald-700 dark:border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelected(file);
                  e.target.value = '';
                }}
              />
              <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center mb-3 text-slate-700 dark:text-slate-200">
                <Upload className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dropTitle}
              </p>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                {t.dropSub}
              </p>
              <span className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100">
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.choosePhotoBtn}</span>
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative bg-slate-950 rounded-lg overflow-hidden min-h-[280px] sm:min-h-[340px] flex items-center justify-center">
                {cameraError ? (
                  <div className="p-6 text-center max-w-sm space-y-3">
                    <p className="text-sm text-slate-200">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => startCamera(facingMode)}
                      className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-slate-900 text-sm font-medium cursor-pointer"
                    >
                      <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.retryCamera}</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full max-h-[420px] object-contain"
                    />
                    {cameraActive && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-4 sm:inset-6 border border-white/30 rounded-md"
                      />
                    )}
                  </>
                )}
              </div>

              {!cameraError && (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
                    }
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SwitchCamera className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">{t.switchCamera}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!cameraActive}
                    onClick={handleCaptureFrame}
                    className="flex-1 sm:flex-none min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.capturePhotoBtn}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 dark:bg-red-950/50 dark:border-red-800 dark:text-red-200"
            >
              {activeError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
