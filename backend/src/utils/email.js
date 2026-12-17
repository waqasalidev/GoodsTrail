import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

const getSmtpTransporter = () => {
  if (transporter) return transporter;
  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: {
        user: env.smtpUser,
        pass: env.smtpPass,
      },
    });
  }
  return transporter;
};

export const getEmailProviderStatus = () => {
  if (env.resendApiKey) {
    return {
      configured: true,
      provider: 'resend',
      from: env.resendFrom || env.smtpFrom,
      mode: 'live',
    };
  }
  if (env.smtpHost && env.smtpUser && env.smtpPass) {
    return {
      configured: true,
      provider: 'smtp',
      host: env.smtpHost,
      port: env.smtpPort,
      from: env.smtpFrom,
      mode: 'live',
    };
  }
  return {
    configured: false,
    provider: 'none',
    mode: 'development_fallback',
    message: 'No SMTP or Resend credentials configured. Emails are logged locally and not delivered.',
  };
};

export const renderEmailTemplate = (templateName, vars = {}) => {
  const safe = (v) => String(v ?? '').replace(/[<>]/g, '');
  const templates = {
    invitation: {
      subject: `You are invited to ${safe(vars.organizationName || 'TraceFlow')}`,
      text: `You have been invited to join ${safe(vars.organizationName)} as ${safe(vars.role)}. Accept at: ${safe(vars.inviteUrl)}`,
      html: `<h2>Organization Invitation</h2><p>You have been invited to join <strong>${safe(vars.organizationName)}</strong> as <strong>${safe(vars.role)}</strong>.</p><p><a href="${safe(vars.inviteUrl)}">Accept Invitation</a></p>`,
    },
    password_reset: {
      subject: 'TraceFlow Password Reset Request',
      text: `Reset your password using this link: ${safe(vars.resetUrl)}`,
      html: `<h2>Password Reset</h2><p>Click the link below to reset your password (expires in 1 hour):</p><p><a href="${safe(vars.resetUrl)}">Reset Password</a></p>`,
    },
    test: {
      subject: 'TraceFlow Integration Test Email',
      text: `This is a test email from TraceFlow (${safe(vars.organizationName || 'System')}).`,
      html: `<h2>TraceFlow Email Test</h2><p>Your email integration is active for <strong>${safe(vars.organizationName || 'System')}</strong>.</p>`,
    },
  };
  return templates[templateName] || {
    subject: safe(vars.subject || 'TraceFlow Notification'),
    text: safe(vars.text || ''),
    html: `<p>${safe(vars.text || '')}</p>`,
  };
};

export const sendEmail = async ({ to, subject, html, text }) => {
  if (env.resendApiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: env.resendFrom || env.smtpFrom,
          to: Array.isArray(to) ? to : [to],
          subject,
          html,
          text,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          delivered: false,
          queued: false,
          provider: 'resend',
          error: data?.message || `Resend HTTP ${response.status}`,
        };
      }
      return { delivered: true, queued: true, provider: 'resend', messageId: data.id };
    } catch (err) {
      return { delivered: false, queued: false, provider: 'resend', error: err.message };
    }
  }

  const mailer = getSmtpTransporter();
  if (!mailer) {
    if (env.nodeEnv !== 'test') {
      console.log(`[Email Fallback] To: ${to} | Subject: ${subject}`);
    }
    return { delivered: false, queued: false, fallback: true, provider: 'none' };
  }

  try {
    const info = await mailer.sendMail({
      from: env.smtpFrom,
      to,
      subject,
      text,
      html,
    });
    const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
    return {
      delivered: accepted,
      queued: accepted,
      provider: 'smtp',
      messageId: info.messageId,
    };
  } catch (err) {
    return { delivered: false, queued: false, provider: 'smtp', error: err.message };
  }
};
