import nodemailer from 'nodemailer';

export function createSmtpTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (
    host !== 'smtp-relay.brevo.com' ||
    port !== 587 ||
    !user ||
    !pass
  ) {
    throw new Error('Ungültige SMTP-Konfiguration');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: false,
    requireTLS: true,

    auth: {
      user,
      pass
    },

    tls: {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true
    },

    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,

    disableFileAccess: true,
    disableUrlAccess: true
  });
}