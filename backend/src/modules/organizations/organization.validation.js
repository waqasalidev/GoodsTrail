import { z } from 'zod';

export const updateOrgSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  industry: z.string().max(100).optional(),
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
