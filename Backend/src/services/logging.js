import { clientIp } from '../utils/http.js';
import { safeString } from '../utils/validation.js';

export function loggingService(db) {
  const access = db.prepare('INSERT INTO access_logs (ip,path,method,user_agent,status,response_time_ms,user_id) VALUES (?,?,?,?,?,?,?)');
  const login = db.prepare('INSERT INTO login_logs (user_id,email_attempt,success,ip,user_agent) VALUES (?,?,?,?,?)');
  // Keine Session-ID, Cookies, Passwörter, Fingerprints, Referer oder URL-Querys speichern.
  function requestLogger(req, res, next) {
    const start = Date.now();
    const p = req.path;
    // Statische Assets nicht doppelt (Nginx + SQLite) protokollieren.
    const tracked = /^\/(auth|api|admin|member)(\/|$)/i.test(p) || p === '/' || /\.html$/i.test(p);
    if (tracked) res.once('finish', () => {
      try { access.run(clientIp(req), safeString(p, 512), req.method, safeString(req.get('User-Agent'), 256), res.statusCode, Date.now() - start, req.user?.id ?? null); }
      catch { console.error('Zugriffsprotokoll konnte nicht gespeichert werden'); }
    });
    next();
  }
  function logLogin(req, email, userId, success) {
    // Fehlschläge nicht verschlucken: sonst wäre der DB-basierte Schutz unzuverlässig.
    login.run(userId ?? null, email, success ? 1 : 0, clientIp(req), safeString(req.get('User-Agent'), 256));
  }
  return { requestLogger, logLogin };
}
