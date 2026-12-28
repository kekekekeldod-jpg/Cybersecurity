import { Router } from 'express';
import { requireJson, limiter } from '../middleware/security.js';
import { validateMailParams } from '../utils/validation.js';

export function apiRouter({
  auth,
  fingerprints,
  sessions,
  json,
  mailService
}) {
  const router = Router();

  // Fingerprint
  router.post(
    '/fingerprint',
    limiter(60_000, 15),
    requireJson,
    json,
    sessions,
    (req, res) => {
      const user = auth.currentUser(req);

      if (user) {
        fingerprints.record(req, user.id, req.body);
      }

      res.json({ ok: true });
    }
  );

  // E-Mail-Versand
  router.post(
    '/email/send',
    limiter(15 * 60_000, 5),
    requireJson,
    json,
    async (req, res) => {

      const result = validateMailParams(req.body);

      if (!result.ok) {
        return res.status(400).json({
          error: 'Ungültige Eingabe',
          field: result.field
        });
      }

      if (!mailService) {
        return res.status(503).json({
          error: 'Mail-Service nicht verfügbar'
        });
      }

      try {
        const info = await mailService.sendContactMail(
          result.params
        );

        if (!info.accepted?.length || info.rejected?.length) {
          throw new Error('Nachricht nicht akzeptiert');
        }

        return res.status(200).json({
          ok: true
        });

      } catch (error) {

  if (error.code === 'MAIL_QUOTA_EXCEEDED') {
    return res.status(429).json({
      error: 'Tägliches Versandlimit erreicht'
    });
  }

  console.error(
    'Mail-Versand fehlgeschlagen:',
    error.code || error.name,
    error.responseCode || ''
  );

  return res.status(502).json({
    error: 'E-Mail konnte nicht gesendet werden'
  });
}
    }
  );

  return router;
}