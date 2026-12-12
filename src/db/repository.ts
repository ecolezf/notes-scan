import { and, desc, eq, inArray } from 'drizzle-orm';
import type { GradeSheetData, ScanHistoryRecord } from '../types/gradeSheet.ts';
import type { BoundDeviceInfo, LicenseOrder, LicenseOrderStatus, LicenseStatus } from '../types/license.ts';
import { db, ensureDatabaseTables } from './index.ts';
import { licenseOrders, licenses, scanHistories, vendorSettings } from './schema.ts';

export interface StoredLicenseRecord {
  id: string;
  ownerUserId: number | null;
  keyHash: string;
  keyMasked: string;
  customerName: string;
  notes: string;
  status: LicenseStatus;
  maxDevices: number;
  boundDevices: BoundDeviceInfo[];
  boundDeviceId: string | null;
  boundDeviceLabel: string | null;
  tokenVersion: number;
  createdAt: string;
  activatedAt: string | null;
  validFrom: string | null;
  expiresAt: string | null;
}

export interface StoredLicenseOrder extends LicenseOrder {
  userId: number | null;
}

export interface VendorSettingsRecord {
  vendorPasscodeHash: string | null;
  vendorPublicKey: string | null;
  vendorTokenVersion: number;
}

function mapLicenseRow(row: typeof licenses.$inferSelect): StoredLicenseRecord {
  return {
    id: row.id,
    ownerUserId: row.ownerUserId ?? null,
    keyHash: row.keyHash,
    keyMasked: row.keyMasked,
    customerName: row.customerName,
    notes: row.notes,
    status: row.status === 'revoked' ? 'revoked' : 'active',
    maxDevices: row.maxDevices,
    boundDevices: Array.isArray(row.boundDevices) ? row.boundDevices : [],
    boundDeviceId: row.boundDeviceId ?? null,
    boundDeviceLabel: row.boundDeviceLabel ?? null,
    tokenVersion: row.tokenVersion,
    createdAt: row.createdAt,
    activatedAt: row.activatedAt ?? null,
    validFrom: row.validFrom ?? null,
    expiresAt: row.expiresAt ?? null,
  };
}

function mapOrderRow(row: typeof licenseOrders.$inferSelect): StoredLicenseOrder {
  const status: LicenseOrderStatus =
    row.status === 'approved' || row.status === 'rejected' ? row.status : 'pending';
  return {
    id: row.id,
    userId: row.userId ?? null,
    customerName: row.customerName,
    contact: row.contact,
    requestedDevices: row.requestedDevices,
    notes: row.notes,
    deviceId: row.deviceId,
    deviceLabel: row.deviceLabel,
    status,
    createdAt: row.createdAt,
    processedAt: row.processedAt ?? null,
    issuedLicenseId: row.issuedLicenseId ?? null,
    issuedKeyMasked: row.issuedKeyMasked ?? null,
  };
}

function mapHistoryRow(row: typeof scanHistories.$inferSelect): ScanHistoryRecord {
  return {
    id: row.id,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    sheetData: row.sheetData,
    pageCount: row.pageCount,
    ...(row.thumbnailDataUrl ? { thumbnailDataUrl: row.thumbnailDataUrl } : {}),
    ...(row.templateFileName ? { templateFileName: row.templateFileName } : {}),
  };
}

export async function getVendorSettings(): Promise<VendorSettingsRecord> {
  try {
    await ensureDatabaseTables();
    const rows = await db
      .select()
      .from(vendorSettings)
      .where(eq(vendorSettings.id, 1))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return {
        vendorPasscodeHash: null,
        vendorPublicKey: null,
        vendorTokenVersion: 1,
      };
    }
    return {
      vendorPasscodeHash: row.vendorPasscodeHash ?? null,
      vendorPublicKey: row.vendorPublicKey ?? null,
      vendorTokenVersion: row.vendorTokenVersion ?? 1,
    };
  } catch (error) {
    console.error('Database error in getVendorSettings:', error);
    throw new Error('Failed to load vendor settings.', { cause: error });
  }
}

export async function upsertVendorSettings(patch: Partial<VendorSettingsRecord>): Promise<VendorSettingsRecord> {
  try {
    await ensureDatabaseTables();
    const current = await getVendorSettings();
    const next: VendorSettingsRecord = {
      vendorPasscodeHash:
        patch.vendorPasscodeHash !== undefined ? patch.vendorPasscodeHash : current.vendorPasscodeHash,
      vendorPublicKey:
        patch.vendorPublicKey !== undefined ? patch.vendorPublicKey : current.vendorPublicKey,
      vendorTokenVersion:
        patch.vendorTokenVersion !== undefined ? patch.vendorTokenVersion : current.vendorTokenVersion,
    };

    await db
      .insert(vendorSettings)
      .values({
        id: 1,
        vendorPasscodeHash: next.vendorPasscodeHash,
        vendorPublicKey: next.vendorPublicKey,
        vendorTokenVersion: next.vendorTokenVersion,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: vendorSettings.id,
        set: {
          vendorPasscodeHash: next.vendorPasscodeHash,
          vendorPublicKey: next.vendorPublicKey,
          vendorTokenVersion: next.vendorTokenVersion,
          updatedAt: new Date(),
        },
      });

    return next;
  } catch (error) {
    console.error('Database error in upsertVendorSettings:', error);
    throw new Error('Failed to save vendor settings.', { cause: error });
  }
}

