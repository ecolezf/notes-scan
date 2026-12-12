import type { GradeSheetData, ScanHistoryRecord } from '../types/gradeSheet.ts';
import { getApiUrl } from './apiConfig.ts';
import { getDeviceAuthHeaders, notifyIfLicenseRejected } from './licenseClient.ts';

export async function createThumbnailDataUrl(sourceDataUrl: string): Promise<string | undefined> {
  if (!sourceDataUrl || !sourceDataUrl.startsWith('data:image/')) {
    return undefined;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.72);
        resolve(compressed.length <= 320_000 ? compressed : undefined);
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = sourceDataUrl;
  });
}

export async function fetchHistoryRecords(): Promise<ScanHistoryRecord[]> {
  const res = await fetch(getApiUrl('/api/history'), {
    headers: await getDeviceAuthHeaders(false),
    credentials: 'include',
  });
  const payload = (await res.json().catch(() => ({}))) as {
    records?: ScanHistoryRecord[];
    error?: string;
    code?: string;
  };
  if (!res.ok) {
    notifyIfLicenseRejected(res.status, payload.code);
    throw new Error(payload.error || 'Failed to load history');
  }
  return Array.isArray(payload.records) ? payload.records : [];
}

export async function saveHistoryRecord(params: {
  id?: string | null;
  sheetData: GradeSheetData;
  thumbnailDataUrl?: string;
  pageCount: number;
  templateFileName?: string;
}): Promise<ScanHistoryRecord> {
  const isUpdate = Boolean(params.id);
  const url = isUpdate
    ? getApiUrl(`/api/history/${encodeURIComponent(params.id!)}`)
    : getApiUrl('/api/history');
  const method = isUpdate ? 'PUT' : 'POST';

  const res = await fetch(url, {
    method,
    headers: await getDeviceAuthHeaders(true),
    credentials: 'include',
    body: JSON.stringify({
      sheetData: params.sheetData,
      thumbnailDataUrl: params.thumbnailDataUrl,
      pageCount: params.pageCount,
      templateFileName: params.templateFileName,
    }),
  });

  if (res.status === 404 && isUpdate) {
    const createRes = await fetch(getApiUrl('/api/history'), {
      method: 'POST',
      headers: await getDeviceAuthHeaders(true),
      credentials: 'include',
      body: JSON.stringify({
        sheetData: params.sheetData,
        thumbnailDataUrl: params.thumbnailDataUrl,
        pageCount: params.pageCount,
        templateFileName: params.templateFileName,
      }),
    });
    const createPayload = (await createRes.json().catch(() => ({}))) as {
      record?: ScanHistoryRecord;
      error?: string;
      code?: string;
    };
    if (!createRes.ok || !createPayload.record) {
      notifyIfLicenseRejected(createRes.status, createPayload.code);
      throw new Error(createPayload.error || 'Failed to save history');
    }
    return createPayload.record;
  }

  const payload = (await res.json().catch(() => ({}))) as {
    record?: ScanHistoryRecord;
    error?: string;
    code?: string;
  };
  if (!res.ok || !payload.record) {
    notifyIfLicenseRejected(res.status, payload.code);
    throw new Error(payload.error || 'Failed to save history');
  }
  return payload.record;
}

export async function deleteHistoryRecord(id: string): Promise<void> {
  const res = await fetch(getApiUrl(`/api/history/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: await getDeviceAuthHeaders(false),
    credentials: 'include',
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };
    notifyIfLicenseRejected(res.status, payload.code);
    throw new Error(payload.error || 'Failed to delete history entry');
  }
}

export async function clearAllHistoryRecords(): Promise<void> {
  const res = await fetch(getApiUrl('/api/history'), {
    method: 'DELETE',
    headers: await getDeviceAuthHeaders(false),
    credentials: 'include',
  });
  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
    };
    notifyIfLicenseRejected(res.status, payload.code);
    throw new Error(payload.error || 'Failed to clear history');
  }
}
