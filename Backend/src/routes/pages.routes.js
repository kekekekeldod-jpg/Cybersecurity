import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { noCache, notFound } from '../utils/http.js';

// Express static folgt Symlinks.
// Der Start bricht bei unsicheren Verzeichnisstrukturen ab.
export function assertSafeStaticRoots(config) {

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);

      if (entry.isSymbolicLink()) {
        throw new Error(`Symlink im Webroot nicht erlaubt: ${p}`);
      }

      if (entry.isDirectory()) {
        walk(p);
      }
    }
  }

  for (const root of [config.frontendRoot, config.protectedRoot]) {

    if (
      !fs.lstatSync(root).isDirectory() ||
      fs.realpathSync(root) !== root
    ) {
      throw new Error('Webroot muss ein echtes Verzeichnis sein');
    }

    walk(root);
  }

  if (fs.existsSync(path.join(config.frontendRoot, 'protected'))) {
    throw new Error('Protected darf nicht unter Frontend liegen');
  }

  if (
    !fs.existsSync(path.join(config.frontendRoot, 'index.html')) ||
    !fs.existsSync(path.join(config.protectedRoot, 'white-hat-hacker.html'))
  ) {
    throw new Error('Frontend oder geschützte Seite fehlt');
  }
}

export function mountPages(app, config, sessions, auth) {

  // Geschützter Mitgliederbereich
  const member = express.Router();

  member.use(noCache, sessions, auth.requireAuth);

  member.get('/white-hat-hacker', (_req, res) => {
    res.sendFile(
      path.join(config.protectedRoot, 'white-hat-hacker.html')
    );
  });

  member.use(express.static(config.protectedRoot, {
    index: false,
    etag: false,
    maxAge: 0,
    dotfiles: 'deny',
    redirect: false
  }));

  member.use(notFound);

  // Mitgliederbereich registrieren
  app.use('/member', member);

  // Direkten Zugriff auf Protected blockieren
  app.use('/protected', notFound);

  // NEU: Einheitliche Frontend-Pfade für lokal und Ubuntu
  app.use('/Frontend', express.static(config.frontendRoot, {
    dotfiles: 'deny'
  }));

  // Öffentliches Frontend
  app.use(express.static(config.frontendRoot, {
    index: 'index.html',
    extensions: ['html'],
    dotfiles: 'deny'
  }));

  // Kein HTML-Fallback für unbekannte API-Routen oder Asset-Dateien
  app.get('*', (req, res, next) => {

    if (req.path.includes('.') || !req.accepts('html')) {
      return next();
    }

    res.sendFile(
      path.join(config.frontendRoot, 'index.html')
    );
  });

  app.use(notFound);
}