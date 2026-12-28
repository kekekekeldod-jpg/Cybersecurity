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