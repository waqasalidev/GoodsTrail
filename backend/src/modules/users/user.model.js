import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../../utils/permissions.js';

const userSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.EMPLOYEE,
    },
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Role',
    },
    customPermissions: {
      type: [String],
      default: [],
    },
    assignedWarehouses: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Warehouse',
      },
    ],
    accountStatus: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'PENDING'],
      default: 'ACTIVE',
      index: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: String,
      select: false,
    },
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
    },
    preferences: {
      timezone: { type: String, default: 'UTC' },
      dateFormat: { type: String, default: 'YYYY-MM-DD' },
      locale: { type: String, default: 'en-US' },
      inAppNotifications: { type: Boolean, default: true },
      emailNotifications: {
        lowStock: { type: Boolean, default: true },
        orderUpdates: { type: Boolean, default: true },
        recalls: { type: Boolean, default: true },
        expiryAlerts: { type: Boolean, default: true },
      },
      dashboardDefaultRange: { type: String, default: '30d' },
    },
  },
  { timestamps: true }
);

userSchema.index({ organizationId: 1, email: 1 });
userSchema.index({ organizationId: 1, role: 1 });

userSchema.methods.comparePassword = async function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.statics.hashPassword = async function hashPassword(plain) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plain, salt);
};

export const User = mongoose.model('User', userSchema);
