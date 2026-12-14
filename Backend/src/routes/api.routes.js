import { Router } from 'express';
import { requireJson, limiter } from '../middleware/security.js';

export function apiRouter({ auth, fingerprints, sessions, json }) {
  const router = Router();
  router.post('/fingerprint', limiter(60_000, 15), requireJson, json, sessions, (req, res) => {
    const user = auth.currentUser(req);
    // Frontend ruft diese Route bereits beim Seitenaufruf auf. Anonyme Aufrufe
    // bleiben kompatibel, erzeugen aber keine Datenbankzeilen und keine Sessions.
    if (user) fingerprints.record(req, user.id, req.body);
    res.json({ ok: true });
  });
  return router;
}
