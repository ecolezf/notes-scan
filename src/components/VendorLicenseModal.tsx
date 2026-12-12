import React, { useEffect, useState } from 'react';
import {
  Ban,
  Calendar,
  Check,
  Copy,
  Inbox,
  KeyRound,
  Laptop,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import type { LicenseOrder, PublicLicenseInfo, VendorStatusResponse } from '../types/license.ts';
import type { Lang } from '../i18n/translations.ts';
import {
  approveVendorOrder,
  changeVendorPasscode,
  clearMemoryVendorToken,
  createVendorLicense,
  deleteVendorLicense,
  deleteVendorOrder,
  fetchVendorLicenses,
  fetchVendorOrders,
  getVendorStatus,
  hasVendorMemoryToken,
  loginVendor,
  rejectVendorOrder,
  setVendorLicenseStatus,
  resetVendorLicenseDevice,
  setupVendorPasscode,
  updateVendorLicenseValidity,
} from '../utils/licenseClient.ts';

function toStartOfDayIso(dateStr: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function toEndOfDayIso(dateStr: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function toDateInputValue(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatValidityRange(
  validFrom: string | null | undefined,
  expiresAt: string | null | undefined,
  isAr: boolean
): string | null {
  const locale = isAr ? 'ar-DZ' : 'fr-FR';
  const startLabel =
    validFrom && !Number.isNaN(Date.parse(validFrom))
      ? new Date(validFrom).toLocaleDateString(locale)
      : null;
  const endLabel =
    expiresAt && !Number.isNaN(Date.parse(expiresAt))
      ? new Date(expiresAt).toLocaleDateString(locale)
      : null;

  if (startLabel && endLabel) {
    return isAr ? `من ${startLabel} إلى ${endLabel}` : `Du ${startLabel} au ${endLabel}`;
  }
  if (startLabel) {
    return isAr ? `ابتداءً من ${startLabel}` : `À partir du ${startLabel}`;
  }
  if (endLabel) {
    return isAr ? `تنتهي في ${endLabel}` : `Valide jusqu’au ${endLabel}`;
  }
  return null;
}

interface VendorLicenseModalProps {
  isOpen: boolean;
  lang: Lang;
  onClose: () => void;
  onUseGeneratedKey?: (plainKey: string) => void;
  onLicenseMutated?: () => void;
}

export const VendorLicenseModal: React.FC<VendorLicenseModalProps> = ({
  isOpen,
  lang,
  onClose,
  onUseGeneratedKey,
  onLicenseMutated,
}) => {
  const isAr = lang === 'ar';
  const [vendorStatus, setVendorStatus] = useState<VendorStatusResponse | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(hasVendorMemoryToken());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');

  const [licenses, setLicenses] = useState<PublicLicenseInfo[]>([]);
  const [orders, setOrders] = useState<LicenseOrder[]>([]);
  const [activeTab, setActiveTab] = useState<'orders' | 'licenses'>('orders');
  const [customerName, setCustomerName] = useState('');
  const [deviceIdInput, setDeviceIdInput] = useState('');
  const [notes, setNotes] = useState('');
  const [validFromDate, setValidFromDate] = useState<string>('');
  const [expiresAtDate, setExpiresAtDate] = useState<string>('');
  const [orderDateRanges, setOrderDateRanges] = useState<
    Record<string, { validFromDate: string; expiresAtDate: string }>
  >({});
  const [editingValidityId, setEditingValidityId] = useState<string | null>(null);
  const [editValidFromDate, setEditValidFromDate] = useState<string>('');
  const [editExpiresAtDate, setEditExpiresAtDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState<string | null>(null);
  const [newlyGeneratedCustomer, setNewlyGeneratedCustomer] = useState<string | null>(null);
  const [copiedNewKey, setCopiedNewKey] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showChangePasscode, setShowChangePasscode] = useState(false);
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [isChangingPasscode, setIsChangingPasscode] = useState(false);
  const [changePasscodeSuccess, setChangePasscodeSuccess] = useState(false);

  const loadVendorData = async () => {
    const [list, orderList] = await Promise.all([fetchVendorLicenses(), fetchVendorOrders()]);
    setLicenses(list);
    setOrders(orderList);
    const hasPending = orderList.some((o) => o.status === 'pending');
    setActiveTab((prev) => (hasPending ? 'orders' : prev));
  };

  const loadStatusAndList = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const status = await getVendorStatus();
      setVendorStatus(status);
      if (hasVendorMemoryToken()) {
        try {
          await loadVendorData();
          setIsAuthenticated(true);
        } catch {
          setIsAuthenticated(false);
        }
      } else {
        setIsAuthenticated(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadStatusAndList();
    } else {
      setNewlyGeneratedKey(null);
      setNewlyGeneratedCustomer(null);
      setCopiedNewKey(false);
      setError(null);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setShowChangePasscode(false);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setChangePasscodeSuccess(false);
      setEditingValidityId(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleVendorSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (passcodeInput.length < 8) {
      setError(
        isAr
          ? 'يجب أن يتكون الرمز السري للبائع من 8 أحرف على الأقل.'
          : 'Le mot de passe vendeur doit contenir au moins 8 caractères.'
      );
      return;
    }
    if (passcodeInput !== confirmPasscodeInput) {
      setError(
        isAr ? 'كلمتا المرور غير متطابقتين.' : 'Les deux mots de passe ne correspondent pas.'
      );
      return;
    }

    setIsLoading(true);
    try {
      await setupVendorPasscode(passcodeInput);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setIsAuthenticated(true);
      await loadVendorData();
      setVendorStatus({ configured: true, setupRequired: false, envManaged: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVendorLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      await loginVendor(passcodeInput);
      setPasscodeInput('');
      setIsAuthenticated(true);
      await loadVendorData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (validFromDate && expiresAtDate && validFromDate > expiresAtDate) {
      setError(
        isAr
          ? 'يجب أن يكون تاريخ البداية قبل أو مساوياً لتاريخ النهاية.'
          : 'La date de début doit être antérieure ou égale à la date de fin.'
      );
      return;
    }

    setIsLoading(true);
    setNewlyGeneratedKey(null);
    setNewlyGeneratedCustomer(null);
    setCopiedNewKey(false);
    try {
      const created = await createVendorLicense({
        customerName: customerName.trim() || (isAr ? 'عميل' : 'Client'),
        notes: notes.trim(),
        validFrom: toStartOfDayIso(validFromDate),
        expiresAt: toEndOfDayIso(expiresAtDate),
        maxDevices: 1,
        ...(deviceIdInput.trim() ? { deviceId: deviceIdInput.trim() } : {}),
      });
      setLicenses((prev) => [created.license, ...prev]);
      setNewlyGeneratedKey(created.plainKey);
      setNewlyGeneratedCustomer(created.license.customerName);
      if (deviceIdInput.trim()) {
        onLicenseMutated?.();
      }
      setCustomerName('');
      setDeviceIdInput('');
      setNotes('');
      setValidFromDate('');
      setExpiresAtDate('');
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') {
        setIsAuthenticated(false);
      } else {
        setError(err instanceof Error ? err.message : 'Erreur');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyPlainKey = async () => {
    if (!newlyGeneratedKey) return;
    try {
      await navigator.clipboard.writeText(newlyGeneratedKey);
      setCopiedNewKey(true);
      setTimeout(() => setCopiedNewKey(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleResetDevice = async (id: string, deviceId?: string) => {
    setBusyId(id);
    setError(null);
    try {
      const updated = await resetVendorLicenseDevice(id, deviceId);
      setLicenses((prev) => prev.map((item) => (item.id === id ? updated : item)));
      onLicenseMutated?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleRevoke = async (item: PublicLicenseInfo) => {
    setBusyId(item.id);
    setError(null);
    try {
      const action = item.status === 'active' ? 'revoke' : 'reactivate';
      const updated = await setVendorLicenseStatus(item.id, action);
      setLicenses((prev) => prev.map((l) => (l.id === item.id ? updated : l)));
      onLicenseMutated?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setChangePasscodeSuccess(false);

    if (newPasscode.length < 8) {
      setError(
        isAr
          ? 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.'
          : 'Le nouveau mot de passe doit contenir au moins 8 caractères.'
      );
      return;
    }
    if (newPasscode !== confirmNewPasscode) {
      setError(
        isAr
          ? 'كلمتا المرور الجديدتان غير متطابقتين.'
          : 'Les deux nouveaux mots de passe ne correspondent pas.'
      );
      return;
    }

    setIsChangingPasscode(true);
    try {
      await changeVendorPasscode(currentPasscode, newPasscode);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setChangePasscodeSuccess(true);
      setShowChangePasscode(false);
      setTimeout(() => setChangePasscodeSuccess(false), 4000);
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') {
        setIsAuthenticated(false);
      } else {
        setError(err instanceof Error ? err.message : 'Erreur');
      }
    } finally {
      setIsChangingPasscode(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await deleteVendorLicense(id);
      setLicenses((prev) => prev.filter((l) => l.id !== id));
      onLicenseMutated?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveOrder = async (order: LicenseOrder) => {
    const range = orderDateRanges[order.id] || { validFromDate: '', expiresAtDate: '' };
    if (range.validFromDate && range.expiresAtDate && range.validFromDate > range.expiresAtDate) {
      setError(
        isAr
          ? 'يجب أن يكون تاريخ البداية قبل أو مساوياً لتاريخ النهاية.'
          : 'La date de début doit être antérieure ou égale à la date de fin.'
      );
      return;
    }

    setBusyId(order.id);
    setError(null);
    setNewlyGeneratedKey(null);
    setNewlyGeneratedCustomer(null);
    setCopiedNewKey(false);
    try {
      const res = await approveVendorOrder(order.id, {
        validFrom: toStartOfDayIso(range.validFromDate),
        expiresAt: toEndOfDayIso(range.expiresAtDate),
        maxDevices: 1,
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      setLicenses((prev) => [res.license, ...prev]);
      setNewlyGeneratedKey(res.plainKey);
      setNewlyGeneratedCustomer(res.order.customerName);
      setOrderDateRanges((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
      onLicenseMutated?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveValidity = async (id: string) => {
    if (editValidFromDate && editExpiresAtDate && editValidFromDate > editExpiresAtDate) {
      setError(
        isAr
          ? 'يجب أن يكون تاريخ البداية قبل أو مساوياً لتاريخ النهاية.'
          : 'La date de début doit être antérieure ou égale à la date de fin.'
      );
      return;
    }

    setBusyId(id);
    setError(null);
    try {
      const updated = await updateVendorLicenseValidity(id, {
        validFrom: toStartOfDayIso(editValidFromDate),
        expiresAt: toEndOfDayIso(editExpiresAtDate),
      });
      setLicenses((prev) => prev.map((item) => (item.id === id ? updated : item)));
      setEditingValidityId(null);
      onLicenseMutated?.();
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectOrder = async (orderId: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      const updated = await rejectVendorOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      await deleteVendorOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      if (err instanceof Error && err.message === 'SESSION_EXPIRED') setIsAuthenticated(false);
      else setError(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusyId(null);
    }
  };

  const filteredLicenses = licenses.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const devices = item.boundDevices || [];
    return (
      item.customerName.toLowerCase().includes(q) ||
      item.keyMasked.toLowerCase().includes(q) ||
      (item.boundDeviceId || '').toLowerCase().includes(q) ||
      (item.boundDeviceLabel || '').toLowerCase().includes(q) ||
      devices.some(
        (d) =>
          d.deviceId.toLowerCase().includes(q) ||
          d.deviceLabel.toLowerCase().includes(q)
      ) ||
      item.notes.toLowerCase().includes(q)
    );
  });

  const hasAnyBoundDevice = (l: PublicLicenseInfo) =>
    (l.boundDevices && l.boundDevices.length > 0) || Boolean(l.boundDeviceId);

  const activeBoundCount = licenses.filter(
    (l) => l.status === 'active' && hasAnyBoundDevice(l)
  ).length;
  const unusedCount = licenses.filter(
    (l) => l.status === 'active' && !hasAnyBoundDevice(l)
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-4.5 h-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isAr ? 'إدارة مفاتيح التراخيص (فضاء البائع)' : 'Espace Vendeur · Clés de licence par appareil'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isAr
                  ? 'إنشاء وإدارة مفاتيح التفعيل (جهاز واحد لكل اشتراك)'
                  : 'Créez et gérez vos clés de licence (1 appareil par abonnement)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setShowChangePasscode((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    showChangePasscode
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAr ? 'تغيير كلمة المرور' : 'Mot de passe'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearMemoryVendorToken();
                    setIsAuthenticated(false);
                    setShowChangePasscode(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isAr ? 'قفل' : 'Verrouiller'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Fermer'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}

          {!isAuthenticated ? (
            !vendorStatus ? (
              <div className="max-w-md mx-auto py-6 text-center space-y-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isLoading
                    ? isAr
                      ? 'جارٍ التحقق من حالة فضاء البائع...'
                      : 'Chargement de l’espace vendeur...'
                    : isAr
                    ? 'تعذّر الاتصال بقاعدة البيانات للتحقق من حالة البائع.'
                    : 'Impossible de vérifier l’état de l’espace vendeur.'}
                </p>
                {!isLoading && (
                  <button
                    type="button"
                    onClick={() => void loadStatusAndList()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAr ? 'إعادة المحاولة' : 'Réessayer'}</span>
                  </button>
                )}
              </div>
            ) : vendorStatus.setupRequired ? (
              <form onSubmit={handleVendorSetup} className="max-w-md mx-auto py-4 space-y-4">
                <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-bold">
                    {isAr
                      ? 'إعداد كلمة مرور البائع لأول مرة'
                      : 'Configuration initiale de votre mot de passe vendeur'}
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isAr
                    ? 'أنشئ رمزاً سرياً خاصاً بك لإدارة وإنشاء مفاتيح التفعيل لعملائك. لن يتمكن أي شخص آخر من توليد مفاتيح جديدة بدون هذا الرمز.'
                    : 'Définissez le mot de passe qui protégera la création et la gestion de vos clés de licence vendues.'}
                </p>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isAr ? 'كلمة المرور (8 أحرف على الأقل)' : 'Mot de passe vendeur (8 caractères min.)'}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {isAr ? 'تأكيد كلمة المرور' : 'Confirmer le mot de passe'}
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPasscodeInput}
                      onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isLoading
                    ? isAr ? 'جارٍ الحفظ...' : 'Enregistrement...'
                    : isAr ? 'حفظ والدخول إلى فضاء البائع' : 'Créer et ouvrir l’espace vendeur'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVendorLogin} className="max-w-md mx-auto py-4 space-y-4">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                  <Lock className="w-4.5 h-4.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  <h3 className="text-sm font-bold">
                    {isAr ? 'تسجيل دخول البائع' : 'Connexion à l’espace vendeur'}
                  </h3>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'كلمة مرور البائع' : 'Mot de passe vendeur'}
                  </label>
                  <input
                    type="password"
                    required
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {isLoading
                    ? isAr ? 'جارٍ التحقق...' : 'Vérification...'
                    : isAr ? 'دخول' : 'Déverrouiller'}
                </button>
              </form>
            )
          ) : (
            <>
              {/* Stats Row */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {isAr ? 'إجمالي المفاتيح' : 'Total clés'}
                  </div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {licenses.length}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {isAr ? 'مربوطة بأجهزة' : 'Activées (liées)'}
                  </div>
                  <div className="text-lg font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                    {activeBoundCount}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 p-3">
                  <div className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    {isAr ? 'جاهزة للبيع' : 'Disponibles'}
                  </div>
                  <div className="text-lg font-bold text-amber-800 dark:text-amber-300 mt-0.5">
                    {unusedCount}
                  </div>
                </div>
              </div>

              {changePasscodeSuccess && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {isAr
                      ? 'تم تحديث كلمة مرور البائع بنجاح.'
                      : 'Le mot de passe vendeur a été modifié avec succès.'}
                  </span>
                </div>
              )}

              {showChangePasscode && (
                <form
                  onSubmit={handleChangePasscode}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      <Lock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                      <span>
                        {isAr ? 'تغيير كلمة مرور البائع' : 'Modifier le mot de passe vendeur'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowChangePasscode(false)}
                      className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {isAr ? 'إلغاء' : 'Annuler'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="password"
                      required
                      value={currentPasscode}
                      onChange={(e) => setCurrentPasscode(e.target.value)}
                      placeholder={isAr ? 'كلمة المرور الحالية' : 'Mot de passe actuel'}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPasscode}
                      onChange={(e) => setNewPasscode(e.target.value)}
                      placeholder={isAr ? 'كلمة المرور الجديدة (8+)' : 'Nouveau mot de passe (8+ car.)'}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmNewPasscode}
                      onChange={(e) => setConfirmNewPasscode(e.target.value)}
                      placeholder={isAr ? 'تأكيد كلمة المرور' : 'Confirmer le nouveau'}
                      className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isChangingPasscode}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {isChangingPasscode
                          ? isAr ? 'جارٍ التحديث...' : 'Enregistrement...'
                          : isAr ? 'حفظ كلمة المرور الجديدة' : 'Enregistrer le nouveau mot de passe'}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Vendor Statistics Dashboard */}
              {(() => {
                const totalLicenses = licenses.length;
                const activeLicenses = licenses.filter((l) => l.status === 'active').length;
                const pendingOrders = orders.filter((o) => o.status === 'pending').length;
                const boundCount = licenses.filter(
                  (l) => l.status === 'active' && ((l.boundDevices && l.boundDevices.length > 0) || l.boundDeviceId)
                ).length;
                const estimatedRevenue = activeLicenses * 1000;

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? 'إجمالي الرخص' : 'Total licences'}
                      </div>
                      <div className="text-lg font-bold text-slate-900 dark:text-white">
                        {totalLicenses}
                      </div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        {activeLicenses} {isAr ? 'نشطة' : 'actives'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? 'الأجهزة المربوطة' : 'Appareils liés'}
                      </div>
                      <div className="text-lg font-bold text-teal-700 dark:text-teal-300">
                        {boundCount}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        {isAr ? 'جهاز واحد لكل رخصة' : '1 appareil / lic.'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-1">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {isAr ? 'طلبات قيد الانتظار' : 'En attente'}
                      </div>
                      <div className="text-lg font-bold text-amber-600 dark:text-amber-400">
                        {pendingOrders}
                      </div>
                      <div className="text-[10px] text-amber-700 dark:text-amber-300 font-medium">
                        {pendingOrders > 0 ? (isAr ? 'تتطلب مراجعة' : 'À valider') : (isAr ? 'لا توجد' : 'Aucune')}
                      </div>
                    </div>

                    <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/60 dark:bg-red-950/30 p-3 space-y-1">
                      <div className="text-[11px] font-medium text-red-700 dark:text-red-300">
                        {isAr ? 'رخص ملغاة / مشبوهة' : 'Révoquées / Suspectes'}
                      </div>
                      <div className="text-lg font-bold text-red-600 dark:text-red-400">
                        {licenses.filter((l) => l.status === 'revoked').length}
                      </div>
                      <div className="text-[10px] text-red-700 dark:text-red-300 font-medium">
                        {isAr ? 'محظورة أمنياً' : 'Bloquées'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 space-y-1 col-span-2 sm:col-span-1">
                      <div className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                        {isAr ? 'الإيرادات التقديرية' : 'Revenu estimé'}
                      </div>
                      <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                        {estimatedRevenue.toLocaleString()} <span className="text-xs font-normal">DA</span>
                      </div>
                      <div className="text-[10px] text-emerald-800/80 dark:text-emerald-400/80">
                        {isAr ? '1000 دج للرخصة' : '1 000 DA / lic.'}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/60 px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                {isAr
                  ? 'رابط فضاء البائع مخفي عن العملاء. لإعادة فتحه لاحقاً: أضف ?vendor=1 للرابط، أو اضغط Ctrl+Shift+V، أو انقر 5 مرات متتالية على شعار ماسح النقط الذكي.'
                  : 'L’espace vendeur est masqué pour vos clients. Pour le rouvrir : ajoutez ?vendor=1 à l’URL, faites Ctrl+Shift+V ou cliquez 5 fois sur le logo SmartRelevéScan.'}
              </div>

              {/* Newly Created Key Banner (visible from both Orders & Licenses tabs) */}
              {newlyGeneratedKey && (
                <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      {isAr
                        ? `تم التفعيل وإنشاء المفتاح بنجاح${newlyGeneratedCustomer ? ` (${newlyGeneratedCustomer})` : ''} — سيعمل التطبيق تلقائياً على جهاز العميل (صالح لجهاز واحد فقط):`
                        : `Licence activée${newlyGeneratedCustomer ? ` pour ${newlyGeneratedCustomer}` : ''} ! L’application s’ouvrira automatiquement chez le client (valable pour 1 seul appareil) :`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 font-mono text-sm font-bold tracking-wider text-slate-900 dark:text-white select-all">
                      {newlyGeneratedKey}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyPlainKey}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      {copiedNewKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>
                        {copiedNewKey ? (isAr ? 'تم النسخ' : 'Copié') : isAr ? 'نسخ' : 'Copier'}
                      </span>
                    </button>
                    {onUseGeneratedKey && (
                      <button
                        type="button"
                        onClick={() => {
                          onUseGeneratedKey(newlyGeneratedKey);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <span>{isAr ? 'استخدام على هذا الجهاز' : 'Activer ici'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Vendor Section Switcher: Orders vs Licenses */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div
                  role="tablist"
                  className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 gap-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'orders'}
                    onClick={() => setActiveTab('orders')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'orders'
                        ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Inbox className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isAr ? 'الطلبات الواردة' : 'Commandes reçues'}</span>
                    {orders.filter((o) => o.status === 'pending').length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                        {orders.filter((o) => o.status === 'pending').length}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'licenses'}
                    onClick={() => setActiveTab('licenses')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      activeTab === 'licenses'
                        ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {isAr ? `مفاتيح التراخيص (${licenses.length})` : `Clés de licence (${licenses.length})`}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={loadStatusAndList}
                  title={isAr ? 'تحديث' : 'Actualiser'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
                </button>
              </div>

              {activeTab === 'orders' ? (
                <div className="space-y-2.5">
                  {orders.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-1.5">
                      <Inbox className="w-7 h-7 mx-auto text-slate-400" aria-hidden="true" />
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        {isAr
                          ? 'لم تصل أي طلبات تراخيص من العملاء بعد.'
                          : 'Aucune demande de licence reçue pour le moment.'}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-500">
                        {isAr
                          ? 'عندما يملأ العميل استمارة الطلب عند التشغيل، سيظهر هنا مع معرّف جهازه تلقائياً.'
                          : 'Dès qu’un client remplit le formulaire au démarrage, sa demande apparaît ici avec son ID d’appareil.'}
                      </p>
                    </div>
                  ) : (
                    orders.map((ord) => {
                      const isBusy = busyId === ord.id;
                      const range = orderDateRanges[ord.id] || {
                        validFromDate: '',
                        expiresAtDate: '',
                      };
                      return (
                        <div
                          key={ord.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                  {ord.customerName}
                                </span>
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  {ord.contact}
                                </span>
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                                  {isAr ? 'جهاز واحد' : '1 appareil'}
                                </span>
                                {ord.status === 'pending' ? (
                                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                                    {isAr ? 'بانتظار التأكيد' : 'En attente'}
                                  </span>
                                ) : ord.status === 'approved' ? (
                                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                    {isAr ? 'تم التفعيل تلقائياً' : 'Activée'}
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300">
                                    {isAr ? 'مرفوضة' : 'Refusée'}
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 font-mono">
                                  <Smartphone className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
                                  <span>{ord.deviceLabel}</span>
                                  <span className="opacity-75">· {ord.deviceId}</span>
                                </span>
                                <span>
                                  {new Date(ord.createdAt).toLocaleString(isAr ? 'ar-DZ' : 'fr-FR', {
                                    dateStyle: 'short',
                                    timeStyle: 'short',
                                  })}
                                </span>
                                {ord.issuedKeyMasked && (
                                  <code className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                    {ord.issuedKeyMasked}
                                  </code>
                                )}
                                {ord.notes && <span>· {ord.notes}</span>}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {ord.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleApproveOrder(ord)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                  >
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isAr ? 'تفعيل وإنشاء المفتاح' : 'Activer & générer la clé'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleRejectOrder(ord.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-xs font-medium cursor-pointer disabled:opacity-50"
                                  >
                                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>{isAr ? 'رفض' : 'Refuser'}</span>
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteOrder(ord.id)}
                                aria-label={isAr ? 'حذف' : 'Supprimer'}
                                className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {ord.status === 'pending' && (
                            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2.5 text-xs">
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
                                <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                                <span>{isAr ? 'مدة الصلاحية (اختياري):' : 'Validité (optionnel) :'}</span>
                              </span>
                              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                                <span>{isAr ? 'من' : 'Du'}</span>
                                <input
                                  type="date"
                                  value={range.validFromDate}
                                  max={range.expiresAtDate || undefined}
                                  onChange={(e) =>
                                    setOrderDateRanges((prev) => ({
                                      ...prev,
                                      [ord.id]: {
                                        validFromDate: e.target.value,
                                        expiresAtDate: prev[ord.id]?.expiresAtDate || '',
                                      },
                                    }))
                                  }
                                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                                />
                              </label>
                              <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                                <span>{isAr ? 'إلى' : 'Au'}</span>
                                <input
                                  type="date"
                                  value={range.expiresAtDate}
                                  min={range.validFromDate || undefined}
                                  onChange={(e) =>
                                    setOrderDateRanges((prev) => ({
                                      ...prev,
                                      [ord.id]: {
                                        validFromDate: prev[ord.id]?.validFromDate || '',
                                        expiresAtDate: e.target.value,
                                      },
                                    }))
                                  }
                                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                                />
                              </label>
                              {!range.validFromDate && !range.expiresAtDate && (
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  {isAr ? '(فارغ = صلاحية دائمة)' : '(vide = illimitée)'}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <>
              <form
                onSubmit={handleGenerateKey}
                className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-3"
              >
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  {isAr ? 'توليد مفتاح جديد لعميل' : 'Générer une nouvelle clé de licence'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={isAr ? 'الاسم واللقب (مثال: أحمد بن علي)' : 'Nom et Prénom (ex: Karim Benali)'}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                  />
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium text-emerald-800 dark:text-emerald-300">
                    <Smartphone className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>{isAr ? 'جهاز واحد فقط (1)' : '1 appareil uniquement'}</span>
                  </div>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={isAr ? 'ملاحظة (اختياري)' : 'Note / Téléphone (optionnel)'}
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-medium shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>{isAr ? 'صالحة من :' : 'Valide du :'}</span>
                    </span>
                    <input
                      type="date"
                      value={validFromDate}
                      max={expiresAtDate || undefined}
                      onChange={(e) => setValidFromDate(e.target.value)}
                      aria-label={isAr ? 'صالحة من' : 'Valide du'}
                      className="bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:outline-none"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-medium shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>{isAr ? 'إلى غاية :' : 'Valide jusqu’au :'}</span>
                    </span>
                    <input
                      type="date"
                      value={expiresAtDate}
                      min={validFromDate || undefined}
                      onChange={(e) => setExpiresAtDate(e.target.value)}
                      aria-label={isAr ? 'إلى غاية' : 'Valide jusqu’au'}
                      className="bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:outline-none"
                    />
                  </label>
                </div>
                <div>
                  <input
                    type="text"
                    value={deviceIdInput}
                    onChange={(e) => setDeviceIdInput(e.target.value)}
                    placeholder={
                      isAr
                        ? 'معرّف جهاز العميل (اختياري، مثل: dev_...) — اتركه فارغاً للربط التلقائي عند أول تفعيل'
                        : 'Coller l’identifiant de l’appareil du client (optionnel, ex: dev_...) — sinon liaison auto au 1er appareil'
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{isAr ? 'إنشاء المفتاح' : 'Créer la clé de licence'}</span>
                  </button>
                </div>
              </form>

              {/* Search */}
              <div className="flex items-center gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'بحث بالاسم أو معرف الجهاز...' : 'Rechercher un client, une clé ou un appareil...'}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white"
                />
              </div>

              {/* Licenses List */}
              <div className="space-y-2.5">
                {filteredLicenses.length === 0 ? (
                  <p className="text-center py-6 text-xs text-slate-500 dark:text-slate-400">
                    {isAr ? 'لا توجد مفاتيح مطابقة حالياً.' : 'Aucune clé de licence enregistrée.'}
                  </p>
                ) : (
                  filteredLicenses.map((item) => {
                    const isScheduled =
                      Boolean(item.validFrom) &&
                      !Number.isNaN(Date.parse(item.validFrom!)) &&
                      Date.parse(item.validFrom!) > Date.now();
                    const isExpired =
                      Boolean(item.expiresAt) &&
                      !Number.isNaN(Date.parse(item.expiresAt!)) &&
                      Date.parse(item.expiresAt!) <= Date.now();
                    const validityLabel = formatValidityRange(item.validFrom, item.expiresAt, isAr);
                    const isEditingValidity = editingValidityId === item.id;
                    const isBusy = busyId === item.id;

                    const devices =
                      item.boundDevices && item.boundDevices.length > 0
                        ? item.boundDevices
                        : item.boundDeviceId
                          ? [
                              {
                                deviceId: item.boundDeviceId,
                                deviceLabel: item.boundDeviceLabel || 'Appareil',
                                activatedAt: item.activatedAt || item.createdAt,
                              },
                            ]
                          : [];
                    const maxDev = 1;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 space-y-2.5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                                {item.customerName}
                              </span>
                              <code className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {item.keyMasked}
                              </code>
                              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300">
                                {devices.length}/{maxDev} {isAr ? 'جهاز' : 'appareil'}
                              </span>
                              {item.status === 'revoked' ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300">
                                  {isAr ? 'ملغاة' : 'Révoquée'}
                                </span>
                              ) : isExpired ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                                  {isAr ? 'منتهية' : 'Expirée'}
                                </span>
                              ) : isScheduled ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                                  {isAr ? 'مجدولة' : 'Programmée'}
                                </span>
                              ) : devices.length > 0 ? (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                  {isAr ? 'مفعّلة' : 'Activée'}
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                  {isAr ? 'بانتظار التفعيل' : 'En attente'}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {devices.length > 0 ? (
                                devices.map((dev) => (
                                  <span
                                    key={dev.deviceId}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                  >
                                    <Laptop className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" aria-hidden="true" />
                                    <span>{dev.deviceLabel}</span>
                                    <span className="font-mono text-[10px] opacity-70">
                                      ({dev.deviceId.slice(0, 10)}…)
                                    </span>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleResetDevice(item.id, dev.deviceId)}
                                      title={isAr ? 'فك ربط هذا الجهاز' : 'Déconnecter cet appareil'}
                                      className="ms-0.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                    >
                                      <X className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  </span>
                                ))
                              ) : (
                                <span>{isAr ? 'غير مربوطة بأي جهاز بعد' : 'Aucun appareil lié'}</span>
                              )}
                              {validityLabel && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-medium">
                                  <Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>{validityLabel}</span>
                                </span>
                              )}
                              {item.notes && <span>· {item.notes}</span>}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                if (isEditingValidity) {
                                  setEditingValidityId(null);
                                } else {
                                  setEditingValidityId(item.id);
                                  setEditValidFromDate(toDateInputValue(item.validFrom));
                                  setEditExpiresAtDate(toDateInputValue(item.expiresAt));
                                }
                              }}
                              title={isAr ? 'تعديل فترة الصلاحية' : 'Modifier la plage de dates'}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                            >
                              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isAr ? 'التواريخ' : 'Dates'}</span>
                            </button>

                            {devices.length > 0 && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleResetDevice(item.id)}
                                title={
                                  isAr
                                    ? 'فك الارتباط عن الجهاز'
                                    : 'Réinitialiser l’appareil lié'
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isAr ? 'تصفير الجهاز' : 'Réinit. appareil'}</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleRevoke(item)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50 ${
                                item.status === 'active'
                                  ? 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                                  : 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {item.status === 'active'
                                  ? isAr ? 'إلغاء' : 'Révoquer'
                                  : isAr ? 'تفعيل' : 'Réactiver'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(item.id)}
                              aria-label={isAr ? 'حذف' : 'Supprimer'}
                              className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {isEditingValidity && (
                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                              <span>{isAr ? 'من' : 'Du'}</span>
                              <input
                                type="date"
                                value={editValidFromDate}
                                max={editExpiresAtDate || undefined}
                                onChange={(e) => setEditValidFromDate(e.target.value)}
                                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                              />
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                              <span>{isAr ? 'إلى' : 'Au'}</span>
                              <input
                                type="date"
                                value={editExpiresAtDate}
                                min={editValidFromDate || undefined}
                                onChange={(e) => setEditExpiresAtDate(e.target.value)}
                                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSaveValidity(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>{isAr ? 'حفظ' : 'Enregistrer'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setEditingValidityId(null)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs cursor-pointer"
                            >
                              {isAr ? 'إلغاء' : 'Annuler'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
