import { z } from 'zod';
import { ROLES } from '../../utils/permissions.js';

export const createOrgSchema = z.object({
  name: z.string().min(2).max(120),
  industry: z.string().max(100).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(40).optional(),
});

export const updateOrgSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  industry: z.string().max(100).optional(),
  logoUrl: z.string().url().optional().or(z.literal('')),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(40).optional(),
  address: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      postalCode: z.string().optional(),
    })
    .optional(),
  settings: z
    .object({
      allowNegativeStock: z.boolean().optional(),
      defaultAllocationStrategy: z.enum(['FEFO', 'FIFO']).optional(),
      currency: z.string().max(10).optional(),
      lowStockAlertEnabled: z.boolean().optional(),
      expiryAlertDays: z.number().int().min(1).max(365).optional(),
    })
    .optional(),
});

export const updateMemberSchema = z.object({
  role: z.enum([
    ROLES.OWNER,
    ROLES.ADMIN,
    ROLES.MANAGER,
    ROLES.WAREHOUSE_MANAGER,
    ROLES.EMPLOYEE,
    ROLES.VIEWER,
  ]).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  permissions: z.array(z.string()).optional(),
});

export const createInvitationSchema = z.object({
  email: z.string().email(),
  role: z
    .enum([
      ROLES.ADMIN,
      ROLES.MANAGER,
      ROLES.WAREHOUSE_MANAGER,
      ROLES.EMPLOYEE,
      ROLES.VIEWER,
    ])
    .default(ROLES.EMPLOYEE),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(10),
});

export const updateOnboardingSchema = z.object({
  currentStep: z.number().int().min(1).max(6).optional(),
  completedStep: z.number().int().min(1).max(6).optional(),
  skippedStep: z.number().int().min(1).max(6).optional(),
  isCompleted: z.boolean().optional(),
  defaultWarehouseId: z.string().optional().nullable(),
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
