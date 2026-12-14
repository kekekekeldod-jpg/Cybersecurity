import session from 'express-session';
import SQLiteStoreFactory from 'better-sqlite3-session-store';

export const cookieFlags = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
export function sessionMiddleware(db, config) {
  const SQLiteStore = SQLiteStoreFactory(session);
  return session({ store: new SQLiteStore({ client: db, expired: { clear: true, intervalMs: 15 * 60 * 1000 } }),
    name: 'sid', secret: config.secret, resave: false, saveUninitialized: false, rolling: false,
    cookie: { ...cookieFlags, maxAge: config.sessionMs },
  });
}
// Promise-Wrapper: Fehler erreichen den zentralen Express-Error-Handler.
export function regenerate(req) { return new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve())); }
export function save(req) { return new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve())); }
export function destroy(req) { return new Promise((resolve, reject) => req.session.destroy(err => err ? reject(err) : resolve())); }
