import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Crop,
  Loader2,
  Plus,
  RotateCcw,
  RotateCw,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import type { PageImage } from '../types/gradeSheet.ts';
import { autoCropAndStraightenDocument } from '../utils/documentAutoCrop.ts';

interface ImageInspectorProps {
  lang: Lang;
  pages: PageImage[];
  onAddPage: () => void;
  onUpdatePageImage?: (pageId: string, newDataUrl: string) => void;
}

export const ImageInspector: React.FC<ImageInspectorProps> = ({
  lang,
  pages,
  onAddPage,
  onUpdatePageImage,
}) => {
  const t = TRANSLATIONS[lang].inspector;
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const [isAutoCropping, setIsAutoCropping] = useState(false);
  const [originalsByPageId, setOriginalsByPageId] = useState<Record<string, string>>({});
  const [cropNotice, setCropNotice] = useState<string | null>(null);

  const safeIndex = Math.min(activeIndex, Math.max(0, pages.length - 1));
  const currentPage = pages[safeIndex];

  const handleResetView = () => {
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
  };

  const handleAutoCrop = async () => {
    if (!currentPage || !onUpdatePageImage || isAutoCropping) return;
    setIsAutoCropping(true);
    setCropNotice(null);
    try {
      const result = await autoCropAndStraightenDocument(currentPage.dataUrl);
      if (result.cropped) {
        setOriginalsByPageId((prev) =>
          prev[currentPage.id] ? prev : { ...prev, [currentPage.id]: currentPage.dataUrl }
        );
        onUpdatePageImage(currentPage.id, result.dataUrl);
        handleResetView();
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

  const handleUndoCrop = () => {
    if (!currentPage || !onUpdatePageImage) return;
    const orig = originalsByPageId[currentPage.id];
    if (!orig) return;
    onUpdatePageImage(currentPage.id, orig);
    setOriginalsByPageId((prev) => {
      const next = { ...prev };
      delete next[currentPage.id];
      return next;
    });
    handleResetView();
    setCropNotice(null);
  };

  if (!currentPage) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.noSource}</p>
        <button
          type="button"
          onClick={onAddPage}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.importPhoto}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
      {/* Toolbar */}
      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap bg-slate-50/70 dark:bg-slate-800/60">
        <div className="flex items-center gap-1.5">
          {pages.length > 1 ? (
            <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-md">
              {pages.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    handleResetView();
                  }}
                  className={`min-h-[34px] px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    idx === safeIndex
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t.originalDoc}</span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title={t.zoomOut}
            onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" aria-hidden="true" />
          </button>
          <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 min-w-[40px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            title={t.zoomIn}
            onClick={() => setZoom((z) => Math.min(3.5, Math.round((z + 0.25) * 100) / 100))}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            title={t.rotate90}
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
          </button>
          {onUpdatePageImage && (
            <button
              type="button"
              disabled={isAutoCropping}
              title={t.autoCrop}
              onClick={handleAutoCrop}
              className="min-h-[38px] inline-flex items-center gap-1 px-2 py-1 rounded-md text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 disabled:opacity-50 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAutoCropping ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <Crop className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{t.autoCrop}</span>
            </button>
          )}
          {onUpdatePageImage && originalsByPageId[currentPage.id] && (
            <button
              type="button"
              title={t.undoCrop}
              onClick={handleUndoCrop}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/70 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            title={t.resetView}
            onClick={handleResetView}
            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onAddPage}
            className="ms-1 min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.addPage}</span>
          </button>
          <button
            type="button"
            aria-label={mobileCollapsed ? 'Afficher' : 'Masquer'}
            onClick={() => setMobileCollapsed((c) => !c)}
            className="lg:hidden min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            {mobileCollapsed ? (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {cropNotice && (
        <div className="px-3.5 py-1.5 bg-teal-50/70 dark:bg-teal-950/30 border-b border-slate-200 dark:border-slate-800 text-xs text-teal-900 dark:text-teal-200">
          {cropNotice}
        </div>
      )}

      {/* Interactive Pan/Zoom Canvas (Mouse + Touch) */}
      <div
        onMouseDown={(e) => {
          if (zoom <= 1) return;
          setDragging(true);
          setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }}
        onMouseMove={(e) => {
          if (!dragging) return;
          setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
        }}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
        onTouchStart={(e) => {
          if (zoom <= 1 || e.touches.length !== 1) return;
          setDragging(true);
          setDragStart({
            x: e.touches[0].clientX - pan.x,
            y: e.touches[0].clientY - pan.y,
          });
        }}
        onTouchMove={(e) => {
          if (!dragging || e.touches.length !== 1) return;
          setPan({
            x: e.touches[0].clientX - dragStart.x,
            y: e.touches[0].clientY - dragStart.y,
          });
        }}
        onTouchEnd={() => setDragging(false)}
        className={`${
          mobileCollapsed ? 'hidden lg:flex' : 'flex'
        } relative bg-slate-950 h-[250px] sm:h-[360px] lg:h-[620px] overflow-hidden items-center justify-center select-none touch-none ${
          zoom > 1 ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
      >
        <img
          src={currentPage.dataUrl}
          alt={currentPage.label}
          referrerPolicy="no-referrer"
          draggable={false}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
          }}
          className="max-h-full max-w-full object-contain transition-transform duration-100"
        />
      </div>
    </div>
  );
};
