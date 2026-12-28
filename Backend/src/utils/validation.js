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

// Genau ein Postfach, keine Adresslisten oder Anzeigenamen.
export function isMailAddress(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  return local.length <= 64 &&
    /^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*$/i.test(local) &&
    domain.includes('.') &&
    domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

export function validateMailParams(input) {
  const invalid = (field) => ({
    ok: false,
    field
  });

  if (!isRecord(input)) {
    return invalid('params');
  }

  const limits = {
    name: 100,
    email: 254,
    phone: 40,
    date: 16,
    age: 20,
    richtung: 20,
    textarea: 3000
  };

  const params = {};

  if (Object.keys(input).some(
    key => !Object.hasOwn(limits, key)
  )) {
    return invalid('params');
  }

  for (const [field, max] of Object.entries(limits)) {
    const value = input[field];

    if (typeof value !== 'string' || value.length > max) {
      return invalid(field);
    }

    if (value.includes('\0')) {
      return invalid(field);
    }

    if (field !== 'textarea' && /[\x00-\x1f\x7f]/.test(value)) {
      return invalid(field);
    }

    params[field] = value.trim();
  }

  if (
    !normalizeEmail(params.email) ||
    !isMailAddress(params.email)
  ) {
    return invalid('email');
  }

  if (
    params.phone &&
    (!/^[+]?[0-9(). -]+$/.test(params.phone) || !/[0-9]/.test(params.phone))
  ) {
    return invalid('phone');
  }

  if (!['', 'unter 18', '18-32', '33-40', 'Über 40'].includes(params.age)) {
    return invalid('age');
  }

  if (!['', 'Software', 'Hardware'].includes(params.richtung)) {
    return invalid('richtung');
  }

  if (params.date) {
    const date = new Date(params.date + 'Z');

    if (
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(params.date) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 16) !== params.date
    ) {
      return invalid('date');
    }
  }

  return {
    ok: true,
    params
  };
}
