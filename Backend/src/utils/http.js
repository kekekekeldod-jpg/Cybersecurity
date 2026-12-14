// Express wertet die von Nginx bereinigte Proxy-Kette aus. Keine rohen XFF-Header.
export const clientIp = req => req.ip || req.socket.remoteAddress || '';
export function noCache(_req, res, next) {
  res.set('Cache-Control', 'no-store, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
}
// Express 4 leitet Promise-Fehler nicht automatisch weiter.
export const asyncRoute = fn => (req, res, next) => Promise.resolve().then(() => fn(req, res, next)).catch(next);
export const notFound = (_req, res) => res.status(404).json({ error: 'Nicht gefunden' });
