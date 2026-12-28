import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';

export function headers() {
  // HSTS wird durch Nginx gesetzt.
  return helmet({
    hsts: false,

    crossOriginOpenerPolicy: {
      policy: 'same-origin-allow-popups'
    },

    crossOriginResourcePolicy: {
      policy: 'same-origin'
    },

    contentSecurityPolicy: {
      useDefaults: true,

      directives: {
        defaultSrc: ["'self'"],

        scriptSrc: [
          "'self'",
          'https://cdn.jsdelivr.net'
        ],

        connectSrc: ["'self'"],

        imgSrc: ["'self'", 'data:'],

        styleSrc: ["'self'", "'unsafe-inline'"],

        objectSrc: ["'none'"],

        baseUri: ["'self'"],

        frameAncestors: ["'self'"],

        upgradeInsecureRequests: []
      }
    }
  });
}

// Rate Limiting
export function limiter(windowMs, limit) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,

    message: {
      error: 'Zu viele Anfragen. Bitte später erneut versuchen.'
    }
  });
}

// Schutz gegen unzulässige Anfrageherkunft
export function requireTrustedOrigin(origins) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      return next();
    }

    if (
      !req.secure ||
      !origins.has(req.get('Origin')) ||
      req.get('Sec-Fetch-Site') === 'cross-site'
    ) {
      return res.status(403).json({
        error: 'Unzulässige Anfrageherkunft'
      });
    }

    next();
  };
}

// Ausschließlich JSON-Anfragen akzeptieren
export function requireJson(req, res, next) {
  if (!req.is('application/json')) {
    return res.status(415).json({
      error: 'Content-Type application/json erforderlich'
    });
  }

  next();
}