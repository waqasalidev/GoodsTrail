import { env } from '../../config/env.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as authService from './auth.service.js';

const setRefreshCookie = (res, token) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
};

export const register = asyncHandler(async (req, res) => {
  const result = await authService.registerOrganizationAndOwner(req.body, {
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });
  setRefreshCookie(res, result.refreshToken);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Organization and owner account created',
    data: {
      user: result.user,
      organization: result.organization,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      verificationToken: result.verificationToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body, {
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });
  setRefreshCookie(res, result.refreshToken);
  return sendSuccess(res, {
    message: 'Logged in successfully',
    data: {
      user: result.user,
      organization: result.organization,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  const result = await authService.refreshAuthTokens(token, {
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  });
  setRefreshCookie(res, result.refreshToken);
  return sendSuccess(res, {
    message: 'Tokens refreshed',
    data: {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  await authService.logoutUser(token);
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  return sendSuccess(res, { message: 'Logged out successfully' });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAllSessions(req.user._id);
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  return sendSuccess(res, { message: 'All sessions revoked' });
});

export const me = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    data: {
      user: req.user,
    },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const user = await authService.updateMyProfile(req.user._id, req.body);
  return sendSuccess(res, { message: 'Profile updated', data: { user } });
});

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changeUserPassword(req.user._id, req.body);
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  return sendSuccess(res, { message: 'Password changed successfully', data: result });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset(req.body.email);
  return sendSuccess(res, {
    message: 'If that email exists, a reset token has been sent',
    data: result,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPasswordWithToken(req.body);
  return sendSuccess(res, { message: 'Password reset successfully', data: result });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const result = await authService.verifyEmailToken(req.body.token);
  return sendSuccess(res, { message: 'Email verified successfully', data: result });
});
