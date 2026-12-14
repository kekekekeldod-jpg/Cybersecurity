import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { migrate } from './migrations.js';

// SQLite wird einmal geöffnet und als Abhängigkeit an Services übergeben.
// Die SQL-Datei enthält das Originalschema, inklusive bestehender Log-Spalten.
export function openDatabase(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  const db = new Database(file);
  try {
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    db.pragma('busy_timeout = 3000');
    db.transaction(() => migrate(db))();
    fs.chmodSync(file, 0o600);
    return db;
  } catch (error) { db.close(); throw error; }
}
