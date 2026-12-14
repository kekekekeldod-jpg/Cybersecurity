import { Router } from 'express';
import { asyncRoute, clientIp } from '../utils/http.js';
import { normalizeEmail, normalizeLoginEmail, isNewPassword, isLoginPassword } from '../utils/validation.js';
import { requireJson, limiter } from '../middleware/security.js';
import { cookieFlags, regenerate, save, destroy } from '../middleware/session.js';

const unavailable = res => res.set('Retry-After', '2').status(503).json({ error: 'Server ausgelastet. Bitte erneut versuchen.' });
export function authRouter({ db, passwords, logging, auth, fingerprints, sessions, json }) {
  const router = Router();
  const insert = db.prepare('INSERT INTO users (email,password_hash) VALUES (?,?) ON CONFLICT(email) DO NOTHING');
  const find = db.prepare('SELECT id,password_hash FROM users WHERE email = ?');
  const byIpEmail = db.prepare("SELECT COUNT(*) AS n FROM login_logs WHERE ip=? AND email_attempt=? AND success=0 AND timestamp > datetime('now','-10 minutes')");
  const byEmail = db.prepare("SELECT COUNT(*) AS n FROM login_logs WHERE email_attempt=? AND success=0 AND timestamp > datetime('now','-15 minutes')");
  const loginLimit = limiter(15 * 60_000, 20);
  const registerLimit = limiter(15 * 60_000, 5);

  router.post('/register', registerLimit, requireJson, json, asyncRoute(async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email) return res.status(400).json({ error: 'Ungültige E-Mail-Adresse' });
    if (!isNewPassword(password)) return res.status(400).json({ error: 'Passwort muss 15 bis 128 Zeichen enthalten' });
    const hash = await passwords.hash(password);
    if (hash === null) return unavailable(res);
    // Gleiche Antwort bei vorhandener und neuer Adresse; existierendes Passwort bleibt unverändert.
    // Kein userId im Response, weil diese Information Kontoexistenz verraten würde.
    insert.run(email, hash);
    return res.status(200).json({ ok: true, message: 'Anfrage verarbeitet. Falls das Konto besteht, kannst du dich anmelden.' });
  }));

  router.post('/login', loginLimit, requireJson, json, sessions, asyncRoute(async (req, res) => {
    const email = normalizeLoginEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || !isLoginPassword(password)) return res.status(400).json({ error: 'Ungültige E-Mail oder Passwort' });
    // IP+Konto und zusätzlich kontoübergreifend über mehrere Quell-IPs begrenzen.
    // Diese Sperre kann absichtlich ausgelöst werden; siehe README (MFA/Recovery fehlen).
    if (byIpEmail.get(clientIp(req), email).n >= 5 || byEmail.get(email).n >= 25) {
      return res.set('Retry-After', '900').status(429).json({ error: 'Zu viele Login-Versuche. Bitte später erneut versuchen.' });
    }
    const user = find.get(email);
    // Auch bei unbekannter Adresse Argon2 ausführen. Kein Timing-Gleichheitsversprechen.
    const ok = await passwords.verify(user?.password_hash, password);
    if (ok === null) return unavailable(res);
    if (!user || !ok) {
      logging.logLogin(req, email, user?.id, false);
      return res.status(401).json({ error: 'Ungültige E-Mail oder Passwort' });
    }
    // Erst nach erfolgreicher Prüfung neue Session-ID erzeugen; Save-Fehler abwarten.
    await regenerate(req);
    req.session.userId = user.id;
    req.session.email = email;
    req.session.authenticatedAt = Date.now();
    try { logging.logLogin(req, email, user.id, true); await save(req); }
    catch (error) { await destroy(req).catch(() => {}); throw error; }
    req.user = { id: user.id };
    fingerprints.record(req, user.id, req.body?.fingerprint);
    return res.json({ ok: true, email });
  }));
  router.post('/logout', sessions, asyncRoute(async (req, res) => {
    await destroy(req);
    res.clearCookie('sid', cookieFlags);
    res.json({ ok: true });
  }));
  // Vorher versehentlich entfernte Route wiederhergestellt.
  router.get('/whoami', sessions, (req, res) => {
    const user = auth.currentUser(req);
    res.json(user ? { ok: true, email: user.email } : { ok: false });
  });
  return router;
}
