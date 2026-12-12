import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Play, Sparkles, Volume2 } from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';

interface PromoVideoPlayerProps {
  initialLang: Lang;
}

interface PromoScene {
  id: string;
  startSec: Record<Lang, number>;
  label: Record<Lang, string>;
  narration: Record<Lang, string>;
}

export const PROMO_VIDEO_SOURCES: Record<
  Lang,
  { src: string; downloadName: string; badge: string; durationLabel: string }
> = {
  fr: {
    src: '/assets/video/publicite-fr.mp4',
    downloadName: 'SmartReleveScan-Publicite-FR.mp4',
    badge: 'Français (FR)',
    durationLabel: '0:47',
  },
  en: {
    src: '/assets/video/publicite-en.mp4',
    downloadName: 'SmartReleveScan-Promo-EN.mp4',
    badge: 'English (EN)',
    durationLabel: '0:49',
  },
  ar: {
    src: '/assets/video/publicite-ar.mp4',
    downloadName: 'SmartReleveScan-Publicite-AR.mp4',
    badge: 'العربية (AR)',
    durationLabel: '1:13',
  },
};

const PROMO_SCENES: PromoScene[] = [
  {
    id: 'hook',
    startSec: { fr: 0, en: 0, ar: 0 },
    label: {
      fr: '1. Accroche',
      en: '1. Hook',
      ar: '1. المقدمة',
    },
    narration: {
      fr: 'Fatigué de saisir des dizaines de relevés de notes à la main ? Découvrez SmartRelevéScan, l’outil intelligent conçu pour les enseignants.',
      en: 'Tired of typing dozens of handwritten grade sheets by hand? Meet SmartRelevéScan, the smart digitization tool built for teachers.',
      ar: 'هل تعبت من إدخال عشرات كشوف النقط يدوياً في إكسل؟ اكتشف تطبيق ماسح النقط الذكي المصمم خصيصاً للأساتذة والمؤسسات التعليمية.',
    },
  },
  {
    id: 'scan',
    startSec: { fr: 9.83, en: 10.5, ar: 14.67 },
    label: {
      fr: '2. Scan Photo',
      en: '2. Instant Scan',
      ar: '2. المسح الذكي',
    },
    narration: {
      fr: 'Prenez simplement une photo de votre feuille manuscrite. En quelques secondes, l’intelligence artificielle lit chaque nom et chaque note avec précision.',
      en: 'Simply snap a photo of your handwritten sheet. In seconds, smart OCR reads every student name and grade with high accuracy.',
      ar: 'صوّر فقط كشف النقط الورقي بهاتفك. خلال ثوانٍ، يقرأ الذكاء الاصطناعي أسماء التلاميذ ونقاطهم المكتوبة بخط اليد بدقة عالية.',
    },
  },
  {
    id: 'verify',
    startSec: { fr: 20.43, en: 20.67, ar: 30.17 },
    label: {
      fr: '3. Contrôle',
      en: '3. Check',
      ar: '3. المراجعة',
    },
    narration: {
      fr: 'Vérifiez et ajustez en un coup d’œil face à la photo zoomable. Les notes douteuses sont signalées automatiquement pour zéro erreur.',
      en: 'Review and adjust everything side by side with the zoomable photo. Uncertain grades are flagged automatically for zero mistakes.',
      ar: 'راجع النتائج مباشرة بجانب الصورة المكبّرة. يتم تمييز النقط غير المؤكدة تلقائياً لتصحيحها بضغطة واحدة دون أي أخطاء.',
    },
  },
  {
    id: 'excel',
    startSec: { fr: 29.93, en: 30.57, ar: 45.54 },
    label: {
      fr: '4. Export Excel',
      en: '4. Excel Export',
      ar: '4. تصدير إكسل',
    },
    narration: {
      fr: 'Exportez directement vers votre modèle Excel officiel. Toutes vos moyennes, classements et formules restent intactes.',
      en: 'Export directly into your official Excel workbook. All your averages, rankings, and formulas stay completely intact.',
      ar: 'صدّر النقط مباشرة إلى ملف إكسل الرسمي الخاص بك، مع الحفاظ التام على جميع المعدلات والصيغ الحسابية والتنسيق.',
    },
  },
  {
    id: 'cta',
    startSec: { fr: 38.43, en: 40.7, ar: 59.21 },
    label: {
      fr: '5. Action',
      en: '5. Activate',
      ar: '5. التفعيل',
    },
    narration: {
      fr: 'Gagnez des heures à chaque trimestre. Activez SmartRelevéScan dès aujourd’hui et passez du papier à Excel en un clic !',
      en: 'Save hours every single term. Activate SmartRelevéScan today and turn paper grade sheets into Excel in one click!',
      ar: 'وفّر ساعات طويلة في كل فصل دراسي. فعّل تطبيق ماسح النقط الذكي اليوم وحوّل أوراق النقط إلى إكسل بنقرة واحدة.',
    },
  },
];

