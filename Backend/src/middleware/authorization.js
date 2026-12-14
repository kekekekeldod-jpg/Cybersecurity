// Rollen und Kontoexistenz werden serverseitig aus SQLite gelesen, nie aus dem Body.
export function authorization(db, config) {
  const find = db.prepare('SELECT id, email, role FROM users WHERE id = ?');
  function currentUser(req) {
    const id = req.session?.userId;
    const at = req.session?.authenticatedAt;
    // Alte Sessions ohne Zeitstempel werden bewusst nicht weiter akzeptiert.
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(at) || at > Date.now() || Date.now() - at >= config.sessionMs) return null;
    return find.get(id) || null;
  }
  function requireAuth(req, res, next) {
    const user = currentUser(req);
    if (!user) {
      if (req.accepts('html')) return res.redirect('/?auth=required');
      return res.status(401).json({ error: 'Nicht angemeldet' });
    }
    req.user = user;
    next();
  }
  function requireAdmin(req, res, next) {
    const user = currentUser(req);
    if (!user) return res.status(401).json({ error: 'Nicht angemeldet' });
    if (user.role !== 'admin') return res.status(403).json({ error: 'Zugriff verweigert' });
    req.user = user;
    next();
  }
  return { currentUser, requireAuth, requireAdmin };
}
