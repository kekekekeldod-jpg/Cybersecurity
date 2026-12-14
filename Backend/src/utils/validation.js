// Nur Strings akzeptieren: keine implizite Objekt-Konvertierung aus Client-JSON.
export const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export const safeString = (value, max = 256) => typeof value === 'string' ? value.slice(0, max) : '';
export function normalizeEmail(value) {
  if (typeof value !== 'string' || value.length > 1024) return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@\x00-\x1f\x7f]+@[^\s@\x00-\x1f\x7f]+\.[^\s@\x00-\x1f\x7f]+$/.test(email) ? email : null;
}
export function isNewPassword(value) {
  if (typeof value !== 'string' || value.length > 256) return false;
  const n = Array.from(value).length;
  return n >= 15 && n <= 128;
}
// Altkonten behalten ihre bisherigen Passwörter; die Request-Grenze begrenzt Alt-Eingaben.
export const isLoginPassword = value => typeof value === 'string' && value.length > 0 && Buffer.byteLength(value) <= 64 * 1024;

// Historische Registrierungen prüften nur @. Login darf solche Konten nicht aussperren.
export function normalizeLoginEmail(value) {
  if (typeof value !== 'string' || Buffer.byteLength(value) > 64 * 1024) return null;
  return value.trim().toLowerCase() || null;
}
