export type LicenseStatus = 'active' | 'revoked';
export type LicenseOrderStatus = 'pending' | 'approved' | 'rejected';

export interface BoundDeviceInfo {
  deviceId: string;
  deviceLabel: string;
  activatedAt: string;
}

export interface PublicLicenseInfo {
  id: string;
  keyMasked: string;
  customerName: string;
  notes: string;
  status: LicenseStatus;
  maxDevices: number;
  boundDevices: BoundDeviceInfo[];
  boundDeviceId: string | null;
  boundDeviceLabel: string | null;
  createdAt: string;
  activatedAt: string | null;
  validFrom: string | null;
  expiresAt: string | null;
}

export interface LicenseOrder {
  id: string;
  customerName: string;
  contact: string;
  requestedDevices: number;
  notes: string;
  deviceId: string;
  deviceLabel: string;
  status: LicenseOrderStatus;
  createdAt: string;
  processedAt: string | null;
  issuedLicenseId: string | null;
  issuedKeyMasked: string | null;
}

export interface LicenseValidityHint {
  status: 'not_started' | 'expired';
  validFrom: string | null;
  expiresAt: string | null;
}

export interface DeviceLicenseSession {
  activated: boolean;
  token?: string;
  license?: PublicLicenseInfo;
  latestOrderStatus?: LicenseOrderStatus | null;
  licenseValidityInfo?: LicenseValidityHint | null;
}

export interface VendorStatusResponse {
  configured: boolean;
  setupRequired: boolean;
  envManaged: boolean;
}
