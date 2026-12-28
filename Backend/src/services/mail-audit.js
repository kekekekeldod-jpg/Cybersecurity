export function createMailAudit(db) {

  const insert = db.prepare(`
    INSERT INTO mail_audit (
      request_id,
      user_id,
      fingerprint_id,
      ip,
      recipient,
      event,
      smtp_message_id,
      reason
    )
    VALUES (
      @requestId,
      @userId,
      @fingerprintId,
      @ip,
      @recipient,
      @event,
      @smtpMessageId,
      @reason
    )
  `);

  function record({
    requestId,
    userId = null,
    fingerprintId = null,
    ip,
    recipient,
    event,
    smtpMessageId = null,
    reason = null
  }) {

    return insert.run({
      requestId,
      userId,
      fingerprintId,
      ip,
      recipient,
      event,
      smtpMessageId,
      reason
    });
  }

  // Empfängerbezogenes Versandlimit
  const reserve = db.prepare(`
    INSERT INTO mail_audit (
      request_id,
      user_id,
      fingerprint_id,
      ip,
      recipient,
      event
    )
    SELECT
      @requestId,
      @userId,
      @fingerprintId,
      @ip,
      @recipient,
      'verification_requested'

    WHERE (
      SELECT COUNT(*)
      FROM mail_audit
      WHERE recipient = @recipient
      AND event = 'verification_requested'
      AND created_at >= unixepoch() - @windowSeconds
    ) < @limit
  `);

  function reserveVerification({
    requestId,
    userId = null,
    fingerprintId = null,
    ip,
    recipient
  }) {

    const result = reserve.run({
      requestId,
      userId,
      fingerprintId,
      ip,
      recipient,
      windowSeconds: 15 * 60,
      limit: 2
    });

    return result.changes === 1;
  }

  return {
    record,
    reserveVerification
  };
}