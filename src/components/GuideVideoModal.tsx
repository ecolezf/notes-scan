import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Play, Volume2, X } from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';

interface GuideVideoModalProps {
  isOpen: boolean;
  lang: Lang;
  onClose: () => void;
}

interface VideoChapter {
  id: string;
  startSec: Record<Lang, number>;
  label: Record<Lang, string>;
  narration: Record<Lang, string>;
}

const VIDEO_SOURCES: Record<Lang, { src: string; downloadName: string }> = {
  fr: {
    src: '/assets/video/guide-utilisation.mp4',
    downloadName: 'SmartReleveScan-Guide-FR.mp4',
  },
  en: {
    src: '/assets/video/guide-utilisation-en.mp4',
    downloadName: 'SmartReleveScan-Guide-EN.mp4',
  },
  ar: {
    src: '/assets/video/guide-utilisation-ar.mp4',
    downloadName: 'SmartReleveScan-Guide-AR.mp4',
  },
};

const VIDEO_CHAPTERS: VideoChapter[] = [
  {
    id: 'intro',
    startSec: { fr: 0, en: 0, ar: 0 },
    label: {
      fr: 'Intro',
      en: 'Intro',
      ar: 'مقدمة',
    },
    narration: {
      fr: 'Bienvenue dans SmartRelevéScan. Voici comment numériser vos relevés de notes manuscrits vers Excel en cinq étapes simples.',
      en: 'Welcome to SmartRelevéScan. Here is how to digitize your handwritten grade sheets into Excel in five simple steps.',
      ar: 'مرحباً بكم في تطبيق ماسح النقط الذكي. إليكم طريقة تحويل كشوف النقط الورقية إلى ملف إكسل في خمس خطوات بسيطة.',
    },
  },
  {
    id: 'step1',
    startSec: { fr: 10.13, en: 9.81, ar: 14.81 },
    label: {
      fr: '1. Modèle Excel',
      en: '1. Excel Template',
      ar: '1. قالب إكسل',
    },
    narration: {
      fr: 'Étape 1 : Importez votre fichier Excel modèle. L’application lit vos feuilles, la liste des élèves et vos formules existantes sans rien modifier.',
      en: 'Step 1: Import your Excel template file. The app reads your sheets, student list, and existing formulas without altering them.',
      ar: 'الخطوة الأولى: استورد ملف إكسل الرسمي الخاص بك. يتعرف التطبيق على الأقسام وقائمة التلاميذ والصيغ الحسابية دون أي تعديل عليها.',
    },
  },
  {
    id: 'step2',
    startSec: { fr: 21.67, en: 21.24, ar: 30.99 },
    label: {
      fr: '2. Photo & OCR',
      en: '2. Photo & OCR',
      ar: '2. التصوير والقراءة',
    },
    narration: {
      fr: 'Étape 2 : Prenez une photo ou importez votre relevé manuscrit. Choisissez le barème sur 10, 20 ou 40, puis lancez l’analyse automatique.',
      en: 'Step 2: Take a photo or upload your handwritten grade sheet. Select the grading scale and start the automatic OCR scan.',
      ar: 'الخطوة الثانية: صوّر كشف النقط الورقي أو استورده من جهازك. اختر سلم التنقيط المناسب على 10 أو 20 أو 40، ثم ابدأ التحليل التلقائي.',
    },
  },
  {
    id: 'step3',
    startSec: { fr: 33.81, en: 32.39, ar: 48.77 },
    label: {
      fr: '3. Vérification',
      en: '3. Verify',
      ar: '3. المراجعة',
    },
    narration: {
      fr: 'Étape 3 : Vérifiez le tableau face à la photo d’origine. Les notes incertaines sont mises en évidence pour vous permettre de les corriger en un clic.',
      en: 'Step 3: Review the table side by side with the original photo. Uncertain scores are highlighted so you can fix them in one click.',
      ar: 'الخطوة الثالثة: راجع الجدول مقارنة بالصورة الأصلية. تظهر النقط غير المؤكدة بلون مميز لتتمكن من تصحيحها بنقرة واحدة.',
    },
  },
  {
    id: 'step4',
    startSec: { fr: 45.11, en: 43.44, ar: 64.98 },
    label: {
      fr: '4. Export Excel',
      en: '4. Export Excel',
      ar: '4. التصدير لإكسل',
    },
    narration: {
      fr: 'Étape 4 : Exportez vers votre fichier Excel. Les notes sont injectées par correspondance des noms, tout en conservant vos moyennes et formules.',
      en: 'Step 4: Export back into your Excel workbook. Grades are injected by matching student names while keeping all averages and formulas intact.',
      ar: 'الخطوة الرابعة: صدّر النتائج إلى ملف إكسل. يتم إدراج النقط تلقائياً حسب اسم كل تلميذ مع الحفاظ على جميع المعدلات والصيغ.',
    },
  },
  {
    id: 'step5',
    startSec: { fr: 56.51, en: 55.41, ar: 81.11 },
    label: {
      fr: '5. Historique',
      en: '5. History',
      ar: '5. السجل',
    },
    narration: {
      fr: 'Étape 5 : Retrouvez tous vos relevés dans l’Historique. Chaque analyse est sauvegardée automatiquement pour la rouvrir ou la réexporter à tout moment.',
      en: 'Step 5: Find all your scans in History. Every sheet is saved automatically so you can reopen or re-export anytime.',
      ar: 'الخطوة الخامسة: اعثر على جميع كشوفك في السجل. يتم حفظ كل كشف تلقائياً لإعادة فتحه أو تعديله أو تصديره في أي وقت.',
    },
  },
  {
    id: 'outro',
    startSec: { fr: 67.77, en: 66.01, ar: 97.21 },
    label: {
      fr: 'Conclusion',
      en: 'Summary',
      ar: 'الختام',
    },
    narration: {
      fr: 'Vous êtes prêt ! Ouvrez l’onglet Capture ou Modèle Excel pour numériser votre premier relevé.',
      en: 'You are ready! Open the Capture or Excel Template tab to scan your first grade sheet.',
      ar: 'أنت جاهز الآن! افتح تبويب التصوير أو قالب إكسل لمسح أول كشف نقط.',
    },
  },
];

