import React, { useEffect } from 'react';
import { Megaphone, X } from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';
import { PromoVideoPlayer } from './PromoVideoPlayer.tsx';

interface PromoVideoModalProps {
  isOpen: boolean;
  lang: Lang;
  onClose: () => void;
}

export const PromoVideoModal: React.FC<PromoVideoModalProps> = ({
  isOpen,
  lang,
  onClose,
}) => {
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const title = isAr
    ? 'فيديو إعلان التطبيق (بالعربية · الفرنسية · الإنجليزية)'
    : lang === 'en'
    ? 'Promotional Videos (FR / EN / AR)'
    : 'Vidéos publicitaires (FR / EN / AR)';

  const subtitle = isAr
    ? 'شاهد أو حمّل الفيديو الترويجي بالتعليق الصوتي باللغات الثلاث.'
    : lang === 'en'
    ? 'Watch or download the commercial promo video with voiceover in all 3 languages.'
    : 'Visionnez ou téléchargez la vidéo publicitaire avec voix off dans les 3 langues.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-video-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-4xl max-h-[94vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
              <Megaphone className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="promo-video-modal-title"
                className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
              >
                {title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : lang === 'en' ? 'Close' : 'Fermer'}
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <PromoVideoPlayer initialLang={lang} />
      </div>
    </div>
  );
};