export async function listAllLicenses(): Promise<StoredLicenseRecord[]> {
  try {
    await ensureDatabaseTables();
    const rows = await db.select().from(licenses).orderBy(desc(licenses.createdAt));
    return rows.map(mapLicenseRow);
  } catch (error) {
    console.error('Database error in listAllLicenses:', error);
    throw new Error('Failed to load licenses.', { cause: error });
  }
}

export async function getLicenseById(id: string): Promise<StoredLicenseRecord | null> {
  try {
    await ensureDatabaseTables();
    const rows = await db.select().from(licenses).where(eq(licenses.id, id)).limit(1);
    return rows[0] ? mapLicenseRow(rows[0]) : null;
  } catch (error) {
    console.error('Database error in getLicenseById:', error);
    throw new Error('Failed to load license.', { cause: error });
  }
}

export async function getLicenseByKeyHash(keyHash: string): Promise<StoredLicenseRecord | null> {
  try {
    await ensureDatabaseTables();
    const rows = await db.select().from(licenses).where(eq(licenses.keyHash, keyHash)).limit(1);
    return rows[0] ? mapLicenseRow(rows[0]) : null;
  } catch (error) {
    console.error('Database error in getLicenseByKeyHash:', error);
    throw new Error('Failed to look up license.', { cause: error });
  }
}

export async function insertLicense(record: StoredLicenseRecord): Promise<StoredLicenseRecord> {
  try {
    await ensureDatabaseTables();
    const inserted = await db
      .insert(licenses)
      .values({
        id: record.id,
        ownerUserId: record.ownerUserId,
        keyHash: record.keyHash,
        keyMasked: record.keyMasked,
        customerName: record.customerName,
        notes: record.notes,
        status: record.status,
        maxDevices: record.maxDevices,
        boundDevices: record.boundDevices,
        boundDeviceId: record.boundDeviceId,
        boundDeviceLabel: record.boundDeviceLabel,
        tokenVersion: record.tokenVersion,
        createdAt: record.createdAt,
        activatedAt: record.activatedAt,
        validFrom: record.validFrom,
        expiresAt: record.expiresAt,
      })
      .returning();
    return mapLicenseRow(inserted[0]);
  } catch (error) {
    console.error('Database error in insertLicense:', error);
    throw new Error('Failed to create license.', { cause: error });
  }
}

export async function updateLicense(
  id: string,
  patch: Partial<Omit<StoredLicenseRecord, 'id' | 'keyHash' | 'createdAt'>>
): Promise<StoredLicenseRecord | null> {
  try {
    await ensureDatabaseTables();
    const updated = await db
      .update(licenses)
      .set({
        ...(patch.ownerUserId !== undefined ? { ownerUserId: patch.ownerUserId } : {}),
        ...(patch.keyMasked !== undefined ? { keyMasked: patch.keyMasked } : {}),
        ...(patch.customerName !== undefined ? { customerName: patch.customerName } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.maxDevices !== undefined ? { maxDevices: patch.maxDevices } : {}),
        ...(patch.boundDevices !== undefined ? { boundDevices: patch.boundDevices } : {}),
        ...(patch.boundDeviceId !== undefined ? { boundDeviceId: patch.boundDeviceId } : {}),
        ...(patch.boundDeviceLabel !== undefined ? { boundDeviceLabel: patch.boundDeviceLabel } : {}),
        ...(patch.tokenVersion !== undefined ? { tokenVersion: patch.tokenVersion } : {}),
        ...(patch.activatedAt !== undefined ? { activatedAt: patch.activatedAt } : {}),
        ...(patch.validFrom !== undefined ? { validFrom: patch.validFrom } : {}),
        ...(patch.expiresAt !== undefined ? { expiresAt: patch.expiresAt } : {}),
      })
      .where(eq(licenses.id, id))
      .returning();
    return updated[0] ? mapLicenseRow(updated[0]) : null;
  } catch (error) {
    console.error('Database error in updateLicense:', error);
    throw new Error('Failed to update license.', { cause: error });
  }
}

