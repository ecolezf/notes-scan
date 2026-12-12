import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Loader2,
  Megaphone,
  Moon,
  PlayCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sun,
} from 'lucide-react';
import type { Lang } from '../i18n/translations.ts';
import type {
  DeviceLicenseSession,
  LicenseOrder,
  LicenseOrderStatus,
  LicenseValidityHint,
} from '../types/license.ts';
import { GuideVideoModal } from './GuideVideoModal.tsx';
import { PromoVideoModal } from './PromoVideoModal.tsx';
import {
  activateLicenseKey,
  checkLicenseStatus,
  getDeviceLabel,
  getOrCreateDeviceId,
  submitLicenseOrder,
} from '../utils/licenseClient.ts';

interface LicenseGateProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  prefilledKey: string;
  onPrefilledKeyChange: (val: string) => void;
  onActivated: (session: DeviceLicenseSession) => void;
  onOpenVendorConsole: () => void;
}

export const LicenseGate: React.FC<LicenseGateProps> = ({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  prefilledKey,
  onPrefilledKeyChange,
  onActivated,
  onOpenVendorConsole,
}) => {
  const isAr = lang === 'ar';
  const isEn = lang === 'en';
  const isDark = theme === 'dark';
  const deviceId = getOrCreateDeviceId();
  const deviceLabel = getDeviceLabel();

  const [mode, setMode] = useState<'activate' | 'order'>(prefilledKey ? 'activate' : 'order');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedDeviceId, setCopiedDeviceId] = useState(false);

  const [orderName, setOrderName] = useState('');
  const [orderContact, setOrderContact] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submittedOrder, setSubmittedOrder] = useState<LicenseOrder | null>(null);
  const [latestOrderStatus, setLatestOrderStatus] = useState<LicenseOrderStatus | null>(null);
  const [licenseValidityInfo, setLicenseValidityInfo] = useState<LicenseValidityHint | null>(null);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isPromoVideoModalOpen, setIsPromoVideoModalOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  const [isCheckingNow, setIsCheckingNow] = useState(false);

  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);
  const onActivatedRef = useRef(onActivated);
  onActivatedRef.current = onActivated;

  const pollActivationStatus = useCallback(async (manual = false) => {
    if (manual) setIsCheckingNow(true);
    try {
      const session = await checkLicenseStatus();
      if (session.activated) {
        onActivatedRef.current(session);
        return true;
      }
      if (session.latestOrderStatus !== undefined) {
        setLatestOrderStatus(session.latestOrderStatus ?? null);
      }
      if (session.licenseValidityInfo !== undefined) {
        setLicenseValidityInfo(session.licenseValidityInfo ?? null);
      }
    } catch {
      // ignore transient network errors during background polling
    } finally {
      if (manual) setIsCheckingNow(false);
    }
    return false;
  }, []);

  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      if (!active || document.hidden) return;
      await pollActivationStatus(false);
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 4500);
    const handleVisibility = () => {
      if (!document.hidden) {
        void runCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [pollActivationStatus]);

  const handleSecretLogoTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onOpenVendorConsole();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 2500);
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!prefilledKey.trim()) {
      setError(
        isAr ? 'يرجى إدخال مفتاح الترخيص.' : 'Veuillez saisir votre clé de licence.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await activateLicenseKey(prefilledKey);
      onActivated(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'فشل تفعيل المفتاح.'
          : 'Impossible d’activer cette clé.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (orderName.trim().length < 2) {
      setError(
        isAr
          ? 'يرجى إدخال الاسم واللقب.'
          : isEn
          ? 'Please enter your first and last name.'
          : 'Veuillez saisir votre nom et prénom.'
      );
      return;
    }
    if (orderContact.trim().length < 4) {
      setError(
        isAr
          ? 'يرجى إدخال رقم الهاتف / واتساب أو البريد الإلكتروني.'
          : 'Veuillez saisir votre téléphone, WhatsApp ou email.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const order = await submitLicenseOrder({
        customerName: orderName,
        contact: orderContact,
        requestedDevices: 1,
        notes: orderNotes,
      });
      setSubmittedOrder(order);
      setLatestOrderStatus('pending');
      setOrderName('');
      setOrderContact('');
      setOrderNotes('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر إرسال الطلب حالياً.'
          : 'Impossible d’envoyer la demande.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyDeviceId = async () => {
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopiedDeviceId(true);
      setTimeout(() => setCopiedDeviceId(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors"
    >
      <div
        aria-hidden="true"
        className="sticky top-0 z-50 h-[3px] w-full bg-gradient-to-r from-emerald-700 via-teal-500 to-emerald-600"
      />
      <header className="sticky top-[3px] z-40 px-4 sm:px-6 h-16 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div
          onClick={handleSecretLogoTap}
          className="flex items-center gap-2.5 font-bold text-lg tracking-tight select-none"
        >
          <img
            src="/src/assets/images/smartrelevescan_algeria_icon_1796305751319.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover border border-emerald-900/15 dark:border-emerald-400/30"
          />
          <span>{isAr ? 'ماسح النقط الذكي' : 'SmartRelevéScan'}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Theme"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
          </button>

          <div className="relative" ref={langDropdownRef}>
            <button
              type="button"
              onClick={() => setLangDropdownOpen((prev) => !prev)}
              aria-label="Langue / Language / اللغة"
              title="Langue / Language / اللغة"
              className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              aria-haspopup="true"
              aria-expanded={langDropdownOpen}
            >
              <Globe className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="uppercase">{lang}</span>
              <ChevronDown className="w-3 h-3 opacity-60" aria-hidden="true" />
            </button>

            {langDropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onChangeLang('fr'); setLangDropdownOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer ${lang === 'fr' ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                >
                  <span>🇫🇷 Français</span>
                  {lang === 'fr' && <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onChangeLang('en'); setLangDropdownOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer ${lang === 'en' ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                >
                  <span>🇬🇧 English</span>
                  {lang === 'en' && <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { onChangeLang('ar'); setLangDropdownOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700/70 text-slate-700 dark:text-slate-200 cursor-pointer ${lang === 'ar' ? 'font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30' : ''}`}
                >
                  <span>🇩🇿 العربية</span>
                  {lang === 'ar' && <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === 'order'
                ? isAr
                  ? 'طلب ترخيص ماسح النقط الذكي'
                  : isEn
                  ? 'Order your license'
                  : 'Commander votre licence'
                : isAr
                ? 'تفعيل التطبيق'
                : isEn
                ? 'Activate your license'
                : 'Activation de votre licence'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {mode === 'order'
                ? isAr
                  ? 'املأ الاستمارة لإرسال طلبك مع معرّف جهازك تلقائياً إلى البائع.'
                  : isEn
                  ? 'Complete this form to send your request with your device identifier automatically.'
                  : 'Remplissez ce formulaire pour envoyer votre demande avec l’identifiant de votre appareil automatiquement.'
                : isAr
                ? 'أدخل مفتاح التفعيل الخاص بك لتشغيل ماسح النقط الذكي على هذا الجهاز.'
                : isEn
                ? 'Enter your license key to activate SmartRelevéScan on this device.'
                : 'Saisissez votre clé de licence pour activer SmartRelevéScan sur cet appareil.'}
            </p>
          </div>

          {/* Segmented Mode Switch */}
          <div
            role="tablist"
            className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'order'}
              onClick={() => {
                setMode('order');
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mode === 'order'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'طلب ترخيص' : isEn ? 'Order' : 'Commander'}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'activate'}
              onClick={() => {
                setMode('activate');
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                mode === 'activate'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isAr ? 'لدي مفتاح تفعيل' : isEn ? 'Activate key' : 'Activer une clé'}</span>
            </button>
          </div>

          {/* Device ID card */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {isAr
                    ? `معرّف متصفحك وجهازك (يُرسل تلقائياً · ${deviceLabel})`
                    : `Votre navigateur & appareil (${deviceLabel})`}
                </div>
                <code className="block text-xs font-mono text-slate-800 dark:text-slate-200 truncate">
                  {deviceId}
                </code>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyDeviceId}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              {copiedDeviceId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copiedDeviceId ? (isAr ? 'تم' : 'Copié') : isAr ? 'نسخ' : 'Copier'}</span>
            </button>
          </div>

          {licenseValidityInfo && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
              {licenseValidityInfo.status === 'not_started' && licenseValidityInfo.validFrom
                ? isAr
                  ? `تم إعداد ترخيصك وهو مجدول ليبدأ العمل تلقائياً من ${new Date(licenseValidityInfo.validFrom).toLocaleDateString('ar-DZ')}${licenseValidityInfo.expiresAt ? ` إلى ${new Date(licenseValidityInfo.expiresAt).toLocaleDateString('ar-DZ')}` : ''}.`
                  : isEn
                  ? `Your license is ready and scheduled to activate automatically from ${new Date(licenseValidityInfo.validFrom).toLocaleDateString('en-GB')}${licenseValidityInfo.expiresAt ? ` to ${new Date(licenseValidityInfo.expiresAt).toLocaleDateString('en-GB')}` : ''}.`
                  : `Votre licence est prête et s’ouvrira automatiquement à partir du ${new Date(licenseValidityInfo.validFrom).toLocaleDateString('fr-FR')}${licenseValidityInfo.expiresAt ? ` jusqu’au ${new Date(licenseValidityInfo.expiresAt).toLocaleDateString('fr-FR')}` : ''}.`
                : licenseValidityInfo.expiresAt
                ? isAr
                  ? `انتهت صلاحية اشتراكك في ${new Date(licenseValidityInfo.expiresAt).toLocaleDateString('ar-DZ')}. يرجى التواصل مع البائع للتجديد.`
                  : isEn
                  ? `Your subscription expired on ${new Date(licenseValidityInfo.expiresAt).toLocaleDateString('en-GB')}. Please contact the vendor to renew.`
                  : `Votre abonnement a expiré le ${new Date(licenseValidityInfo.expiresAt).toLocaleDateString('fr-FR')}. Contactez le vendeur pour le renouveler.`
                : null}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {mode === 'order' ? (
            submittedOrder ? (
              latestOrderStatus === 'rejected' ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-5 text-center space-y-3">
                  <h2 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                    {isAr ? 'تم رفض الطلب الأخير' : 'Demande non retenue'}
                  </h2>
                  <p className="text-xs text-amber-800/90 dark:text-amber-300 leading-relaxed">
                    {isAr
                      ? 'تم رفض طلبك من طرف البائع. يرجى التواصل معه أو إرسال طلب جديد.'
                      : 'Votre demande n’a pas été validée par le vendeur. Contactez-le ou envoyez une nouvelle demande.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedOrder(null);
                      setLatestOrderStatus(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {isAr ? 'إرسال طلب جديد' : 'Envoyer une nouvelle demande'}
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/30 p-5 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      {isAr ? 'تم إرسال طلبك بنجاح!' : 'Demande envoyée avec succès !'}
                    </h2>
                    <p className="text-xs text-emerald-800/90 dark:text-emerald-300 leading-relaxed">
                      {isAr
                        ? 'تم إرسال معرّف متصفحك تلقائياً إلى البائع. بمجرد قيام البائع بتفعيل الطلب، سيفتح التطبيق تلقائياً على هذا المتصفح.'
                        : 'L’identifiant de votre navigateur a été transmis automatiquement au vendeur. Dès qu’il valide votre licence, l’application s’ouvrira automatiquement sur ce navigateur.'}
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/90 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'في انتظار التفعيل التلقائي من البائع...'
                        : 'En attente de validation — activation automatique...'}
                    </span>
                  </div>

                  <div className="text-[11px] font-mono px-2.5 py-1 rounded bg-white/80 dark:bg-slate-900/70 border border-emerald-200 dark:border-emerald-800 text-slate-700 dark:text-slate-300 block w-fit mx-auto">
                    {isAr ? 'المرجع:' : 'Référence :'} {submittedOrder.id}
                  </div>

                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      type="button"
                      disabled={isCheckingNow}
                      onClick={() => void pollActivationStatus(true)}
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isCheckingNow ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>
                        {isCheckingNow
                          ? isAr ? 'جارٍ التحقق...' : 'Vérification...'
                          : isAr ? 'التحقق من التفعيل الآن' : 'Vérifier l’activation maintenant'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('activate')}
                      className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {isAr ? 'أو إدخال مفتاح يدوياً' : 'Ou saisir une clé manuellement'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubmittedOrder(null)}
                      className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
                    >
                      {isAr ? 'إرسال طلب جديد' : 'Envoyer une autre demande'}
                    </button>
                  </div>
                </div>
              )
            ) : (
              <div className="space-y-3.5">
                {latestOrderStatus === 'pending' && (
                  <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/80 dark:bg-teal-950/40 p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Clock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <span className="text-xs text-teal-900 dark:text-teal-200 leading-snug">
                        {isAr
                          ? 'لديك طلب قيد الانتظار — سيُفتح التطبيق تلقائياً فور التفعيل.'
                          : 'Demande en attente — l’application s’ouvrira automatiquement dès validation.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isCheckingNow}
                      onClick={() => void pollActivationStatus(true)}
                      className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-700 text-[11px] font-semibold text-teal-700 dark:text-teal-300 shrink-0 cursor-pointer"
                    >
                      {isCheckingNow ? '...' : isAr ? 'تحديث' : 'Vérifier'}
                    </button>
                  </div>
                )}
              <form onSubmit={handleOrderSubmit} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="order-name-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {isAr ? 'الاسم واللقب *' : isEn ? 'First & Last Name *' : 'Nom et Prénom *'}
                  </label>
                  <input
                    id="order-name-input"
                    type="text"
                    required
                    value={orderName}
                    onChange={(e) => setOrderName(e.target.value)}
                    placeholder={
                      isAr
                        ? 'مثال: أحمد بن علي'
                        : isEn
                        ? 'e.g. Karim Benali'
                        : 'Ex : Karim Benali'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="order-contact-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {isAr ? 'رقم الهاتف / واتساب أو البريد الإلكتروني *' : 'Téléphone / WhatsApp ou Email *'}
                  </label>
                  <input
                    id="order-contact-input"
                    type="text"
                    required
                    value={orderContact}
                    onChange={(e) => setOrderContact(e.target.value)}
                    placeholder={isAr ? '0550 XX XX XX أو email@...' : '0550 XX XX XX ou email@...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-3 space-y-2 text-xs text-emerald-800 dark:text-emerald-300">
                  <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-200">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'هذه الرخصة صالحة لفصل دراسي واحد فقط مقابل 1000 دج'
                        : isEn
                        ? 'This license is valid for 1 trimester only for 1,000 DA'
                        : 'Cette licence est valable uniquement pour un trimestre pour 1 000 DA'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                    <Globe className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {isAr
                        ? 'الرخصة صالحة لمتصفح واحد فقط (تُربط تلقائياً بهذا المتصفح).'
                        : isEn
                        ? 'License is valid for 1 browser only (automatically bound to this browser).'
                        : 'Licence valable pour 1 seul navigateur (liée automatiquement à ce navigateur).'}
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-700/90 dark:text-emerald-400/90 leading-normal ps-5 border-t border-emerald-200/60 dark:border-emerald-800/40 pt-1.5">
                    {isAr
                      ? 'تنبيه: الرخصة تُحفظ داخل هذا المتصفح بالتحديد. فتح التطبيق من متصفح آخر أو في نافذة تصفح متخفٍ سيتطلب تفعيلاً جديداً.'
                      : isEn
                      ? 'Important: The license is stored inside this specific browser. Opening the app in another browser or incognito window will require re-activation.'
                      : 'Important : La licence est enregistrée sur ce navigateur précis. Ouvrir l’application dans un autre navigateur ou en navigation privée demandera une nouvelle activation.'}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="order-notes-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {isAr ? 'ملاحظة إضافية (اختياري)' : 'Remarque (optionnel)'}
                  </label>
                  <input
                    id="order-notes-input"
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder={isAr ? 'أي تفاصيل أخرى...' : 'Précision éventuelle...'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isSubmitting
                      ? isAr ? 'جارٍ الإرسال...' : 'Envoi en cours...'
                      : isAr ? 'إرسال الطلب إلى البائع' : 'Envoyer la commande au vendeur'}
                  </span>
                </button>
              </form>
              </div>
            )
          ) : (
            <form onSubmit={handleActivateSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="license-key-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {isAr ? 'مفتاح الترخيص' : 'Clé de licence'}
                </label>
                <input
                  id="license-key-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={prefilledKey}
                  onChange={(e) => onPrefilledKeyChange(e.target.value.toUpperCase())}
                  placeholder="RSCAN-XXXX-XXXX-XXXX-XXXX"
                  className="w-full px-3.5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm tracking-wider text-center text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                {isSubmitting
                  ? isAr ? 'جارٍ التفعيل...' : 'Activation en cours...'
                  : isAr ? 'تفعيل على هذا الجهاز' : 'Activer cet appareil'}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setIsVideoModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? 'فيديو شرح التطبيق (بالصوت)'
                  : lang === 'en'
                  ? 'Watch Video Guide (audio)'
                  : 'Vidéo guide (avec son)'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsPromoVideoModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Megaphone className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <span>
                {isAr
                  ? 'فيديو إعلاني (3 لغات)'
                  : lang === 'en'
                  ? 'Promo Video (FR / EN / AR)'
                  : 'Vidéo publicitaire (3 langues)'}
              </span>
            </button>
          </div>
        </div>
      </main>

      <footer className="sticky bottom-0 z-30 py-4 px-6 text-center text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <p>© {new Date().getFullYear()} SmartRelevéScan — Tous droits réservés.</p>
      </footer>

      <GuideVideoModal
        isOpen={isVideoModalOpen}
        lang={lang}
        onClose={() => setIsVideoModalOpen(false)}
      />

      <PromoVideoModal
        isOpen={isPromoVideoModalOpen}
        lang={lang}
        onClose={() => setIsPromoVideoModalOpen(false)}
      />
    </div>
  );
};
