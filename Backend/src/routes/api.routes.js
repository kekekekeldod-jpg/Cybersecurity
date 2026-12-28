import { Router } from 'express';
import { randomUUID } from 'node:crypto';

import {
  requireJson,
  limiter
} from '../middleware/security.js';

import {
  isRecord,
  validateMailParams
} from '../utils/validation.js';

import {
  clientIp,
  asyncRoute
} from '../utils/http.js';

export function apiRouter({
  auth,
  fingerprints,
  sessions,
  json,
  mailService,
  mailAudit,
  mailVerification
}) {

  const router = Router();

  // Prüfen, ob alle Mail-Services verfügbar sind.
  function mailReady() {
    return Boolean(
      mailService &&
      mailAudit &&
      mailVerification
    );
  }

  // Serverseitig bestimmte Informationen
  function auditContext(req, requestId, recipient) {

    const user = auth.currentUser(req);

    return {
      requestId,
      recipient,
      ip: clientIp(req),
      userId: user?.id ?? null,
      fingerprintId: null
    };
  }

  // Ergebnis eines bereits erfolgten SMTP-Aufrufs protokollieren.
  function recordOutcome(entry) {
    try {
      mailAudit.record(entry);
    } catch {
      console.error(
        'Mail-Audit-Ergebnis konnte nicht gespeichert werden'
      );
    }
  }

  function assertAccepted(info) {

    if (!info.accepted?.length || info.rejected?.length) {
      throw new Error('Nachricht nicht akzeptiert');
    }
  }

  function sendError(res, error, context, event) {

    const limited =
      error?.code === 'MAIL_QUOTA_EXCEEDED';

    recordOutcome({
      ...context,

      event: limited
        ? 'mail_blocked'
        : event,

      reason: limited
        ? 'MAIL_QUOTA_EXCEEDED'
        : 'SMTP_FAILED'
    });

    if (limited) {
      return res.status(429).json({
        error: 'Tägliches Versandlimit erreicht',
        dailyLimit: true
      });
    }

    console.error(
      'Mail-Versand fehlgeschlagen:',
      Number.isInteger(error?.responseCode)
        ? error.responseCode
        : 'SEND_FAILED'
    );

    return res.status(502).json({
      error: 'E-Mail konnte nicht gesendet werden'
    });
  }

  // ------------------------------------------
  // Bestehende Fingerprint-Route
  // ------------------------------------------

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

  // ------------------------------------------
  // SCHRITT 1: Bestätigungscode anfordern
  // ------------------------------------------

  router.post(
    '/email/send',
    limiter(15 * 60_000, 5),
    requireJson,
    json,
    sessions,

    asyncRoute(async (req, res) => {

      const result = validateMailParams(req.body);

      if (!result.ok) {
        return res.status(400).json({
          error: 'Ungültige Eingabe',
          field: result.field
        });
      }

      if (!mailReady()) {
        return res.status(503).json({
          error: 'Mail-Service nicht verfügbar'
        });
      }

      const requestId = randomUUID();
      const recipient = result.params.email;

      const context = auditContext(
        req,
        requestId,
        recipient
      );

      // Empfängerbezogenes Versandlimit
      if (!mailAudit.reserveVerification(context)) {

        mailAudit.record({
          ...context,
          event: 'mail_blocked',
          reason: 'RECIPIENT_RATE_LIMIT'
        });

        return res.status(429).json({
          error: 'Zu viele Anfragen an diese Adresse'
        });
      }

      // Formulardaten und Code vorübergehend speichern
      const startedAt = Date.now();
      const pending = mailVerification.create({
        requestId,
        params: result.params,
        ip: context.ip
      });

      let info;

      try {

        info = await mailService.sendVerificationMail({
          recipient,
          code: pending.code
        });

        assertAccepted(info);

      } catch (error) {

        // Nicht erfolgreich versendete Codes entfernen
        try {
          mailVerification.cancel(requestId);
        } catch {
          console.error(
            'Temporäre Anfrage konnte nicht gelöscht werden'
          );
        }

        return sendError(
          res,
          error,
          context,
          'verification_failed'
        );
      }

      recordOutcome({
        ...context,
        event: 'verification_sent',
        smtpMessageId: info.messageId ?? null
      });

      return res.status(202).json({
        ok: true,
        verificationRequired: true,
        expiresIn: Math.max(0, 900 - Math.ceil((Date.now() - startedAt) / 1000)),
        requestId
      });
    })
  );

  // ------------------------------------------
  // SCHRITT 2: Code bestätigen und E-Mail senden
  // ------------------------------------------

  router.post(
    '/email/confirm',
    limiter(15 * 60_000, 10),
    requireJson,
    json,
    sessions,

    asyncRoute(async (req, res) => {

      if (
        !isRecord(req.body) ||
        Object.keys(req.body).length !== 2 ||
        !Object.hasOwn(req.body, 'requestId') ||
        !Object.hasOwn(req.body, 'code')
      ) {
        return res.status(400).json({
          error: 'Ungültige Anfrage'
        });
      }

      if (!mailReady()) {
        return res.status(503).json({
          error: 'Mail-Service nicht verfügbar'
        });
      }

      const { requestId, code } = req.body;

      const confirmation = mailVerification.confirm(
        requestId,
        code
      );

      if (!confirmation.ok) {

        if (confirmation.recipient) {

          const context = auditContext(
            req,
            requestId,
            confirmation.recipient
          );

          mailAudit.record({
            ...context,
            event: 'verification_rejected',
            reason: confirmation.reason
          });
        }

        return res.status(400).json({
          error: 'Ungültiger oder abgelaufener Code',
          retryable: confirmation.reason === 'INVALID_CODE'
        });
      }

      const context = auditContext(
        req,
        requestId,
        confirmation.recipient
      );

      // Erfolgreiche Bestätigung protokollieren
      mailAudit.record({
        ...context,
        event: 'verification_confirmed'
      });

      // Versandversuch vor SMTP-Aufruf protokollieren
      mailAudit.record({
        ...context,
        event: 'mail_requested'
      });

      let info;

      try {

        info = await mailService.sendContactMail(
          confirmation
        );

        assertAccepted(info);

      } catch (error) {

        return sendError(
          res,
          error,
          context,
          'mail_failed'
        );
      }

      recordOutcome({
        ...context,
        event: 'mail_accepted',
        smtpMessageId: info.messageId ?? null
      });

      return res.status(200).json({
        ok: true
      });
    })
  );

  return router;
}