import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

export function headers() {
  // Die CSP bleibt für das vorhandene Frontend (EmailJS und Inline-CSS) kompatibel.
  // HSTS setzt Nginx. Die anderen Header bleiben auch am Backend aktiv.
  return helmet({ hsts: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    contentSecurityPolicy: { useDefaults: true, directives: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'", 'https://cdn.jsdelivr.net', 'https://cdn.emailjs.com'],
      connectSrc: ["'self'", 'https://api.emailjs.com'], imgSrc: ["'self'", 'data:'],
      styleSrc: ["'self'", "'unsafe-inline'"], objectSrc: ["'none'"], baseUri: ["'self'"],
      frameAncestors: ["'self'"], upgradeInsecureRequests: [],
    } },
  });
}
// Harter Limiter vor Body-Parser, Sessions und Datenbank-Logs.
// Standard-Keygenerator von express-rate-limit berücksichtigt IPv6-Netze.
export function limiter(windowMs, limit) {
  return rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
    message: { error: 'Zu viele Anfragen. Bitte später erneut versuchen.' } });
}
export function requireTrustedOrigin(origins) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    // Browser können Origin nicht beliebig setzen; dies ist CSRF-Schutz, keine API-Authentifizierung.
    if (!req.secure || !origins.has(req.get('Origin')) || req.get('Sec-Fetch-Site') === 'cross-site') {
      return res.status(403).json({ error: 'Unzulässige Anfrageherkunft' });
    }
    next();
  };
}
export function requireJson(req, res, next) {
  if (!req.is('application/json')) return res.status(415).json({ error: 'Content-Type application/json erforderlich' });
  next();
}
