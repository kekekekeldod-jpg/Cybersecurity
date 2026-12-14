import { createHmac } from 'node:crypto';
import { isRecord, safeString } from '../utils/validation.js';
import { clientIp } from '../utils/http.js';

// Browser-Geräte-IDs sind frei manipulierbare Daten. Niemals zur Authentifizierung nutzen.
export function normalizeFingerprint(raw) {
  if (!isRecord(raw) || typeof raw.deviceId !== 'string' || !/^[a-f0-9]{64}$/i.test(raw.deviceId)) return null;
  // Nur minimale, begrenzte Informationen; kein Canvas/GPU/uaData-Rohprofil.
  return { deviceId: raw.deviceId.toLowerCase(), language: safeString(raw.language, 32), platform: safeString(raw.platform, 64) };
}
export function fingerprintService(db, config) {
  const find = db.prepare('SELECT id FROM fingerprints WHERE user_id = ? AND device_id = ? ORDER BY id DESC LIMIT 1');
  const update = db.prepare('UPDATE fingerprints SET ip=?, fingerprint=?, user_agent=?, last_seen_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP, session_id=NULL WHERE id=? AND user_id=?');
  const insert = db.prepare('INSERT INTO fingerprints (ip,user_id,device_id,fingerprint,user_agent,risk_score) VALUES (?,?,?,?,?,0)');
  const record = db.transaction((req, userId, raw) => {
    if (!config.fingerprintEnabled || !Number.isSafeInteger(userId)) return;
    const fp = normalizeFingerprint(raw);
    if (!fp) return;
    // Kontogebundener HMAC: identische Browser-ID verschiedener Nutzer ergibt andere IDs.
    const device = createHmac('sha256', config.secret).update(`device:v1:${userId}:${fp.deviceId}`).digest('hex');
    const minimal = JSON.stringify({ language: fp.language, platform: fp.platform });
    const ip = clientIp(req), ua = safeString(req.get('User-Agent'), 256);
    const existing = find.get(userId, device);
    if (existing) update.run(ip, minimal, ua, existing.id, userId);
    else insert.run(ip, userId, device, minimal, ua);
  });
  return { record(req, userId, raw) { try { record(req, userId, raw); } catch { console.error('Optionale Telemetrie konnte nicht gespeichert werden'); } } };
}
