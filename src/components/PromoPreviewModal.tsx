import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileCode,
  FileImage,
  FileText,
  Film,
  Globe,
  LayoutTemplate,
  Loader2,
  Megaphone,
  Printer,
  X,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import { PromoVideoPlayer } from './PromoVideoPlayer.tsx';

interface PromoPreviewModalProps {
  isOpen: boolean;
  lang: Lang;
  onClose: () => void;
  initialTab?: 'video' | 'flyer';
}

export const PromoPreviewModal: React.FC<PromoPreviewModalProps> = ({
  isOpen,
  lang,
  onClose,
  initialTab = 'video',
}) => {
  const t = TRANSLATIONS[lang];
  const isAr = lang === 'ar';
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [activeTab, setActiveTab] = useState<'video' | 'flyer'>(initialTab);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [exportingFormat, setExportingFormat] = useState<'png' | 'pdf' | 'txt' | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (dropdownOpen) {
          setDropdownOpen(false);
        } else {
          onClose();
        }
      }
    };

    const handleMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data === 'close-promo-preview') {
        onClose();
      } else if (e.data && e.data.type === 'promo-export-result') {
        setExportingFormat(null);
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('message', handleMessage);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('message', handleMessage);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, dropdownOpen, onClose]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'flyer') return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'set-lang-mode', mode: lang },
      window.location.origin
    );
  }, [isOpen, activeTab, lang]);

  const handlePrint = () => {
    setDropdownOpen(false);

    // If running in an iframe sandbox (e.g. AI Studio preview environment),
    // browser modal dialogs (print) are disallowed by the sandbox policy.
    // In that case, we directly generate the high-res vector PDF document!
    const isSandboxed = window.self !== window.top;
    if (!isSandboxed) {
      try {
        const iframeWin = iframeRef.current?.contentWindow;
        if (iframeWin) {
          iframeWin.focus();
          iframeWin.print();
          return;
        }
      } catch (err) {
        console.warn('Direct iframe print was blocked or failed:', err);
      }
    }

    // Direct PDF fallback (guaranteed to work in iframe sandboxes)
    triggerExport('pdf');
  };

  const triggerExport = (format: 'png' | 'pdf' | 'txt' | 'print') => {
    setDropdownOpen(false);
    if (format === 'print') {
      handlePrint();
      return;
    }

    setExportingFormat(format);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'export-promo', format },
      window.location.origin
    );

    // Timeout safety
    setTimeout(() => {
      setExportingFormat((curr) => (curr === format ? null : curr));
    }, 9000);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/65 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-6xl h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header toolbar */}
        <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
              <Megaphone className="w-4 h-4" aria-hidden="true" />
            </div>
            <h2
              id="promo-preview-title"
              className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate"
            >
              {t.footer.promoModalTitle}
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Format publicitaire"
            className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'video'}
              onClick={() => setActiveTab('video')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'video'
                  ? 'bg-emerald-700 text-white shadow-xs dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? 'فيديو إعلاني (FR / EN / AR)'
                  : lang === 'en'
                  ? 'Promo Videos (FR / EN / AR)'
                  : 'Vidéo pub (FR / EN / AR)'}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'flyer'}
              onClick={() => setActiveTab('flyer')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'flyer'
                  ? 'bg-emerald-700 text-white shadow-xs dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutTemplate className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? 'ملصق وصور'
                  : lang === 'en'
                  ? 'Flyer & Export'
                  : 'Affiche & Export'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {activeTab === 'flyer' && (
              <>
            {/* Quick action buttons on tablet/desktop */}
            <div className="hidden md:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => triggerExport('png')}
                disabled={exportingFormat !== null}
                title={t.footer.promoExportPng}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                {exportingFormat === 'png' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" aria-hidden="true" />
                ) : (
                  <FileImage className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                )}
                <span>PNG</span>
              </button>

              <button
                type="button"
                onClick={() => triggerExport('pdf')}
                disabled={exportingFormat !== null}
                title={t.footer.promoExportPdf}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                {exportingFormat === 'pdf' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" aria-hidden="true" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                )}
                <span>PDF</span>
              </button>

              <button
                type="button"
                onClick={() => triggerExport('txt')}
                disabled={exportingFormat !== null}
                title={t.footer.promoExportTxt}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer"
              >
                {exportingFormat === 'txt' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" aria-hidden="true" />
                ) : (
                  <FileCode className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                )}
                <span>TXT</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                title={t.footer.promoExportPrint}
                className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">{t.footer.promoExportPrint}</span>
              </button>
            </div>

            {/* Dropdown menu for all screen sizes */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setDropdownOpen((prev) => !prev)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                aria-haspopup="true"
                aria-expanded={dropdownOpen}
              >
                {exportingFormat ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{exportingFormat ? t.footer.promoExporting : t.footer.promoDownloadBtn}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
              </button>

              {dropdownOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-1.5 w-60 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 text-xs"
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {t.footer.promoExportTitle}
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => triggerExport('png')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <FileImage className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">{t.footer.promoExportPng}</div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">Image haute résolution</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => triggerExport('pdf')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">{t.footer.promoExportPdf}</div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">Affiche imprimable</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => triggerExport('txt')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <FileCode className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">{t.footer.promoExportTxt}</div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">Prêt pour WhatsApp & SMS</div>
                    </div>
                  </button>

                  <a
                    href="/publicite.html"
                    download="publicite-smartrelevescan.html"
                    role="menuitem"
                    onClick={() => setDropdownOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">{t.footer.promoExportHtml}</div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">Page Web interactive autonome</div>
                    </div>
                  </a>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-700/60" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handlePrint}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">{t.footer.promoExportPrint}</div>
                      <div className="text-[11px] text-slate-400 dark:text-slate-500">Impression directe ou document PDF</div>
                    </div>
                  </button>
                </div>
              )}
            </div>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label={t.footer.promoCloseBtn}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {activeTab === 'video' ? (
          <PromoVideoPlayer initialLang={lang} />
        ) : (
          <iframe
            ref={iframeRef}
            src={`/publicite.html?lang=${lang}`}
            title={t.footer.promoModalTitle}
            className="w-full flex-1 border-0 bg-slate-50"
            onLoad={() => {
              iframeRef.current?.contentWindow?.postMessage(
                { type: 'set-lang-mode', mode: lang },
                window.location.origin
              );
            }}
          />
        )}
      </div>
    </div>
  );
};
