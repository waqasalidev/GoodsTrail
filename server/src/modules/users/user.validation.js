import { z } from 'zod';
import { ROLES } from '../../utils/permissions.js';

export const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(Object.values(ROLES)).default(ROLES.EMPLOYEE),
  assignedWarehouses: z.array(z.string()).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(Object.values(ROLES)).optional(),
  isActive: z.boolean().optional(),
  assignedWarehouses: z.array(z.string()).optional(),
  customPermissions: z.array(z.string()).optional(),
});
