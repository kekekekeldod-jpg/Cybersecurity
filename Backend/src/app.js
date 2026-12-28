import express from 'express';

import {
  headers,
  limiter,
  requireTrustedOrigin
} from './middleware/security.js';

import { sessionMiddleware } from './middleware/session.js';
import { authorization } from './middleware/authorization.js';

import { loggingService } from './services/logging.js';
import { fingerprintService } from './services/fingerprint.js';
import { createPasswordService } from './services/password.js';

import {
  clientIp,
  noCache,
  notFound
} from './utils/http.js';

import { authRouter } from './routes/auth.routes.js';
import { apiRouter } from './routes/api.routes.js';
import { adminRouter } from './routes/admin.routes.js';

import {
  assertSafeStaticRoots,
  mountPages
} from './routes/pages.routes.js';

// Composition Root
export async function createApp(
  config,
  db,
  {
    mailService = null,
    mailAudit = null,
    mailVerification = null
  } = {}
) {

  assertSafeStaticRoots(config);

  const app = express();

  // Express konfigurieren
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.set('query parser', 'simple');

  // Sicherheitsheader
  app.use(headers());

  // Globales Rate Limiting
  app.use(limiter(60_000, 200));

  // Gesperrte IP-Adressen prüfen
  const blocked = db.prepare(`
    SELECT ip
    FROM blocked_ips
    WHERE ip = ?
    AND (
      expires_at IS NULL
      OR expires_at > CURRENT_TIMESTAMP
    )
  `);

  app.use((req, res, next) =>

    blocked.get(clientIp(req))

      ? res.status(403).json({
          error: 'Zugriff verweigert'
        })

      : next()
  );

  // Bestehende Services initialisieren
  const sessions = sessionMiddleware(db, config);
  const auth = authorization(db, config);
  const logging = loggingService(db);
  const fingerprints = fingerprintService(db, config);

  const passwords = await createPasswordService();

  // HTTP-Anfragen protokollieren
  app.use(logging.requestLogger);

  // Origin-Prüfung
  const origin = requireTrustedOrigin(config.origins);

  // JSON-Parser
  const json = express.json({
    limit: '64kb',
    strict: true,
    inflate: false
  });

  // Authentifizierungs-Routen
  app.use(
    '/auth',
    noCache,
    origin,
    authRouter({
      db,
      passwords,
      logging,
      auth,
      fingerprints,
      sessions,
      json
    }),
    notFound
  );

  // API-Routen inklusive Mail-Services
  app.use(
    '/api',
    noCache,
    origin,
    apiRouter({
      auth,
      fingerprints,
      sessions,
      json,

      mailService,
      mailAudit,
      mailVerification
    }),
    notFound
  );

  // Geschützte Administrator-Routen
  app.use(
    '/admin',
    noCache,
    origin,
    sessions,
    auth.requireAdmin,
    adminRouter(db),
    notFound
  );

  // Statische und geschützte Webseiten
  mountPages(app, config, sessions, auth);

  // Zentrale Fehlerbehandlung
  app.use((err, _req, res, next) => {

    if (res.headersSent) {
      return next(err);
    }

    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Anfrage zu groß'
      });
    }

    if (err.status === 400 || err.status === 415) {
      return res.status(err.status).json({
        error: 'Ungültige Anfrage'
      });
    }

    if (err.status === 404 || err.status === 403) {
      return res.status(err.status).json({
        error: 'Nicht verfügbar'
      });
    }

    console.error(
      'Interner Fehler:',
      err.code || err.name || 'Error'
    );

    return res.status(500).json({
      error: 'Interner Fehler'
    });
  });

  return app;
}