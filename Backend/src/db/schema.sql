-- Bestehende Tabellen bleiben kompatibel; Migrationen stehen in database.js.
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS login_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    email_attempt TEXT,
    success INTEGER NOT NULL,
    ip TEXT,
    user_agent TEXT,
    fingerprint TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS access_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip TEXT,
    path TEXT,
    method TEXT,
    user_agent TEXT,
    referer TEXT,
    status INTEGER,
    response_time_ms INTEGER,
    session_id TEXT,
    user_id INTEGER,
    fingerprint TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS fingerprints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT,
  session_id TEXT,
  user_id INTEGER,
  device_id TEXT,
  risk_score INTEGER DEFAULT 0,
  fingerprint TEXT NOT NULL,
  user_agent TEXT,
  first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

  CREATE TABLE IF NOT EXISTS blocked_ips (
    ip TEXT PRIMARY KEY,
    reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME
  );

  CREATE INDEX IF NOT EXISTS idx_login_logs_ip_time
    ON login_logs(ip, timestamp);

  CREATE INDEX IF NOT EXISTS idx_login_logs_email_time
    ON login_logs(email_attempt, timestamp);

  CREATE INDEX IF NOT EXISTS idx_access_logs_ip_time
    ON access_logs(ip, created_at);

  CREATE INDEX IF NOT EXISTS idx_access_logs_user_time
    ON access_logs(user_id, created_at);

  CREATE INDEX IF NOT EXISTS idx_fingerprints_ip_time
    ON fingerprints(ip, created_at);

  CREATE INDEX IF NOT EXISTS idx_fingerprints_device_id
    ON fingerprints(device_id);

  CREATE INDEX IF NOT EXISTS idx_fingerprints_user_id
    ON fingerprints(user_id);

  CREATE INDEX IF NOT EXISTS idx_fingerprints_last_seen
    ON fingerprints(last_seen_at);
CREATE INDEX IF NOT EXISTS idx_access_logs_created_at ON access_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_login_logs_timestamp ON login_logs(timestamp);
CREATE INDEX IF NOT EXISTS idx_fingerprints_user_device ON fingerprints(user_id, device_id);
CREATE INDEX IF NOT EXISTS idx_blocked_ips_expires ON blocked_ips(expires_at);

  -- Persistentes globales E-Mail-Versandlimit
CREATE TABLE IF NOT EXISTS mail_send_quota (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    utc_day TEXT NOT NULL,
    attempts INTEGER NOT NULL CHECK(attempts >= 0)
);

-- Protokollierung der E-Mail-Aktivitäten
CREATE TABLE IF NOT EXISTS mail_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id TEXT NOT NULL,

    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,

    fingerprint_id INTEGER REFERENCES fingerprints(id) ON DELETE SET NULL,

    ip TEXT NOT NULL,
    recipient TEXT NOT NULL COLLATE NOCASE,

    event TEXT NOT NULL CHECK(event IN (
        'verification_requested',
        'verification_sent',
        'verification_failed',
        'verification_confirmed',
        'verification_rejected',
        'mail_requested',
        'mail_accepted',
        'mail_failed',
        'mail_blocked'
    )),

    smtp_message_id TEXT,
    reason TEXT,

    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

-- Vorübergehend gespeicherte, unbestätigte Kontaktanfragen
CREATE TABLE IF NOT EXISTS mail_pending (
    id TEXT PRIMARY KEY,

    recipient TEXT NOT NULL COLLATE NOCASE,
    params_json TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    source_ip TEXT NOT NULL,

    attempts INTEGER NOT NULL DEFAULT 0
        CHECK (attempts BETWEEN 0 AND 5),

    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    expires_at INTEGER NOT NULL,

    CHECK(expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_mail_audit_recipient_time
    ON mail_audit(recipient, created_at);

CREATE INDEX IF NOT EXISTS idx_mail_audit_ip_time
    ON mail_audit(ip, created_at);

CREATE INDEX IF NOT EXISTS idx_mail_pending_expiration
    ON mail_pending(expires_at);


CREATE INDEX IF NOT EXISTS idx_mail_audit_created_at
ON mail_audit(created_at);