import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  ChevronDown,
  FileSpreadsheet,
  Globe,
  History,
  KeyRound,
  LogOut,
  Moon,
  Sun,
  Table2,
} from 'lucide-react';
import { TRANSLATIONS, type Lang } from '../i18n/translations.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';

export type ActiveTab =
  | 'capture'
  | 'tableau'
  | 'historique'
  | 'injection'
  | 'guide';

interface TopBarProps {
  lang: Lang;
  onChangeLang: (lang: Lang) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  hasData: boolean;
  hasTemplate: boolean;
  studentCount: number;
  historyCount: number;
  onGoToInjection: () => void;
  onGoToCapture: () => void;
  onOpenVendorConsole?: () => void;
  licenseLabel?: string | null;
  licenseMasked?: string | null;
  onDisconnectLicense?: () => void | Promise<void>;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  onChangeLang,
  theme,
  onToggleTheme,
  activeTab,
  onSelectTab,
  hasData,
  hasTemplate,
  studentCount,
  historyCount,
  onGoToInjection,
  onGoToCapture,
  onOpenVendorConsole,
  licenseLabel,
  licenseMasked,
  onDisconnectLicense,
}) => {
  const t = TRANSLATIONS[lang];
  const isDark = theme === 'dark';
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleBrandClick = () => {
    onSelectTab(hasData ? 'tableau' : 'capture');
    if (!onOpenVendorConsole) return;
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

  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangDropdownOpen(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    mobileLabel: string;
    disabled?: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'capture', label: t.nav.capture, mobileLabel: t.mobileNav.capture, icon: Camera },
    {
      id: 'tableau',
      label: hasData ? `${t.nav.table} (${studentCount})` : t.nav.table,
      mobileLabel: hasData ? `${t.mobileNav.table} (${studentCount})` : t.mobileNav.table,
      icon: Table2,
    },
    {
      id: 'historique',
      label: historyCount > 0 ? `${t.nav.history} (${historyCount})` : t.nav.history,
      mobileLabel: t.mobileNav.history,
      icon: History,
    },
    {
      id: 'injection',
      label: hasTemplate ? t.nav.excelReady : t.nav.excelEmpty,
      mobileLabel: t.mobileNav.excel,
      icon: FileSpreadsheet,
    },
    { id: 'guide', label: t.nav.guide, mobileLabel: t.mobileNav.guide, icon: BookOpen },
  ];

  return (
    <>
      <header className="relative md:sticky md:top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div
          aria-hidden="true"
          className="h-[3px] w-full bg-gradient-to-r from-emerald-700 via-teal-500 to-emerald-600"
        />
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand icon + wordmark */}
          <button
            type="button"
            onClick={handleBrandClick}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700"
          >
            <img
              src="/src/assets/images/smartrelevescan_algeria_icon_1796305751319.jpg"
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover shrink-0 border border-emerald-900/15 dark:border-emerald-400/30 shadow-xs"
            />
            <span>{t.brand}</span>
          </button>

          {/* Zone 2: Desktop single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-6" aria-label="Navigation principale">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.disabled}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-700 ${
                    isActive
                      ? 'text-emerald-800 dark:text-emerald-300 font-semibold'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-0.5 bg-emerald-700 dark:bg-emerald-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme toggle + language switch + user session + primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? t.nav.themeToggleLight : t.nav.themeToggleDark}
              title={isDark ? t.nav.themeToggleLight : t.nav.themeToggleDark}
              aria-pressed={isDark}
              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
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
                className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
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

            <PWAInstallButton lang={lang} />

            {licenseLabel && onDisconnectLicense && (
              <div className="relative" ref={userDropdownRef}>
                <button
                  type="button"
                  onClick={() => setUserDropdownOpen((prev) => !prev)}
                  aria-label={licenseLabel}
                  title={licenseLabel}
                  aria-haspopup="true"
                  aria-expanded={userDropdownOpen}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="hidden lg:inline max-w-[130px] truncate">
                    {licenseLabel}
                  </span>
                </button>

                {userDropdownOpen && (
                  <div
                    role="menu"
                    className="absolute end-0 top-full mt-1.5 w-60 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xl py-2 z-50 text-xs"
                  >
                    <div className="px-3 pb-2 mb-1.5 border-b border-slate-200 dark:border-slate-700">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {licenseLabel}
                      </div>
                      {licenseMasked && (
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {licenseMasked}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserDropdownOpen(false);
                        void onDisconnectLicense();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-start text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 font-medium cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'ar'
                          ? 'تغيير الترخيص'
                          : lang === 'en'
                          ? 'Switch license'
                          : 'Changer de licence'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {hasData ? (
              <button
                type="button"
                onClick={onGoToInjection}
                className="hidden xl:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.nav.pasteInExcel}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToCapture}
                className="hidden xl:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                <span>{t.nav.importPhoto}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Thumb Tab Bar (strictly < 15% mobile viewport height) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)]"
        aria-label="Navigation mobile"
      >
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={item.disabled}
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400 active:text-slate-900 dark:active:text-slate-100'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-medium mt-1 truncate max-w-full px-1">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
