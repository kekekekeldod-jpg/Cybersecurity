import fs from 'node:fs';

// Nicht-destruktive, wiederholbare Schema-Migration.
export function migrate(db) {
  db.exec(fs.readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  if (!db.prepare('PRAGMA table_info(users)').all().some(c => c.name === 'role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin'))");
  }
}
