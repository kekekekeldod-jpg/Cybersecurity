// Semaphore ohne Warteschlange: maximal limit teure Operationen pro Node-Prozess.
// null signalisiert Überlastung, false dagegen ein falsches Passwort.
export function createConcurrencyLimiter(limit = 2) {
  if (!Number.isInteger(limit) || limit < 1) throw new TypeError('Ungültiges Limit');
  let active = 0;
  return async operation => {
    if (active >= limit) return null;
    active++;
    try { return await operation(); }
    finally { active--; }
  };
}
