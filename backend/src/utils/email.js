import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let transporter = null;

const getTransporter = () => {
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

export const sendEmail = async ({ to, subject, html, text }) => {
  const mailer = getTransporter();
  if (!mailer) {
    if (env.nodeEnv !== 'test') {
      console.log(`[Email Fallback] To: ${to} | Subject: ${subject}`);
    }
    return { queued: false, fallback: true };
  }
  await mailer.sendMail({
    from: env.smtpFrom,
    to,
    subject,
    text,
    html,
  });
  return { queued: true };
};
