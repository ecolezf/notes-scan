import { relations } from 'drizzle-orm';
import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import type { GradeSheetData } from '../types/gradeSheet.ts';
import type { BoundDeviceInfo } from '../types/license.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vendorSettings = pgTable('vendor_settings', {
  id: integer('id').primaryKey(),
  vendorPasscodeHash: text('vendor_passcode_hash'),
  vendorPublicKey: text('vendor_public_key'),
  vendorTokenVersion: integer('vendor_token_version').notNull().default(1),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const licenses = pgTable('licenses', {
  id: text('id').primaryKey(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  keyHash: text('key_hash').notNull().unique(),
  keyMasked: text('key_masked').notNull(),
  customerName: text('customer_name').notNull(),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('active'),
  maxDevices: integer('max_devices').notNull().default(1),
  boundDevices: jsonb('bound_devices').$type<BoundDeviceInfo[]>().notNull().default([]),
  boundDeviceId: text('bound_device_id'),
  boundDeviceLabel: text('bound_device_label'),
  tokenVersion: integer('token_version').notNull().default(1),
  createdAt: text('created_at').notNull(),
  activatedAt: text('activated_at'),
  validFrom: text('valid_from'),
  expiresAt: text('expires_at'),
});

export const licenseOrders = pgTable('license_orders', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  contact: text('contact').notNull(),
  requestedDevices: integer('requested_devices').notNull().default(1),
  notes: text('notes').notNull().default(''),
  deviceId: text('device_id').notNull(),
  deviceLabel: text('device_label').notNull(),
  status: text('status').notNull().default('pending'),
  createdAt: text('created_at').notNull(),
  processedAt: text('processed_at'),
  issuedLicenseId: text('issued_license_id'),
  issuedKeyMasked: text('issued_key_masked'),
});

export const scanHistories = pgTable('scan_histories', {
  id: text('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  licenseId: text('license_id')
    .references(() => licenses.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  sheetData: jsonb('sheet_data').$type<GradeSheetData>().notNull(),
  thumbnailDataUrl: text('thumbnail_data_url'),
  pageCount: integer('page_count').notNull().default(1),
  templateFileName: text('template_file_name'),
});

export const usersRelations = relations(users, ({ many }) => ({
  licenses: many(licenses),
  orders: many(licenseOrders),
  scanHistories: many(scanHistories),
}));

export const licensesRelations = relations(licenses, ({ one, many }) => ({
  owner: one(users, {
    fields: [licenses.ownerUserId],
    references: [users.id],
  }),
  scanHistories: many(scanHistories),
}));

export const licenseOrdersRelations = relations(licenseOrders, ({ one }) => ({
  user: one(users, {
    fields: [licenseOrders.userId],
    references: [users.id],
  }),
}));

export const scanHistoriesRelations = relations(scanHistories, ({ one }) => ({
  user: one(users, {
    fields: [scanHistories.userId],
    references: [users.id],
  }),
  license: one(licenses, {
    fields: [scanHistories.licenseId],
    references: [licenses.id],
  }),
}));
