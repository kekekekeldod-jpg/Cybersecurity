import { Router } from 'express';
export function adminRouter(db) {
  const router = Router();
  // Zugriffsschutz wird beim Mounten des gesamten Routers erzwungen.
  const ips = db.prepare("SELECT ip, COUNT(*) AS hits FROM access_logs WHERE created_at > datetime('now','-1 hour') GROUP BY ip ORDER BY hits DESC LIMIT 20");
  const fingerprints = db.prepare('SELECT fingerprint, COUNT(*) AS seen FROM fingerprints GROUP BY fingerprint ORDER BY seen DESC LIMIT 20');
  const devices = db.prepare("SELECT device_id, COUNT(*) AS seen, MAX(last_seen_at) AS last_seen FROM fingerprints WHERE device_id IS NOT NULL AND device_id != '' GROUP BY device_id ORDER BY seen DESC LIMIT 50");
  const detail = db.prepare('SELECT id,ip,user_id,device_id,risk_score,user_agent,created_at,last_seen_at,fingerprint FROM fingerprints WHERE device_id=? ORDER BY id DESC LIMIT 100');
  router.get('/security/top-ips', (_req, res) => res.json(ips.all()));
  router.get('/security/top-fingerprints', (_req, res) => res.json(fingerprints.all()));
  router.get('/security/top-devices', (_req, res) => res.json(devices.all()));
  router.get('/security/device/:deviceId', (req, res) => {
    if (!req.params.deviceId || req.params.deviceId.length > 128) return res.status(400).json({ error: 'Ungültige Geräte-ID' });
    res.json(detail.all(req.params.deviceId));
  });
  return router;
}