export const PromoVideoPlayer: React.FC<PromoVideoPlayerProps> = ({
  initialLang,
}) => {
  const [videoLang, setVideoLang] = useState<Lang>(initialLang);
  const [activeSceneId, setActiveSceneId] = useState<string>('hook');
  const [isPlaying, setIsPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setVideoLang(initialLang);
  }, [initialLang]);

  useEffect(() => {
    setActiveSceneId('hook');
    setIsPlaying(false);
  }, [videoLang]);

  const isAr = videoLang === 'ar';
  const asset = PROMO_VIDEO_SOURCES[videoLang];

  const findSceneForTime = useCallback(
    (timeSec: number): PromoScene => {
      let matched = PROMO_SCENES[0];
      for (const sc of PROMO_SCENES) {
        if (timeSec + 0.15 >= sc.startSec[videoLang]) {
          matched = sc;
        }
      }
      return matched;
    },
    [videoLang]
  );

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    setActiveSceneId(findSceneForTime(el.currentTime).id);
  };

  const handleSeekToScene = (scene: PromoScene) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = scene.startSec[videoLang];
    setActiveSceneId(scene.id);
    if (el.paused) {
      void el.play().catch(() => undefined);
    }
  };

  const activeScene =
    PROMO_SCENES.find((s) => s.id === activeSceneId) ?? PROMO_SCENES[0];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex flex-col gap-4 p-4 sm:p-5 overflow-y-auto flex-1 bg-white dark:bg-slate-900"
    >
      {/* Language switcher bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles
            className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isAr
              ? 'اختر لغة الفيديو الترويجي (بالصوت والكتابة):'
              : videoLang === 'en'
              ? 'Choose promotional video language (audio + visuals):'
              : 'Choisissez la langue de la vidéo publicitaire (voix + texte) :'}
          </span>
        </div>

        <div
          role="group"
          aria-label="Langue de la vidéo publicitaire"
          className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1"
        >
          {(['fr', 'en', 'ar'] as Lang[]).map((code) => {
            const selected = videoLang === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setVideoLang(code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'bg-emerald-700 text-white shadow-xs dark:bg-emerald-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {PROMO_VIDEO_SOURCES[code].badge}
              </button>
            );
          })}
        </div>
      </div>

      {/* Video Player */}
      <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800 aspect-video max-h-[52vh] w-full mx-auto">
        <video
          key={asset.src}
          ref={videoRef}
          src={asset.src}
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

      {/* Synchronized Voiceover Caption Strip */}
      <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 px-4 py-3 flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
            {activeScene.label[videoLang]}
          </div>
          <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            {activeScene.narration[videoLang]}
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
            <span>
              {isAr ? 'تشغيل' : videoLang === 'en' ? 'Play' : 'Lire'}
            </span>
          </button>
        )}
      </div>

      {/* Scene Timeline Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {PROMO_SCENES.map((scene) => {
          const active = scene.id === activeSceneId;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => handleSeekToScene(scene)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                active
                  ? 'bg-emerald-700 text-white border-emerald-700 dark:bg-emerald-600 dark:border-emerald-600'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {scene.label[videoLang]}
            </button>
          );
        })}
      </div>

      {/* Footer / All-3-Language Downloads */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'التعليق الصوتي والموسيقى والنص بالعربية مدمجة بالكامل'
              : videoLang === 'en'
              ? 'Voiceover, music, and on-screen copy built into the video'
              : 'Voix off, musique et textes promotionnels intégrés à la vidéo'}
          </span>
        </span>

        <div className="flex flex-wrap items-center gap-2">
          {(['fr', 'en', 'ar'] as Lang[]).map((code) => {
            const item = PROMO_VIDEO_SOURCES[code];
            const isCurrent = code === videoLang;
            return (
              <a
                key={code}
                href={item.src}
                download={item.downloadName}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  isCurrent
                    ? 'border-emerald-700 bg-emerald-700 hover:bg-emerald-800 text-white dark:border-emerald-600 dark:bg-emerald-600'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {code.toUpperCase()} (.mp4 · {item.durationLabel})
                </span>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
};
