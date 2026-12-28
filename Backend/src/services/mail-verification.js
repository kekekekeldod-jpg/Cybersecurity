import {
  randomInt,
  createHmac,
  timingSafeEqual
} from 'node:crypto';

export function createMailVerification(db, secret) {

  if (
    typeof secret !== 'string' ||
    Buffer.byteLength(secret) < 32
  ) {
    throw new Error('Verification-Secret ungültig');
  }

  const insert = db.prepare(`
    INSERT INTO mail_pending (
      id,
      recipient,
      params_json,
      code_hash,
      source_ip,
      expires_at
    )
    VALUES (?, ?, ?, ?, ?, unixepoch() + 900)
  `);

  const find = db.prepare(`
    SELECT *,
      expires_at <= unixepoch() AS expired
    FROM mail_pending
    WHERE id = ?
  `);

  const increment = db.prepare(`
    UPDATE mail_pending
    SET attempts = attempts + 1
    WHERE id = ?
  `);

  const remove = db.prepare(`
    DELETE FROM mail_pending
    WHERE id = ?
  `);

  function hashCode(requestId, code) {
    return createHmac('sha256', secret)
      .update('mail-verification:v1\0')
      .update(requestId)
      .update('\0')
      .update(code)
      .digest('hex');
  }

  function create({ requestId, params, ip }) {

    const code = randomInt(0, 1_000_000)
      .toString()
      .padStart(6, '0');

    const codeHash = hashCode(requestId, code);

    insert.run(
      requestId,
      params.email,
      JSON.stringify(params),
      codeHash,
      ip
    );

    return {
      requestId,
      code
    };
  }

  const confirmTransaction = db.transaction(
    (requestId, code) => {

      const pending = find.get(requestId);

      if (!pending) {
        return {
          ok: false,
          reason: 'NOT_FOUND'
        };
      }

      if (pending.expired || pending.attempts >= 5) {

        remove.run(requestId);

        return {
          ok: false,
          reason: 'EXPIRED',
          recipient: pending.recipient
        };
      }

      const expected = Buffer.from(
        pending.code_hash,
        'hex'
      );

      const received = Buffer.from(
        hashCode(requestId, code),
        'hex'
      );

      const matches =
        expected.length === received.length &&
        timingSafeEqual(expected, received);

      if (!matches) {

        if (pending.attempts + 1 >= 5) {
          remove.run(requestId);
        } else {
          increment.run(requestId);
        }

        return {
          ok: false,
          reason: pending.attempts >= 4 ? 'ATTEMPTS_EXHAUSTED' : 'INVALID_CODE',
          recipient: pending.recipient
        };
      }

      const params = JSON.parse(pending.params_json);

      // Code nur einmal verwendbar machen
      remove.run(requestId);

      return {
        ok: true,
        params,
        recipient: pending.recipient,
        sourceIp: pending.source_ip
      };
    }
  );

  function confirm(requestId, code) {

    if (
      typeof requestId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId) ||
      typeof code !== 'string' ||
      !/^\d{6}$/.test(code)
    ) {
      return {
        ok: false,
        reason: 'INVALID_INPUT'
      };
    }

    return confirmTransaction.immediate(requestId, code);
  }

  function cancel(requestId) {
    return remove.run(requestId);
  }

  return {
    create,
    confirm,
    cancel
  };
}