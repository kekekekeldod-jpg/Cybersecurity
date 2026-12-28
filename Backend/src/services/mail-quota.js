export function createMailQuota(db, dailyLimit = 20) {

  if (
    !Number.isSafeInteger(dailyLimit) ||
    dailyLimit < 1
  ) {
    throw new Error('Ungültiges tägliches Versandlimit');
  }

  const consume = db.prepare(`
    INSERT INTO mail_send_quota (
      id,
      utc_day,
      attempts
    )
    VALUES (1, date('now'), 1)

    ON CONFLICT(id) DO UPDATE SET
      attempts = CASE
        WHEN mail_send_quota.utc_day = excluded.utc_day
        THEN mail_send_quota.attempts + 1
        ELSE 1
      END,

      utc_day = excluded.utc_day

    WHERE
      mail_send_quota.utc_day < excluded.utc_day

      OR (
        mail_send_quota.utc_day = excluded.utc_day
        AND mail_send_quota.attempts < ?
      )
  `);

  function tryConsume() {
    const result = consume.run(dailyLimit);

    return result.changes === 1;
  }

  return {
    tryConsume
  };
}