export async function deleteLicenseById(id: string): Promise<boolean> {
  try {
    await ensureDatabaseTables();
    const deleted = await db.delete(licenses).where(eq(licenses.id, id)).returning({ id: licenses.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteLicenseById:', error);
    throw new Error('Failed to delete license.', { cause: error });
  }
}

export async function listAllOrders(): Promise<StoredLicenseOrder[]> {
  try {
    await ensureDatabaseTables();
    const rows = await db.select().from(licenseOrders).orderBy(desc(licenseOrders.createdAt));
    return rows.map(mapOrderRow);
  } catch (error) {
    console.error('Database error in listAllOrders:', error);
    throw new Error('Failed to load license orders.', { cause: error });
  }
}

export async function getOrderById(id: string): Promise<StoredLicenseOrder | null> {
  try {
    await ensureDatabaseTables();
    const rows = await db.select().from(licenseOrders).where(eq(licenseOrders.id, id)).limit(1);
    return rows[0] ? mapOrderRow(rows[0]) : null;
  } catch (error) {
    console.error('Database error in getOrderById:', error);
    throw new Error('Failed to load license order.', { cause: error });
  }
}

export async function countPendingOrdersForDevice(deviceId: string): Promise<number> {
  try {
    await ensureDatabaseTables();
    const rows = await db
      .select({ id: licenseOrders.id })
      .from(licenseOrders)
      .where(and(eq(licenseOrders.deviceId, deviceId), eq(licenseOrders.status, 'pending')));
    return rows.length;
  } catch (error) {
    console.error('Database error in countPendingOrdersForDevice:', error);
    throw new Error('Failed to check pending orders.', { cause: error });
  }
}

export async function getLatestOrderForDevice(
  deviceId: string
): Promise<StoredLicenseOrder | null> {
  try {
    await ensureDatabaseTables();
    const rows = await db
      .select()
      .from(licenseOrders)
      .where(eq(licenseOrders.deviceId, deviceId))
      .orderBy(desc(licenseOrders.createdAt))
      .limit(1);
    return rows[0] ? mapOrderRow(rows[0]) : null;
  } catch (error) {
    console.error('Database error in getLatestOrderForDevice:', error);
    throw new Error('Failed to load latest order.', { cause: error });
  }
}

export async function insertOrder(order: StoredLicenseOrder): Promise<StoredLicenseOrder> {
  try {
    await ensureDatabaseTables();
    const inserted = await db
      .insert(licenseOrders)
      .values({
        id: order.id,
        userId: order.userId,
        customerName: order.customerName,
        contact: order.contact,
        requestedDevices: order.requestedDevices,
        notes: order.notes,
        deviceId: order.deviceId,
        deviceLabel: order.deviceLabel,
        status: order.status,
        createdAt: order.createdAt,
        processedAt: order.processedAt,
        issuedLicenseId: order.issuedLicenseId,
        issuedKeyMasked: order.issuedKeyMasked,
      })
      .returning();
    return mapOrderRow(inserted[0]);
  } catch (error) {
    console.error('Database error in insertOrder:', error);
    throw new Error('Failed to create license order.', { cause: error });
  }
}

export async function updateOrder(
  id: string,
  patch: Partial<Omit<StoredLicenseOrder, 'id' | 'createdAt'>>
): Promise<StoredLicenseOrder | null> {
  try {
    await ensureDatabaseTables();
    const updated = await db
      .update(licenseOrders)
      .set({
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.processedAt !== undefined ? { processedAt: patch.processedAt } : {}),
        ...(patch.issuedLicenseId !== undefined ? { issuedLicenseId: patch.issuedLicenseId } : {}),
        ...(patch.issuedKeyMasked !== undefined ? { issuedKeyMasked: patch.issuedKeyMasked } : {}),
      })
      .where(eq(licenseOrders.id, id))
      .returning();
    return updated[0] ? mapOrderRow(updated[0]) : null;
  } catch (error) {
    console.error('Database error in updateOrder:', error);
    throw new Error('Failed to update license order.', { cause: error });
  }
}

export async function deleteOrderById(id: string): Promise<boolean> {
  try {
    await ensureDatabaseTables();
    const deleted = await db
      .delete(licenseOrders)
      .where(eq(licenseOrders.id, id))
      .returning({ id: licenseOrders.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteOrderById:', error);
    throw new Error('Failed to delete license order.', { cause: error });
  }
}

const MAX_HISTORY_RECORDS_PER_LICENSE = 100;

export async function listScanHistoryForLicense(
  licenseId: string
): Promise<ScanHistoryRecord[]> {
  try {
    await ensureDatabaseTables();
    const rows = await db
      .select()
      .from(scanHistories)
      .where(eq(scanHistories.licenseId, licenseId))
      .orderBy(desc(scanHistories.updatedAt))
      .limit(MAX_HISTORY_RECORDS_PER_LICENSE);
    return rows.map(mapHistoryRow);
  } catch (error) {
    console.error('Database error in listScanHistoryForLicense:', error);
    throw new Error('Failed to read scan history.', { cause: error });
  }
}

export async function saveScanHistoryRecord(params: {
  newId: string;
  requestedId?: string | null;
  licenseId: string;
  sheetData: GradeSheetData;
  thumbnailDataUrl?: string;
  pageCount: number;
  templateFileName?: string;
}): Promise<ScanHistoryRecord> {
  const now = new Date().toISOString();
  try {
    await ensureDatabaseTables();
    if (params.requestedId) {
      const existingRows = await db
        .select()
        .from(scanHistories)
        .where(
          and(
            eq(scanHistories.id, params.requestedId),
            eq(scanHistories.licenseId, params.licenseId)
          )
        )
        .limit(1);

      if (existingRows[0]) {
        const current = existingRows[0];
        const updatedRows = await db
          .update(scanHistories)
          .set({
            updatedAt: now,
            sheetData: params.sheetData,
            pageCount: params.pageCount,
            thumbnailDataUrl: params.thumbnailDataUrl ?? current.thumbnailDataUrl,
            templateFileName: params.templateFileName ?? current.templateFileName,
          })
          .where(
            and(
              eq(scanHistories.id, params.requestedId),
              eq(scanHistories.licenseId, params.licenseId)
            )
          )
          .returning();
        return mapHistoryRow(updatedRows[0]);
      }
    }

    const inserted = await db
      .insert(scanHistories)
      .values({
        id: params.newId,
        userId: null,
        licenseId: params.licenseId,
        createdAt: now,
        updatedAt: now,
        sheetData: params.sheetData,
        thumbnailDataUrl: params.thumbnailDataUrl ?? null,
        pageCount: params.pageCount,
        templateFileName: params.templateFileName ?? null,
      })
      .returning();

    const allIds = await db
      .select({ id: scanHistories.id })
      .from(scanHistories)
      .where(eq(scanHistories.licenseId, params.licenseId))
      .orderBy(desc(scanHistories.updatedAt));

    if (allIds.length > MAX_HISTORY_RECORDS_PER_LICENSE) {
      const idsToPrune = allIds.slice(MAX_HISTORY_RECORDS_PER_LICENSE).map((r) => r.id);
      if (idsToPrune.length > 0) {
        await db
          .delete(scanHistories)
          .where(
            and(
              eq(scanHistories.licenseId, params.licenseId),
              inArray(scanHistories.id, idsToPrune)
            )
          );
      }
    }

    return mapHistoryRow(inserted[0]);
  } catch (error) {
    console.error('Database error in saveScanHistoryRecord:', error);
    throw new Error('Failed to save scan history.', { cause: error });
  }
}

export async function updateScanHistoryRecord(params: {
  id: string;
  licenseId: string;
  sheetData: GradeSheetData;
  thumbnailDataUrl?: string;
  pageCount?: number;
  templateFileName?: string;
}): Promise<ScanHistoryRecord | null> {
  try {
    await ensureDatabaseTables();
    const existingRows = await db
      .select()
      .from(scanHistories)
      .where(
        and(eq(scanHistories.id, params.id), eq(scanHistories.licenseId, params.licenseId))
      )
      .limit(1);

    const current = existingRows[0];
    if (!current) return null;

    const updatedRows = await db
      .update(scanHistories)
      .set({
        updatedAt: new Date().toISOString(),
        sheetData: params.sheetData,
        pageCount: params.pageCount ?? current.pageCount,
        thumbnailDataUrl: params.thumbnailDataUrl ?? current.thumbnailDataUrl,
        templateFileName: params.templateFileName ?? current.templateFileName,
      })
      .where(
        and(eq(scanHistories.id, params.id), eq(scanHistories.licenseId, params.licenseId))
      )
      .returning();

    return updatedRows[0] ? mapHistoryRow(updatedRows[0]) : null;
  } catch (error) {
    console.error('Database error in updateScanHistoryRecord:', error);
    throw new Error('Failed to update scan history.', { cause: error });
  }
}

export async function deleteScanHistoryRecord(
  id: string,
  licenseId: string
): Promise<boolean> {
  try {
    await ensureDatabaseTables();
    const deleted = await db
      .delete(scanHistories)
      .where(and(eq(scanHistories.id, id), eq(scanHistories.licenseId, licenseId)))
      .returning({ id: scanHistories.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteScanHistoryRecord:', error);
    throw new Error('Failed to delete scan history item.', { cause: error });
  }
}

export async function clearScanHistoryForLicense(licenseId: string): Promise<void> {
  try {
    await ensureDatabaseTables();
    await db.delete(scanHistories).where(eq(scanHistories.licenseId, licenseId));
  } catch (error) {
    console.error('Database error in clearScanHistoryForLicense:', error);
    throw new Error('Failed to clear scan history.', { cause: error });
  }
}
