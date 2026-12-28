export function retentionJobs(db, config) {
  const jobs = [
    [
      'access_logs',
      db.prepare(`
        DELETE FROM access_logs WHERE id IN (
          SELECT id FROM access_logs
          WHERE created_at < datetime('now', ?)
          ORDER BY created_at LIMIT 1000
        )
      `),
      `-${config.accessDays} days`
    ],

    [
      'login_logs',
      db.prepare(`
        DELETE FROM login_logs WHERE id IN (
          SELECT id FROM login_logs
          WHERE timestamp < datetime('now', ?)
          ORDER BY timestamp LIMIT 1000
        )
      `),
      `-${config.loginDays} days`
    ],

    [
      'fingerprints',
      db.prepare(`
        DELETE FROM fingerprints WHERE id IN (
          SELECT id FROM fingerprints
          WHERE last_seen_at < datetime('now', ?)
          ORDER BY last_seen_at LIMIT 1000
        )
      `),
      `-${config.fingerprintDays} days`
    ],

    [
      'blocked_ips',
      db.prepare(`
        DELETE FROM blocked_ips WHERE ip IN (
          SELECT ip FROM blocked_ips
          WHERE expires_at IS NOT NULL
          AND expires_at <= CURRENT_TIMESTAMP
          LIMIT 1000
        )
      `),
      null
    ],

    // Abgelaufene E-Mail-Bestätigungen löschen
    [
      'mail_pending',
      db.prepare(`
        DELETE FROM mail_pending WHERE id IN (
          SELECT id FROM mail_pending
          WHERE expires_at <= unixepoch()
          ORDER BY expires_at LIMIT 1000
        )
      `),
      null
    ],

    // E-Mail-Versandprotokolle nach 14 Tagen löschen
    [
      'mail_audit',
      db.prepare(`
        DELETE FROM mail_audit WHERE id IN (
          SELECT id FROM mail_audit
          WHERE created_at < unixepoch('now', '-14 days')
          ORDER BY created_at LIMIT 1000
        )
      `),
      null
    ]
  ];

  return jobs;
}

export function startRetention(db, config) {
  const jobs = retentionJobs(db, config);

  const timer = setInterval(() => {
    for (const [name, stmt, arg] of jobs) {
      try {
        const result = arg === null
          ? stmt.run()
          : stmt.run(arg);

        if (result.changes) {
          console.info(
            `Retention ${name}: ${result.changes} alte Zeilen entfernt`
          );
        }
      } catch {
        console.error(`Retention ${name}: fehlgeschlagen`);
      }
    }
  }, 30_000);

  timer.unref();

  return () => clearInterval(timer);
}