export const GuideVideoModal: React.FC<GuideVideoModalProps> = ({
  isOpen,
  lang,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>('intro');
  const [isPlaying, setIsPlaying] = useState(false);

  const isAr = lang === 'ar';
  const videoAsset = VIDEO_SOURCES[lang];

  const findChapterForTime = useCallback(
    (timeSec: number): VideoChapter => {
      let matched = VIDEO_CHAPTERS[0];
      for (const ch of VIDEO_CHAPTERS) {
        if (timeSec + 0.15 >= ch.startSec[lang]) {
          matched = ch;
        }
      }
      return matched;
    },
    [lang]
  );

  useEffect(() => {
    setActiveChapterId('intro');
    setIsPlaying(false);
  }, [lang]);

  useEffect(() => {
    if (!isOpen) {
      setIsPlaying(false);
      setActiveChapterId('intro');
      return;
    }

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

  const activeChapter =
    VIDEO_CHAPTERS.find((c) => c.id === activeChapterId) ?? VIDEO_CHAPTERS[0];

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const chapter = findChapterForTime(el.currentTime);
    setActiveChapterId(chapter.id);
  };

  const handleSeekToChapter = (chapter: VideoChapter) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = chapter.startSec[lang];
    setActiveChapterId(chapter.id);
    if (el.paused) {
      void el.play().catch(() => undefined);
    }
  };

  const titleText = isAr
    ? 'فيديو شرح استخدام التطبيق (بالعربية صوتاً وصورة)'
    : lang === 'en'
    ? 'Video User Guide (English audio & captions)'
    : 'Vidéo guide d’utilisation (français, audio et texte)';

  const subtitleText = isAr
    ? 'فيديو توضيحي كامل باللغة العربية مع الشرح الصوتي المدمج.'
    : lang === 'en'
    ? 'Complete 1m14s walkthrough with integrated English voiceover and captions.'
    : 'Vidéo tutorielle complète (1 min 15) avec texte et voix d’explication en français intégrés.';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-video-modal-title"
      onClick={onClose}
    >
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="w-full max-w-3xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="guide-video-modal-title"
              className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate"
            >
              {titleText}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitleText}
            </p>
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

        <div className="p-4 sm:p-5 space-y-4">
          <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 aspect-video">
            <video
              key={videoAsset.src}
              ref={videoRef}
              src={videoAsset.src}
              controls
              playsInline
              preload="metadata"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={handleTimeUpdate}
              onSeeked={handleTimeUpdate}
              className="w-full h-full object-contain bg-slate-950"
            />
          </div>

          {/* Synchronized Caption / Narration Strip */}
          <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 px-4 py-3 flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                {activeChapter.label[lang]}
              </div>
              <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {activeChapter.narration[lang]}
              </p>
            </div>

            {!isPlaying && (
              <button
                type="button"
                onClick={() => {
                  const el = videoRef.current;
                  if (el) void el.play().catch(() => undefined);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAr ? 'تشغيل' : lang === 'en' ? 'Play' : 'Lire'}</span>
              </button>
            )}
          </div>

          {/* Chapter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {VIDEO_CHAPTERS.map((chapter) => {
              const active = chapter.id === activeChapterId;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => handleSeekToChapter(chapter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                    active
                      ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {chapter.label[lang]}
                </button>
              );
            })}
          </div>

          {/* Controls Footer */}
          <div className="flex items-center justify-between gap-3 flex-wrap pt-1 border-t border-slate-200 dark:border-slate-800">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? 'الشرح الصوتي والنصي باللغة العربية مدمج في الفيديو'
                  : lang === 'en'
                  ? 'English voiceover and captions built into the video'
                  : 'Voix d’explication et texte en français intégrés à la vidéo'}
              </span>
            </span>

            <a
              href={videoAsset.src}
              download={videoAsset.downloadName}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Download className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>
                {isAr
                  ? 'تحميل الفيديو (.mp4)'
                  : lang === 'en'
                  ? 'Download video (.mp4)'
                  : 'Télécharger la vidéo (.mp4)'}
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
