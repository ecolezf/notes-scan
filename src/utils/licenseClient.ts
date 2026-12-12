import type {
  DeviceLicenseSession,
  LicenseOrder,
  PublicLicenseInfo,
  VendorStatusResponse,
} from '../types/license.ts';
import { getApiUrl } from './apiConfig.ts';
import { verifyOfflineLicenseKey } from './offlineLicenseCrypto.ts';

const DEVICE_ID_STORAGE_KEY = 'relevescan_device_id';
const OFFLINE_SESSION_KEY = 'relevescan_offline_session';
const VENDOR_PUBKEY_STORAGE_KEY = 'relevescan_vendor_pubkey';

// Tokens are kept strictly in JavaScript memory (never written to localStorage or sessionStorage).
let deviceBearerToken: string | null = null;
let vendorBearerToken: string | null = null;
let onLicenseInvalidatedCallback: (() => void) | null = null;

export function setOnLicenseInvalidated(cb: (() => void) | null): void {
  onLicenseInvalidatedCallback = cb;
}

export function clearMemoryLicenseToken(): void {
  deviceBearerToken = null;
}

export function clearMemoryVendorToken(): void {
  vendorBearerToken = null;
}

export function hasVendorMemoryToken(): boolean {
  return Boolean(vendorBearerToken);
}

