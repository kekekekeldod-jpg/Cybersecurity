// Einstiegspunkt für PM2. Fachlogik befindet sich in src/.
import http from 'node:http';
import { loadConfig } from './src/config/env.js';
import { openDatabase } from './src/db/database.js';
import { createApp } from './src/app.js';
import { startRetention } from './src/services/retention.js';

// Neue DB/WAL-Dateien und lokale Dateien nicht für andere Systemnutzer öffnen.
process.umask(0o077);
let db;
try {
  const config = loadConfig();
  db = openDatabase(config.dbPath);
  const app = await createApp(config, db);
  const server = http.createServer({ requestTimeout: 30_000, headersTimeout: 10_000, keepAliveTimeout: 5_000, maxHeaderSize: 16_384 }, app);
  server.maxRequestsPerSocket = 1000;
  const stopRetention = startRetention(db, config);
  server.on('error', error => { console.error('HTTP-Serverfehler:', error.code || error.name); process.exit(1); });
  server.listen(config.port, '127.0.0.1', () => console.info(`Backend läuft auf 127.0.0.1:${config.port}`));
  // PM2 sendet beim Neustart SIGINT. Laufende Requests erhalten kurz Zeit zum Abschluss.
  let stopping = false;
  function shutdown() {
    if (stopping) return;
    stopping = true;
    stopRetention();
    const deadline = setTimeout(() => process.exit(1), 1200);
    deadline.unref();
    server.close(() => { db.close(); process.exit(0); });
    server.closeIdleConnections();
  }
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch (error) {
  console.error('Backend-Start fehlgeschlagen:', error.code || error.message);
  if (db?.open) db.close();
  process.exit(1);
}
