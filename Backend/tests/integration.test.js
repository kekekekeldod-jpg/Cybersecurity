import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db/database.js';

// Isolierte Wegwerf-DB, kein Zugriff auf die produktive user.db oder .env.
test('HTTP: Registrierung, Sessions, CSRF, RBAC, geschützte Dateien, Telemetrie', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'merdo-backend-test-'));
  const frontendRoot = path.join(dir,'Frontend'), protectedRoot = path.join(dir,'Protected');
  fs.mkdirSync(frontendRoot); fs.mkdirSync(protectedRoot);
  fs.writeFileSync(path.join(frontendRoot,'index.html'),'PUBLIC');
  fs.writeFileSync(path.join(protectedRoot,'white-hat-hacker.html'),'PRIVATE');
  const config = {frontendRoot,protectedRoot,secret:randomBytes(32).toString('hex'),origins:new Set(['https://merdocyb25.com']),sessionMs:86400000,fingerprintEnabled:true};
  const db = openDatabase(path.join(dir,'test.db'));
  let server;
  try {
    const app = await createApp(config,db);
    server = app.listen(0,'127.0.0.1');
    await new Promise((resolve,reject) => { server.once('listening',resolve); server.once('error',reject); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const origin='https://merdocyb25.com';
    const call=(route,{method='GET',body,cookie,source=origin,headers={}}={}) => fetch(base+route,{method,redirect:'manual',headers:{'X-Forwarded-Proto':'https','X-Forwarded-For':'192.0.2.33',Origin:source,...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
    const post=(route,body,options={})=>call(route,{method:'POST',body,...options});
    const password='ein-langes-Testpasswort-123';
    const creds={email:'member@example.org',password};
    assert.equal((await call('/index.html')).status,200);
    assert.equal((await call('/member/white-hat-hacker')).status,302);
    assert.equal((await call('/protected/white-hat-hacker.html')).status,404);
    assert.equal((await call('/admin/security/top-ips')).status,401);
    assert.deepEqual(await (await call('/auth/whoami')).json(),{ok:false});
    assert.equal((await post('/auth/register',creds,{source:'https://evil.example'})).status,403);
    assert.equal((await post('/api/fingerprint',{deviceId:'a'.repeat(64)},{source:'https://evil.example'})).status,403);
    assert.equal((await post('/auth/register',{...creds,password:'short'})).status,400);
    const first = await post('/auth/register',creds); assert.equal(first.status,200); const firstBody=await first.json();
    const dup = await post('/auth/register',{...creds,password:'anderes-langes-Passwort-123'}); assert.equal(dup.status,200); assert.deepEqual(await dup.json(),firstBody);
    assert.equal((await post('/auth/login',{...creds,email:'unknown@example.org'})).status,401);
    assert.equal((await post('/auth/login',{...creds,password:'falsch'})).status,401);
    const login=await post('/auth/login',creds); assert.equal(login.status,200);
    const header=login.headers.get('set-cookie'); assert.match(header,/HttpOnly/i); assert.match(header,/Secure/i); assert.match(header,/SameSite=Lax/i);
    const cookie=header.split(';')[0];
    assert.equal((await call('/member/white-hat-hacker',{cookie})).status,200);
    assert.equal((await call('/admin/security/top-ips',{cookie})).status,403);
    db.prepare("UPDATE users SET role='admin' WHERE email=?").run(creds.email);
    assert.equal((await call('/admin/security/top-ips',{cookie})).status,200);
    assert.equal((await call('/auth/nonexistent',{cookie})).status,404);
    const fp={deviceId:'a'.repeat(64),language:'de',canvasFingerprint:'private'};
    assert.equal((await post('/api/fingerprint',fp)).status,200);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM fingerprints').get().n,0);
    await post('/api/fingerprint',fp,{cookie});
    const stored=db.prepare('SELECT * FROM fingerprints').get(); assert.ok(stored); assert.notEqual(stored.device_id,fp.deviceId); assert.equal(stored.session_id,null); assert.ok(!stored.fingerprint.includes('private'));
    const creds2={email:'other@example.org',password};
    assert.equal((await post('/auth/register',creds2)).status,200);
    const login2=await post('/auth/login',creds2); assert.equal(login2.status,200);
    await post('/api/fingerprint',fp,{cookie:login2.headers.get('set-cookie').split(';')[0]});
    const rows=db.prepare('SELECT user_id,device_id FROM fingerprints ORDER BY id').all(); assert.equal(rows.length,2); assert.notEqual(rows[0].user_id,rows[1].user_id); assert.notEqual(rows[0].device_id,rows[1].device_id);
    assert.equal((await post('/auth/logout',{}, {cookie,source:'https://evil.example'})).status,403);
    assert.equal((await post('/auth/logout',{}, {cookie})).status,200);
    assert.deepEqual(await (await call('/auth/whoami',{cookie})).json(),{ok:false});
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM access_logs WHERE session_id IS NOT NULL').get().n,0);
  } finally {
    if(server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
    db.close(); fs.rmSync(dir,{recursive:true,force:true});
  }
});