export function getStoredVendorPublicKey(): string {
  const buildKey = (import.meta.env.VITE_VENDOR_PUBLIC_KEY || '').trim();
  if (buildKey) return buildKey;
  try {
    return window.localStorage.getItem(VENDOR_PUBKEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredVendorPublicKey(pubKeyB64: string): void {
  try {
    window.localStorage.setItem(VENDOR_PUBKEY_STORAGE_KEY, pubKeyB64.trim());
  } catch {}
}

export async function fetchServerVendorPublicKey(): Promise<string> {
  try {
    const res = await fetch(getApiUrl('/api/licenses/public-key'), {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    if (!res.ok) return getStoredVendorPublicKey();
    const data = (await res.json()) as { publicKey?: string };
    const pub = typeof data.publicKey === 'string' ? data.publicKey.trim() : '';
    if (pub) {
      setStoredVendorPublicKey(pub);
      return pub;
    }
  } catch {
    // offline fallback
  }
  return getStoredVendorPublicKey();
}

export async function saveVendorPublicKeyToServer(pubKeyB64: string): Promise<string> {
  const trimmed = pubKeyB64.trim();
  const res = await fetch(getApiUrl('/api/vendor/public-key'), {
    method: 'POST',
    headers: await getVendorAuthHeaders(true),
    body: JSON.stringify({ publicKey: trimmed }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    publicKey?: string;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Impossible d’enregistrer la clé publique.');
  }
  setStoredVendorPublicKey(trimmed);
  return trimmed;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev_${crypto.randomUUID().replace(/-/g, '')}`
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Appareil inconnu';
  const ua = navigator.userAgent || '';
  let os = 'Desktop';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/macintosh|mac os/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  let client = 'Navigateur';
  if (/electron/i.test(ua)) client = 'Application Windows';
  else if (/edg\//i.test(ua)) client = 'Edge';
  else if (/chrome|crios/i.test(ua)) client = 'Chrome';
  else if (/firefox/i.test(ua)) client = 'Firefox';
  else if (/safari/i.test(ua)) client = 'Safari';

  return `${os} · ${client}`;
}

export async function getDeviceAuthHeaders(includeJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (deviceBearerToken) {
    headers['X-License-Token'] = deviceBearerToken;
    headers.Authorization = `Bearer ${deviceBearerToken}`;
  }
  return headers;
}

async function getVendorAuthHeaders(includeJson = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (vendorBearerToken) {
    headers['X-Vendor-Token'] = vendorBearerToken;
    headers.Authorization = `Bearer ${vendorBearerToken}`;
  }
  return headers;
}

export function notifyIfLicenseRejected(status: number, code?: string): void {
  if (status === 401 || (status === 403 && code === 'LICENSE_REQUIRED') || code === 'LICENSE_REQUIRED') {
    deviceBearerToken = null;
    onLicenseInvalidatedCallback?.();
  }
}

export async function checkLicenseStatus(): Promise<DeviceLicenseSession> {
  const deviceId = getOrCreateDeviceId();
  let serverLatestOrderStatus: DeviceLicenseSession['latestOrderStatus'] = null;

  // First check online server status (via signed device cookie/memory token or vendor-authorized deviceId)
  try {
    const res = await fetch(getApiUrl('/api/licenses/status'), {
      method: 'POST',
      headers: await getDeviceAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({ deviceId }),
    });

    if (res.ok) {
      const data = (await res.json()) as DeviceLicenseSession;
      if (data.activated && data.token) {
        deviceBearerToken = data.token;
        return data;
      }
      serverLatestOrderStatus = data.latestOrderStatus ?? null;
    }
  } catch {
    // Server unreachable (offline mode), fall back to local RS2 verification below
  }

  // Check cached offline RS2- key and, if server is reachable, exchange it for a real session token
  try {
    const rawOffline = window.localStorage.getItem(OFFLINE_SESSION_KEY);
    if (rawOffline) {
      const parsed = JSON.parse(rawOffline) as {
        licenseKey?: string;
        deviceId?: string;
        expiresAt?: number;
      };
      if (parsed && parsed.deviceId === deviceId && parsed.licenseKey) {
        if (!parsed.expiresAt || parsed.expiresAt * 1000 > Date.now()) {
          const pubKey = (await fetchServerVendorPublicKey()) || getStoredVendorPublicKey();
          if (pubKey) {
            const res = await verifyOfflineLicenseKey({
              licenseKey: parsed.licenseKey,
              deviceId,
              publicKeySpkiB64: pubKey,
            });
            if (res.valid) {
              // Try exchanging with server for real Bearer token + cookie if online
              try {
                const srvRes = await fetch(getApiUrl('/api/licenses/activate'), {
                  method: 'POST',
                  headers: await getDeviceAuthHeaders(true),
                  credentials: 'include',
                  body: JSON.stringify({
                    licenseKey: parsed.licenseKey,
                    deviceId,
                    deviceLabel: getDeviceLabel(),
                  }),
                });
                if (srvRes.ok) {
                  const srvData = (await srvRes.json()) as DeviceLicenseSession;
                  if (srvData.activated && srvData.token) {
                    deviceBearerToken = srvData.token;
                    return srvData;
                  }
                } else if (srvRes.status === 403 || srvRes.status === 409) {
                  // Revoked or mismatched on server
                  window.localStorage.removeItem(OFFLINE_SESSION_KEY);
                  deviceBearerToken = null;
                  return { activated: false, latestOrderStatus: serverLatestOrderStatus };
                }
              } catch {
                // Truly offline: allow local UI access
              }

              return {
                activated: true,
                token: 'offline_ecdsa_local',
                license: {
                  id: 'offline_lic',
                  keyMasked: 'RS2-••••-••••-••••',
                  customerName: res.payload?.c || 'Client',
                  notes: 'Licence signée hors ligne',
                  status: 'active',
                  maxDevices: 1,
                  boundDevices: [
                    {
                      deviceId,
                      deviceLabel: getDeviceLabel(),
                      activatedAt: new Date().toISOString(),
                    },
                  ],
                  boundDeviceId: deviceId,
                  boundDeviceLabel: getDeviceLabel(),
                  createdAt: new Date(
                    (res.payload?.iat || Date.now() / 1000) * 1000
                  ).toISOString(),
                  activatedAt: new Date().toISOString(),
                  validFrom: null,
                  expiresAt: res.payload?.exp
                    ? new Date(res.payload.exp * 1000).toISOString()
                    : null,
                },
              };
            }
          }
        }
      }
    }
  } catch {}

  deviceBearerToken = null;
  return { activated: false, latestOrderStatus: serverLatestOrderStatus };
}

export async function activateLicenseKey(licenseKey: string): Promise<DeviceLicenseSession> {
  const deviceId = getOrCreateDeviceId();
  const deviceLabel = getDeviceLabel();
  const trimmedKey = licenseKey.trim();

  // If it's an offline RS2- key, verify cryptographically locally (and sync with server if reachable)
  if (trimmedKey.toUpperCase().startsWith('RS2-')) {
    const pubKey = (await fetchServerVendorPublicKey()) || getStoredVendorPublicKey();
    if (!pubKey) {
      throw new Error(
        'Aucune Clé Publique Vendeur configurée. Ouvrez l’Espace Vendeur pour l’enregistrer une seule fois.'
      );
    }
    const verified = await verifyOfflineLicenseKey({
      licenseKey: trimmedKey,
      deviceId,
      publicKeySpkiB64: pubKey,
    });
    if (!verified.valid) {
      const reasonMap: Record<string, string> = {
        INVALID_FORMAT: 'Format de clé hors ligne invalide.',
        INVALID_KEY: 'Clé publique vendeur invalide.',
        INVALID_SIGNATURE: 'Signature cryptographique invalide (clé falsifiée ou corrompue).',
        DEVICE_MISMATCH: 'Cette clé est liée à un autre appareil (identifiant d’appareil différent).',
        EXPIRED: 'Cette clé de licence hors ligne est expirée.',
      };
      throw new Error(reasonMap[verified.reason || ''] || 'Échec de la vérification de la clé.');
    }

    try {
      window.localStorage.setItem(
        OFFLINE_SESSION_KEY,
        JSON.stringify({
          licenseKey: trimmedKey,
          deviceId,
          expiresAt: verified.payload?.exp || null,
        })
      );
    } catch {}

    // If online, also register with backend so API routes (/api/extract-grades, /api/history) get a real signed session token
    try {
      const srvRes = await fetch(getApiUrl('/api/licenses/activate'), {
        method: 'POST',
        headers: await getDeviceAuthHeaders(true),
        credentials: 'include',
        body: JSON.stringify({
          licenseKey: trimmedKey,
          deviceId,
          deviceLabel,
        }),
      });
      if (srvRes.ok) {
        const srvPayload = (await srvRes.json()) as DeviceLicenseSession;
        if (srvPayload.activated && srvPayload.token) {
          deviceBearerToken = srvPayload.token;
          return srvPayload;
        }
      } else if (srvRes.status === 403 || srvRes.status === 409) {
        const errPayload = (await srvRes.json().catch(() => ({}))) as { error?: string };
        window.localStorage.removeItem(OFFLINE_SESSION_KEY);
        throw new Error(errPayload.error || 'Licence refusée par le serveur.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Licence refusée')) {
        throw err;
      }
      // Network offline: proceed with local verified session
    }

    return {
      activated: true,
      token: 'offline_ecdsa_local',
      license: {
        id: 'offline_lic',
        keyMasked: 'RS2-••••-••••-••••',
        customerName: verified.payload?.c || 'Client',
        notes: 'Licence signée hors ligne',
        status: 'active',
        maxDevices: 1,
        boundDevices: [
          {
            deviceId,
            deviceLabel,
            activatedAt: new Date().toISOString(),
          },
        ],
        boundDeviceId: deviceId,
        boundDeviceLabel: deviceLabel,
        createdAt: new Date((verified.payload?.iat || Date.now() / 1000) * 1000).toISOString(),
        activatedAt: new Date().toISOString(),
        validFrom: null,
        expiresAt: verified.payload?.exp ? new Date(verified.payload.exp * 1000).toISOString() : null,
      },
    };
  }

  // Otherwise standard server activation (RSCAN-...)
  const res = await fetch(getApiUrl('/api/licenses/activate'), {
    method: 'POST',
    headers: await getDeviceAuthHeaders(true),
    credentials: 'include',
    body: JSON.stringify({
      licenseKey: trimmedKey,
      deviceId,
      deviceLabel,
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as DeviceLicenseSession & {
    error?: string;
  };
  if (!res.ok || !payload.activated || !payload.token) {
    throw new Error(payload.error || 'Échec de l’activation de la clé.');
  }

  deviceBearerToken = payload.token;
  return payload;
}

export async function deactivateLocalSession(): Promise<void> {
  const headers = await getDeviceAuthHeaders(false);
  deviceBearerToken = null;
  try {
    window.localStorage.removeItem(OFFLINE_SESSION_KEY);
  } catch {}
  await fetch(getApiUrl('/api/licenses/deactivate'), {
    method: 'POST',
    headers,
    credentials: 'include',
  }).catch(() => undefined);
}

export async function getVendorStatus(): Promise<VendorStatusResponse> {
  const res = await fetch(getApiUrl('/api/vendor/status'), {
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
  });
  const payload = (await res.json().catch(() => ({}))) as VendorStatusResponse & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(payload.error || 'Impossible de vérifier le statut vendeur.');
  }
  return payload;
}

export async function setupVendorPasscode(passcode: string): Promise<void> {
  const res = await fetch(getApiUrl('/api/vendor/setup'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ passcode }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
  };
  if (!res.ok || !payload.token) {
    throw new Error(payload.error || 'Impossible d’enregistrer le mot de passe vendeur.');
  }
  vendorBearerToken = payload.token;
}

export async function loginVendor(passcode: string): Promise<void> {
  const res = await fetch(getApiUrl('/api/vendor/login'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify({ passcode }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
  };
  if (!res.ok || !payload.token) {
    throw new Error(payload.error || 'Mot de passe vendeur invalide.');
  }
  vendorBearerToken = payload.token;
}

export async function changeVendorPasscode(
  currentPasscode: string,
  newPasscode: string
): Promise<void> {
  const res = await fetch(getApiUrl('/api/vendor/change-passcode'), {
    method: 'POST',
    headers: await getVendorAuthHeaders(true),
    body: JSON.stringify({ currentPasscode, newPasscode }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    token?: string;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.token) {
    throw new Error(payload.error || 'Impossible de modifier le mot de passe vendeur.');
  }
  vendorBearerToken = payload.token;
}

export async function fetchVendorLicenses(): Promise<PublicLicenseInfo[]> {
  const res = await fetch(getApiUrl('/api/vendor/licenses'), {
    headers: await getVendorAuthHeaders(false),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    licenses?: PublicLicenseInfo[];
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Impossible de charger les licences.');
  }
  return Array.isArray(payload.licenses) ? payload.licenses : [];
}

export async function createVendorLicense(params: {
  customerName: string;
  notes?: string;
  validFrom?: string | null;
  expiresAt?: string | null;
  expiresInDays?: number | null;
  maxDevices?: number;
  deviceId?: string;
}): Promise<{ license: PublicLicenseInfo; plainKey: string }> {
  const res = await fetch(getApiUrl('/api/vendor/licenses'), {
    method: 'POST',
    headers: await getVendorAuthHeaders(true),
    body: JSON.stringify(params),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    license?: PublicLicenseInfo;
    plainKey?: string;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.license || !payload.plainKey) {
    throw new Error(payload.error || 'Impossible de générer la clé.');
  }
  return { license: payload.license, plainKey: payload.plainKey };
}

export async function resetVendorLicenseDevice(
  id: string,
  deviceId?: string
): Promise<PublicLicenseInfo> {
  const res = await fetch(
    getApiUrl(`/api/vendor/licenses/${encodeURIComponent(id)}/reset-device`),
    {
      method: 'POST',
      headers: await getVendorAuthHeaders(Boolean(deviceId)),
      ...(deviceId ? { body: JSON.stringify({ deviceId }) } : {}),
    }
  );
  const payload = (await res.json().catch(() => ({}))) as {
    license?: PublicLicenseInfo;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.license) {
    throw new Error(payload.error || 'Impossible de réinitialiser l’appareil.');
  }
  return payload.license;
}

export async function setVendorLicenseStatus(
  id: string,
  action: 'revoke' | 'reactivate'
): Promise<PublicLicenseInfo> {
  const res = await fetch(
    getApiUrl(`/api/vendor/licenses/${encodeURIComponent(id)}/${action}`),
    {
      method: 'POST',
      headers: await getVendorAuthHeaders(false),
    }
  );
  const payload = (await res.json().catch(() => ({}))) as {
    license?: PublicLicenseInfo;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.license) {
    throw new Error(payload.error || 'Impossible de modifier le statut.');
  }
  return payload.license;
}

export async function updateVendorLicenseValidity(
  id: string,
  params: { validFrom: string | null; expiresAt: string | null }
): Promise<PublicLicenseInfo> {
  const res = await fetch(
    getApiUrl(`/api/vendor/licenses/${encodeURIComponent(id)}/validity`),
    {
      method: 'PATCH',
      headers: await getVendorAuthHeaders(true),
      body: JSON.stringify(params),
    }
  );
  const payload = (await res.json().catch(() => ({}))) as {
    license?: PublicLicenseInfo;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.license) {
    throw new Error(payload.error || 'Impossible de modifier la plage de dates.');
  }
  return payload.license;
}

export async function deleteVendorLicense(id: string): Promise<void> {
  const res = await fetch(getApiUrl(`/api/vendor/licenses/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: await getVendorAuthHeaders(false),
  });
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'Impossible de supprimer cette clé.');
  }
}

export async function submitLicenseOrder(params: {
  customerName: string;
  contact: string;
  requestedDevices?: number;
  notes?: string;
}): Promise<LicenseOrder> {
  const deviceId = getOrCreateDeviceId();
  const deviceLabel = getDeviceLabel();
  const res = await fetch(getApiUrl('/api/license-orders'), {
    method: 'POST',
    headers: await getDeviceAuthHeaders(true),
    credentials: 'include',
    body: JSON.stringify({
      customerName: params.customerName.trim(),
      contact: params.contact.trim(),
      requestedDevices: 1,
      notes: (params.notes || '').trim(),
      deviceId,
      deviceLabel,
    }),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    order?: LicenseOrder;
    error?: string;
  };
  if (!res.ok || !payload.order) {
    throw new Error(payload.error || 'Impossible d’envoyer la demande de licence.');
  }
  return payload.order;
}

export async function fetchVendorOrders(): Promise<LicenseOrder[]> {
  const res = await fetch(getApiUrl('/api/vendor/orders'), {
    headers: await getVendorAuthHeaders(false),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    orders?: LicenseOrder[];
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(payload.error || 'Impossible de charger les demandes reçues.');
  }
  return Array.isArray(payload.orders) ? payload.orders : [];
}

export async function approveVendorOrder(
  orderId: string,
  options?: {
    validFrom?: string | null;
    expiresAt?: string | null;
    expiresInDays?: number | null;
    maxDevices?: number;
  }
): Promise<{ order: LicenseOrder; license: PublicLicenseInfo; plainKey: string }> {
  const res = await fetch(
    getApiUrl(`/api/vendor/orders/${encodeURIComponent(orderId)}/approve`),
    {
      method: 'POST',
      headers: await getVendorAuthHeaders(true),
      body: JSON.stringify(options || {}),
    }
  );
  const payload = (await res.json().catch(() => ({}))) as {
    order?: LicenseOrder;
    license?: PublicLicenseInfo;
    plainKey?: string;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.order || !payload.license || !payload.plainKey) {
    throw new Error(payload.error || 'Impossible de valider cette commande.');
  }
  return { order: payload.order, license: payload.license, plainKey: payload.plainKey };
}

export async function rejectVendorOrder(orderId: string): Promise<LicenseOrder> {
  const res = await fetch(
    getApiUrl(`/api/vendor/orders/${encodeURIComponent(orderId)}/reject`),
    {
      method: 'POST',
      headers: await getVendorAuthHeaders(false),
    }
  );
  const payload = (await res.json().catch(() => ({}))) as {
    order?: LicenseOrder;
    error?: string;
  };
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok || !payload.order) {
    throw new Error(payload.error || 'Impossible de refuser cette commande.');
  }
  return payload.order;
}

export async function deleteVendorOrder(orderId: string): Promise<void> {
  const res = await fetch(getApiUrl(`/api/vendor/orders/${encodeURIComponent(orderId)}`), {
    method: 'DELETE',
    headers: await getVendorAuthHeaders(false),
  });
  if (res.status === 401) {
    vendorBearerToken = null;
    throw new Error('SESSION_EXPIRED');
  }
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'Impossible de supprimer cette commande.');
  }
}
