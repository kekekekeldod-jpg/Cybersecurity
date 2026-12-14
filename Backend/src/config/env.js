import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Alle relativen Pfade beziehen sich auf Backend/, nicht auf das SSH-Arbeitsverzeichnis.
export const backendRoot = fileURLToPath(new URL('../../', import.meta.url));
export function loadConfig() {
  dotenv.config({ path: path.join(backendRoot, '.env') });
  const number = (name, fallback, min, max) => {
    const n = Number(process.env[name] ?? fallback);
    if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`Ungültige Einstellung: ${name}`);
    return n;
  };
  const secret = process.env.SESSION_SECRET;
  // Der bereits erneuerte 64-stellige Hex-Schlüssel erfüllt diese Mindestanforderung.
  if (!secret || Buffer.byteLength(secret) < 32 || /^(.)\1+$/.test(secret)) throw new Error('SESSION_SECRET fehlt oder ist zu kurz');
  const origins = new Set((process.env.TRUSTED_ORIGINS ?? 'https://merdocyb25.com,https://www.merdocyb25.com').split(',').map(s => s.trim()));
  for (const origin of origins) {
    const u = new URL(origin);
    if (u.protocol !== 'https:' || u.origin !== origin) throw new Error('TRUSTED_ORIGINS muss exakte HTTPS-Origins enthalten');
  }
  return Object.freeze({
    port: number('PORT', 3000, 1, 65535), secret, origins,
    dbPath: path.resolve(backendRoot, (process.env.DB_PATH || 'data/user.db').trim()),
    frontendRoot: path.resolve(backendRoot, '../Frontend'),
    protectedRoot: path.resolve(backendRoot, '../Protected'),
    fingerprintEnabled: process.env.FINGERPRINT_ENABLED === 'true',
    accessDays: number('ACCESS_LOG_DAYS', 30, 1, 3650),
    loginDays: number('LOGIN_LOG_DAYS', 90, 1, 3650),
    fingerprintDays: number('FINGERPRINT_DAYS', 90, 1, 3650),
    sessionMs: 24 * 60 * 60 * 1000,
  });
}
