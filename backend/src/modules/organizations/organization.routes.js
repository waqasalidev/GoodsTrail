import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { authenticate, requirePermission, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS, ROLES } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { User } from '../users/user.model.js';
import * as orgService from './organization.service.js';
import {
  createOrgSchema,
  updateOrgSchema,
  updateMemberSchema,
  createInvitationSchema,
  acceptInvitationSchema,
  updateOnboardingSchema,
} from './organization.validation.js';

const router = Router();

// Accept invitation only requires an authenticated user identity (doesn't require pre-existing org membership in target org)
router.post(
  '/invitations/accept',
  validate(acceptInvitationSchema),
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : req.cookies?.accessToken;
    if (!token) throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) throw new AppError('User not found', 401, 'AUTH_INVALID_USER');

    const membership = await orgService.acceptInvitation(req.body.token, user);
    return sendSuccess(res, { message: 'Invitation accepted', data: membership });
  })
);

router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const orgs = await orgService.listUserOrganizations(req.user._id);
    return sendSuccess(res, { data: orgs });
  })
);

router.post(
  '/',
  validate(createOrgSchema),
  asyncHandler(async (req, res) => {
    const org = await orgService.createOrganizationForUser(req.user._id, req.body);
    return sendSuccess(res, { statusCode: 201, message: 'Organization created', data: org });
  })
);

router.get(
  '/current',
  requirePermission(PERMISSIONS.ORG_READ),
  asyncHandler(async (req, res) => {
    const org = await orgService.getOrganization(req.organizationId, req.user._id);
    return sendSuccess(res, { data: org });
  })
);

router.patch(
  '/current',
  requirePermission(PERMISSIONS.ORG_UPDATE),
  validate(updateOrgSchema),
  asyncHandler(async (req, res) => {
    const org = await orgService.updateOrganization(req.organizationId, req.body, req.user._id);
    return sendSuccess(res, { message: 'Organization updated', data: org });
  })
);

router.get(
  '/current/onboarding',
  requireRole(ROLES.OWNER),
  asyncHandler(async (req, res) => {
    const state = await orgService.getOnboardingState(req.organizationId);
    return sendSuccess(res, { data: state });
  })
);

router.patch(
  '/current/onboarding',
  requireRole(ROLES.OWNER),
  validate(updateOnboardingSchema),
  asyncHandler(async (req, res) => {
    const state = await orgService.updateOnboardingState(
      req.organizationId,
      req.body,
      req.user._id
    );
    return sendSuccess(res, { message: 'Onboarding progress saved', data: state });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const org = await orgService.getOrganization(req.params.id, req.user._id);
    return sendSuccess(res, { data: org });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.ORG_UPDATE),
  validate(updateOrgSchema),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const org = await orgService.updateOrganization(req.params.id, req.body, req.user._id);
    return sendSuccess(res, { message: 'Organization updated', data: org });
  })
);

router.post(
  '/:id/switch',
  asyncHandler(async (req, res) => {
    const result = await orgService.switchUserOrganization(req.user._id, req.params.id);
    return sendSuccess(res, { message: 'Switched organization', data: result });
  })
);

// Membership management
router.get(
  '/:id/members',
  requirePermission(PERMISSIONS.USERS_READ),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const members = await orgService.listMembers(req.params.id, req.user._id);
    return sendSuccess(res, { data: members });
  })
);

router.patch(
  '/:id/members/:memberId',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate(updateMemberSchema),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const member = await orgService.updateMember(
      req.params.id,
      req.params.memberId,
      req.body,
      req.user
    );
    return sendSuccess(res, { message: 'Member updated', data: member });
  })
);

router.delete(
  '/:id/members/:memberId',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const result = await orgService.removeMember(req.params.id, req.params.memberId, req.user);
    return sendSuccess(res, { message: 'Member removed', data: result });
  })
);

// Invitations
router.get(
  '/:id/invitations',
  requirePermission(PERMISSIONS.USERS_READ),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const items = await orgService.listInvitations(req.params.id);
    return sendSuccess(res, { data: items });
  })
);

router.post(
  '/:id/invitations',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate(createInvitationSchema),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const result = await orgService.createInvitation(req.params.id, req.body, req.user);
    return sendSuccess(res, { statusCode: 201, message: 'Invitation created', data: result });
  })
);

router.delete(
  '/:id/invitations/:invitationId',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  asyncHandler(async (req, res) => {
    if (req.params.id !== req.organizationId.toString()) {
      throw new AppError('Active organization context mismatch', 403, 'ORG_CONTEXT_MISMATCH');
    }
    const inv = await orgService.revokeInvitation(req.params.id, req.params.invitationId, req.user._id);
    return sendSuccess(res, { message: 'Invitation revoked', data: inv });
  })
);

export default router;
