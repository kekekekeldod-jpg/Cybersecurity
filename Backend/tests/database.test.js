import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../src/db/migrations.js';
import { retentionJobs } from '../src/services/retention.js';
import { authorization } from '../src/middleware/authorization.js';

// Diese Tests nutzen Node-eigenes SQLite, ohne npm-Installation. Die Produktion
// nutzt weiterhin better-sqlite3; dessen Integration wird separat getestet.
test('Migration erhält bestehende Nutzer und Rollen, kann wiederholt werden', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)');
    db.exec("INSERT INTO users (email,password_hash) VALUES ('old@example.org','old-hash')");
    migrate(db);
    assert.equal(db.prepare('SELECT role FROM users').get().role, 'user');
    db.exec("UPDATE users SET role='admin'");
    migrate(db);
    assert.equal(db.prepare('SELECT role FROM users').get().role, 'admin');
    assert.equal(db.prepare('SELECT password_hash FROM users').get().password_hash, 'old-hash');
    assert.throws(() => db.exec("UPDATE users SET role='root'"));
    const auth = authorization(db,{sessionMs:1000});
    assert.equal(auth.currentUser({session:{userId:1,authenticatedAt:Date.now()}}).role,'admin');
    assert.equal(auth.currentUser({session:{userId:1}}),null);
    assert.equal(auth.currentUser({session:{userId:1,authenticatedAt:Date.now()-2000}}),null);
  } finally { db.close(); }
});
test('Retention löscht nur alte Logzeilen und abgelaufene IP-Sperren', () => {
  const db = new DatabaseSync(':memory:');
  try {
    migrate(db);
    db.exec("INSERT INTO users(email,password_hash) VALUES ('u@example.org','hash'); INSERT INTO access_logs(path,created_at) VALUES ('alt',datetime('now','-31 days')),('neu',CURRENT_TIMESTAMP); INSERT INTO login_logs(success,timestamp) VALUES (0,datetime('now','-91 days')),(1,CURRENT_TIMESTAMP); INSERT INTO fingerprints(fingerprint,last_seen_at) VALUES ('alt',datetime('now','-91 days')),('neu',CURRENT_TIMESTAMP); INSERT INTO blocked_ips(ip,expires_at) VALUES ('192.0.2.1',datetime('now','-1 day')),('192.0.2.2',NULL)");
    for (const [,stmt,arg] of retentionJobs(db,{accessDays:30,loginDays:90,fingerprintDays:90})) assert.equal(Number((arg===null?stmt.run():stmt.run(arg)).changes),1);
    for (const table of ['users','access_logs','login_logs','fingerprints','blocked_ips']) assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n,1);
  } finally { db.close(); }
});

import { fingerprintService } from '../src/services/fingerprint.js';
test('Gerätedaten sind kontogebunden; fremde Zeilen werden nicht überschrieben', () => {
  const db = new DatabaseSync(':memory:');
  try {
    migrate(db);
    db.exec("INSERT INTO users(email,password_hash) VALUES ('a@ex.org','hash'),('b@ex.org','hash')");
    // Kleiner Testadapter für die Transaktionsschnittstelle von better-sqlite3.
    const adapter = { prepare: sql => db.prepare(sql), transaction: fn => (...args) => { db.exec('BEGIN'); try { const r=fn(...args); db.exec('COMMIT'); return r; } catch(e) { db.exec('ROLLBACK'); throw e; } } };
    const service = fingerprintService(adapter,{fingerprintEnabled:true,secret:'test-only-key'});
    const req={ip:'192.0.2.1',get:()=> 'test'};
    const fp={deviceId:'a'.repeat(64),language:'de',canvasFingerprint:'not-stored'};
    service.record(req,null,fp); assert.equal(db.prepare('SELECT COUNT(*) AS n FROM fingerprints').get().n,0);
    service.record(req,1,fp); service.record(req,2,fp); service.record(req,1,{...fp,language:'en'});
    const rows=db.prepare('SELECT * FROM fingerprints ORDER BY user_id').all();
    assert.equal(rows.length,2); assert.notEqual(rows[0].device_id,rows[1].device_id);
    assert.equal(JSON.parse(rows[0].fingerprint).language,'en'); assert.equal(JSON.parse(rows[1].fingerprint).language,'de');
    assert.equal(rows[0].session_id,null); assert.ok(!rows[0].fingerprint.includes('not-stored'));
  } finally { db.close(); }
});
