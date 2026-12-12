/**
 * Offline device-bound license key cryptography (ECDSA P-256 + SHA-256).
 * Works identically in browser WebCrypto and Node.js WebCrypto with zero external dependencies.
 */

export interface OfflineLicensePayload {
  v: 2;
  /** Truncated SHA-256 of bound deviceId (base64url, 16 chars / 96 bits) */
  d: string;
  /** Optional customer label */
  c?: string;
  /** Issued at (epoch seconds) */
  iat: number;
  /** Expiration (epoch seconds), omitted if lifetime */
  exp?: number;
  /** Random nonce (hex) */
  n: string;
}

export interface VerifiedOfflineLicense {
  valid: boolean;
  reason?: 'INVALID_FORMAT' | 'INVALID_KEY' | 'INVALID_SIGNATURE' | 'DEVICE_MISMATCH' | 'EXPIRED';
  payload?: OfflineLicensePayload;
}

function getCryptoSubtle(): SubtleCrypto {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('WebCrypto SubtleCrypto indisponible dans cet environnement.');
  }
  return c.subtle;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlToBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function computeDeviceBindingHash(deviceId: string): Promise<string> {
  const subtle = getCryptoSubtle();
  const data = new TextEncoder().encode(deviceId.trim());
  const digest = await subtle.digest('SHA-256', toArrayBuffer(data));
  return bytesToBase64Url(new Uint8Array(digest).slice(0, 12));
}

export async function generateVendorKeyPair(): Promise<{
  publicKeySpkiB64: string;
  privateKeyPkcs8B64: string;
}> {
  const subtle = getCryptoSubtle();
  const pair = await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const spki = await subtle.exportKey('spki', pair.publicKey);
  const pkcs8 = await subtle.exportKey('pkcs8', pair.privateKey);
  return {
    publicKeySpkiB64: bytesToBase64Url(new Uint8Array(spki)),
    privateKeyPkcs8B64: bytesToBase64Url(new Uint8Array(pkcs8)),
  };
}

export async function signOfflineLicenseKey(params: {
  privateKeyPkcs8B64: string;
  deviceId: string;
  customerName?: string;
  expiresInDays?: number | null;
}): Promise<string> {
  const subtle = getCryptoSubtle();
  const pkcs8Bytes = base64UrlToBytes(params.privateKeyPkcs8B64.trim());
  const privateKey = await subtle.importKey(
    'pkcs8',
    toArrayBuffer(pkcs8Bytes),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const nowSec = Math.floor(Date.now() / 1000);
  const deviceHash = await computeDeviceBindingHash(params.deviceId);
  const nonceBytes = new Uint8Array(4);
  globalThis.crypto.getRandomValues(nonceBytes);
  const nonceHex = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, '0')).join('');

  const payload: OfflineLicensePayload = {
    v: 2,
    d: deviceHash,
    ...(params.customerName?.trim() ? { c: params.customerName.trim().slice(0, 40) } : {}),
    iat: nowSec,
    ...(params.expiresInDays && params.expiresInDays > 0
      ? { exp: nowSec + Math.round(params.expiresInDays) * 86400 }
      : {}),
    n: nonceHex,
  };

  const payloadB64 = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sigBuffer = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    toArrayBuffer(new TextEncoder().encode(payloadB64))
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `RS2-${payloadB64}.${sigB64}`;
}

export function isOfflineSignedKeyFormat(rawKey: string): boolean {
  return rawKey.trim().toUpperCase().startsWith('RS2-');
}

export async function verifyOfflineLicenseKey(params: {
  licenseKey: string;
  deviceId: string;
  publicKeySpkiB64: string;
}): Promise<VerifiedOfflineLicense> {
  const trimmed = params.licenseKey.trim();
  if (!trimmed.toUpperCase().startsWith('RS2-')) {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const body = trimmed.slice(4);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0 || dotIdx === body.length - 1) {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const payloadB64 = body.slice(0, dotIdx);
  const sigB64 = body.slice(dotIdx + 1);

  let publicKey: CryptoKey;
  try {
    const spkiBytes = base64UrlToBytes(params.publicKeySpkiB64.trim());
    publicKey = await getCryptoSubtle().importKey(
      'spki',
      toArrayBuffer(spkiBytes),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
  } catch {
    return { valid: false, reason: 'INVALID_KEY' };
  }

  let sigBytes: Uint8Array;
  let payload: OfflineLicensePayload;
  try {
    sigBytes = base64UrlToBytes(sigB64);
    const payloadJson = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    payload = JSON.parse(payloadJson) as OfflineLicensePayload;
  } catch {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  if (!payload || payload.v !== 2 || typeof payload.d !== 'string') {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const sigValid = await getCryptoSubtle().verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    publicKey,
    toArrayBuffer(sigBytes),
    toArrayBuffer(new TextEncoder().encode(payloadB64))
  );
  if (!sigValid) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  const expectedDeviceHash = await computeDeviceBindingHash(params.deviceId);
  if (payload.d !== expectedDeviceHash) {
    return { valid: false, reason: 'DEVICE_MISMATCH', payload };
  }

  if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
    return { valid: false, reason: 'EXPIRED', payload };
  }

  return { valid: true, payload };
}
