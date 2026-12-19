import { z } from 'zod';

export const updateOrgSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  industry: z.string().trim().max(120).optional(),
  logoUrl: z.string().trim().max(500).optional(),
  email: z.string().trim().email().or(z.literal('')).optional(),
  phone: z.string().trim().max(40).optional(),
  address: z
    .object({
      line1: z.string().trim().max(200).optional(),
      city: z.string().trim().max(100).optional(),
      state: z.string().trim().max(100).optional(),
      country: z.string().trim().max(100).optional(),
      postalCode: z.string().trim().max(30).optional(),
    })
    .optional(),
  settings: z
    .object({
      allowNegativeStock: z.boolean().optional(),
      defaultAllocationStrategy: z.enum(['FEFO', 'FIFO']).optional(),
      currency: z.string().trim().min(3).max(6).optional(),
      timezone: z.string().trim().max(64).optional(),
      dateFormat: z.enum(['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY']).optional(),
      locale: z.string().trim().max(20).optional(),
      lowStockAlertEnabled: z.boolean().optional(),
      lowStockThresholdDefault: z.number().int().min(0).max(100000).optional(),
      expiryAlertDays: z.number().int().min(1).max(365).optional(),
      orderPrefixes: z
        .object({
          purchaseOrder: z.string().trim().min(1).max(10).optional(),
          salesOrder: z.string().trim().min(1).max(10).optional(),
          transfer: z.string().trim().min(1).max(10).optional(),
        })
        .optional(),
    })
    .optional(),
  storefront: z
    .object({
      enabled: z.boolean().optional(),
      headline: z.string().trim().max(160).optional(),
      description: z.string().trim().max(1000).optional(),
      showExactQuantity: z.boolean().optional(),
      defaultProductVisibility: z.boolean().optional(),
    })
    .optional(),
});

export const updatePreferencesSchema = z.object({
  timezone: z.string().trim().max(64).optional(),
  dateFormat: z.enum(['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY']).optional(),
  locale: z.string().trim().max(20).optional(),
  inAppNotifications: z.boolean().optional(),
  dashboardDefaultRange: z.enum(['7d', '30d', '90d', '1y']).optional(),
  emailNotifications: z
    .object({
      lowStock: z.boolean().optional(),
      orderUpdates: z.boolean().optional(),
      recalls: z.boolean().optional(),
      expiryAlerts: z.boolean().optional(),
    })
    .optional(),
  storefront: z
    .object({
      enabled: z.boolean().optional(),
      headline: z.string().trim().max(160).optional(),
      description: z.string().trim().max(1000).optional(),
      showExactQuantity: z.boolean().optional(),
      defaultProductVisibility: z.boolean().optional(),
    })
    .optional(),
});

export const testEmailSchema = z.object({
  to: z.string().trim().email(),
  storefront: z
    .object({
      enabled: z.boolean().optional(),
      headline: z.string().trim().max(160).optional(),
      description: z.string().trim().max(1000).optional(),
      showExactQuantity: z.boolean().optional(),
      defaultProductVisibility: z.boolean().optional(),
    })
    .optional(),
});
