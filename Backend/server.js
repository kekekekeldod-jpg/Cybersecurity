// Einstiegspunkt für PM2.
import http from 'node:http';
import { loadConfig } from './src/config/env.js';
import { openDatabase } from './src/db/database.js';
import { createApp } from './src/app.js';
import { startRetention } from './src/services/retention.js';
import { createSmtpTransport } from './src/config/smtp.js';
import { createMailService } from './src/services/mail.js';
import { createMailQuota } from './src/services/mail-quota.js';


// Neue Dateien vor Zugriffen anderer Systemnutzer schützen.
process.umask(0o077);

let db;

try {
  const config = loadConfig();

db = openDatabase(config.dbPath);

let mailService = null;

if (process.env.MAIL_ENABLED === 'true') {

  const from = process.env.MAIL_FROM;
  const to = process.env.MAIL_TO;

  if (!from || !to) {
    throw new Error('Mail-Konfiguration unvollständig');
  }

  const dailyLimit = Number(
    process.env.MAIL_DAILY_LIMIT ?? '20'
  );

  const quota = createMailQuota(db, dailyLimit);

  const transporter = createSmtpTransport();

  mailService = createMailService({
    transporter,
    from,
    to,
    quota
  });

  console.info(
    `Mail-Service initialisiert. Tageslimit: ${dailyLimit}`
  );

} else {
  console.info('Mail-Service deaktiviert');
}

const app = await createApp(config, db, {
  mailService
});

  const server = http.createServer({
    requestTimeout: 30_000,
    headersTimeout: 10_000,
    keepAliveTimeout: 5_000,
    maxHeaderSize: 16_384
  }, app);

  server.maxRequestsPerSocket = 1000;

  const stopRetention = startRetention(db, config);

  server.on('error', error => {
    console.error(
      'HTTP-Serverfehler:',
      error.code || error.name
    );

    process.exit(1);
  });

  server.listen(config.port, '127.0.0.1', () => {
    console.info(
      `Backend läuft auf 127.0.0.1:${config.port}`
    );
  });

  // Graceful Shutdown
  let stopping = false;

  function shutdown() {
    if (stopping) return;

    stopping = true;

    stopRetention();

    const deadline = setTimeout(
      () => process.exit(1),
      1200
    );

    deadline.unref();

    server.close(() => {
      db.close();
      process.exit(0);
    });

    server.closeIdleConnections();
  }

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);

} catch (error) {
  console.error(
    'Backend-Start fehlgeschlagen:',
    error.code || error.message
  );

  if (db?.open) {
    db.close();
  }

  process.exit(1);
}