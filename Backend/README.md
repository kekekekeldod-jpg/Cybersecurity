# Merdo Cybersecurity Backend 2.0

Modularisierte, kommentierte ESM-Anwendung für die bestehende Node.js-/Express-/SQLite-Installation. Grundlage: die aktuelle hochgeladene `server.js` (1.044 Zeilen) und die API-Aufrufe aus `Cybersecurity-main.zip`. Das Archiv enthält **keine produktiven Nutzerdaten, keine `.env`, keine SSH-Schlüssel, keine Passwort-Hashes realer Konten und keine `node_modules`**.

## 1. Aufbau – wo finde ich welche Funktion?

```text
Backend/
├── server.js                  # Start, Loopback-Bindung, Shutdown
├── package.json               # npm-Abhängigkeiten und Skripte
├── .env.example               # Dokumentierte Konfiguration ohne Geheimnisse
├── .gitignore                 # Geheimnisse und Daten nicht versionieren
├── deploy.sh                  # Kontrollierter Austausch auf Oracle
├── src/
│   ├── app.js                 # Middleware zusammenbauen (Reihenfolge!)
│   ├── config/env.js          # Umgebungsvariablen und Pfade
│   ├── db/
│   │   ├── database.js        # SQLite öffnen und Einstellungen
│   │   ├── migrations.js      # Wiederholbare, additive Schema-Migration
│   │   └── schema.sql         # Tabellen und Indizes
│   ├── middleware/
│   │   ├── security.js        # Helmet, Rate Limits, Origin-Prüfung
│   │   ├── session.js         # Session-Store, Cookies, Promise-Wrapper
│   │   └── authorization.js   # Benutzer und Admin-Rolle prüfen
│   ├── routes/
│   │   ├── auth.routes.js     # Register, Login, Logout, Whoami
│   │   ├── api.routes.js      # Fingerprint-Endpunkt
│   │   ├── admin.routes.js    # Vier bestehende Admin-Endpunkte
│   │   └── pages.routes.js    # Öffentliche und geschützte Dateien
│   ├── services/
│   │   ├── concurrency.js     # Höchstens zwei gleichzeitige Argon2-Jobs
│   │   ├── password.js        # Argon2id und Dummy-Hash
│   │   ├── logging.js         # Datensparsame Sicherheitsprotokolle
│   │   ├── fingerprint.js     # Optionale, kontogebundene Telemetrie
│   │   └── retention.js       # Automatische Log-Bereinigung
│   └── utils/
│       ├── http.js            # IP, No-Cache, Async-Fehler, 404
│       └── validation.js      # E-Mail-, Passwort-, Typprüfung
├── scripts/check-syntax.js
├── tests/                     # Unit-, SQL- und HTTP-Integrationstests
└── SECURITY.md                # Sicherheitsentscheidungen und offene Grenzen
```

Die Dateien `.env`, `data/`, `node_modules/` und `package-lock.json` entstehen bzw. werden aus der bestehenden Installation übernommen. `package-lock.json` wird bei der Installation aus der live vorhandenen Lockdatei und dem neuen Manifest aktualisiert; eine neue geprüfte Lockdatei konnte hier ohne npm-Netzzugang nicht erzeugt werden.

**Ablauf eines Logins:** Nginx → `app.js` (globale Anfragelimits, Blockliste) → `security.js` (Origin) → `auth.routes.js` (Login-Limit, JSON, Session) → `validation.js` → SQLite-Benutzersuche → `password.js` → `session.js` → Antwort. `authorization.js` liest beim Zugriff die aktuelle Rolle aus der Datenbank. Die Datenbank ist keine globale Variable aller Module, sondern wird beim Start übergeben (Dependency Injection).

## 2. Vor dem Austausch unbedingt lesen

- Für die bekannte Installation `/srv/merdo/cy24/Backend`, PM2 `backend` als `ubuntu`, Port 3000, Node.js mindestens 22.16, `.env`, `data/user.db` sowie getrennte Verzeichnisse `Frontend` und `Protected`. Nginx muss die bereits eingerichteten Proxy-Header überschreiben. Nicht als root starten.
- Das Installationsskript kopiert die **aktuelle** `.env` und den vollständigen Datenordner bei gestopptem Backend. Das bisherige Backend bleibt vollständig in einem privaten Backup-Verzeichnis. Die Migration ergänzt Indizes und, falls nötig, `users.role`; vorhandene Konten, Passwort-Hashes und Rollen bleiben erhalten.
- **Nicht** `rm -rf Backend`, nicht die Datenbank durch eine leere ersetzen und nicht `.env.example` als produktive `.env` kopieren. Der alte `SESSION_SECRET` aus dem ursprünglichen ZIP darf nicht wiederverwendet werden.
- Neue Sitzungen erhalten einen Login-Zeitstempel und laufen absolut nach 24 Stunden ab. Bestehende Sessions ohne diesen Zeitstempel berechtigen nicht mehr zum Zugriff; Nutzer müssen sich erneut anmelden.
- **Retention ist standardmäßig aktiv:** Zugriffsprotokolle 30 Tage, Login-Protokolle 90 Tage, Geräteprotokolle 90 Tage seit letzter Aktivität. Je Tabelle werden bis zu 1.000 alte Zeilen pro 30 Sekunden gelöscht; abgelaufene IP-Sperren werden ebenfalls bereinigt. Nutzerkonten werden nicht gelöscht. Die Fristen sind Produktentscheidungen und müssen zu deinen rechtlichen/operativen Anforderungen passen. Wenn du sie ändern willst, setze die Variablen aus `.env.example` vor dem Austausch in deiner bestehenden `.env`. Alte Backups sind weiterhin vertraulich. SQLite gibt freien Platz intern wieder frei; die DB-Datei schrumpft nicht zwingend.
- Fingerprint-Telemetrie ist standardmäßig **aus**. `/api/fingerprint` bleibt erreichbar, speichert aber bei anonymen Anfragen und bei deaktivierter Telemetrie nichts. Mit `FINGERPRINT_ENABLED=true` werden nur reduzierte, kontogebundene Daten gespeichert. Die bestehende Frontend-Datei sammelt weiterhin Browserdaten; für vollständige Datenminimierung muss sie separat geändert werden.
- Registrierung akzeptiert jetzt dieselbe HTTP-200-Antwort bei neuer und bereits vorhandener Adresse, ohne das vorhandene Konto zu verändern. Es gibt keine `userId` mehr in dieser Antwort. Das ursprüngliche Frontend wertet `ok` aus und zeigt noch den pauschalen Text „Registriert!“. Siehe Abschnitt 5. E-Mail-Verifizierung ist nicht enthalten.
- Die harte Limitierung wird vor teuren Operationen ausgeführt; die alte Slowdown-Middleware und der eigene Shield-Zähler sind entfernt. Vorhandene `blocked_ips` werden weiterhin respektiert, neue automatische DB-IP-Sperren werden nicht mehr vom eigenen Shield erzeugt.
- Neu hinzugekommen ist eine zeitlich begrenzte Kontosperre nach vielen falschen Login-Versuchen über verschiedene IPs. Sie kann auch gezielt gegen legitime Konten ausgelöst werden. Ein abgestuftes MFA-/Challenge-Konzept wäre langfristig besser. Das ist kein DDoS-Schutz auf Netzwerkebene.

## 3. Installation auf dem Oracle-Server

### A. Auf Kali (lokales Terminal, nicht in der SSH-Sitzung)

Wenn das heruntergeladene Archiv `Merdo-Backend-v2.zip` in Downloads liegt:

```bash
sudo scp -i ~/Downloads/ssh-key-2026-03-16.key \
  ~/Downloads/Merdo-Backend-v2.zip ubuntu@130.162.249.205:/home/ubuntu/
sudo ssh -i ~/Downloads/ssh-key-2026-03-16.key ubuntu@130.162.249.205
```

Wenn du deinen SSH-Schlüssel ohne `sudo` lesen kannst, ist `sudo` auf Kali nicht erforderlich. Niemals den privaten Schlüssel auf den Server kopieren.

### B. Auf Oracle (als ubuntu)

```bash
umask 077
mkdir -m 700 ~/merdo-backend-v2
python3 -m zipfile -e ~/Merdo-Backend-v2.zip ~/merdo-backend-v2
cd ~/merdo-backend-v2/Backend
cat README.md
cat SECURITY.md
```

Wenn du die Änderungen einschließlich Retention akzeptierst:

```bash
bash deploy.sh --apply
```

Das Skript prüft PM2, Pfade, Node-Version, Webroots und verfügbare Ressourcen. Es bereitet die Abhängigkeiten **vor** der Unterbrechung des Dienstes vor und verwendet die bestehende Lockdatei als Ausgangsbasis. `npm install`, `npm audit`, Syntax-, SQL- und Integrationstests müssen erfolgreich sein, bevor PM2 gestoppt wird. Bei fehlendem npm-Netzzugang oder Audit-Funden wird vor der Umschaltung abgebrochen. Keine automatischen `npm audit fix --force`-Upgrades.

Danach wird das alte Backend gestoppt, die `.env` und `data/` kopiert, SQLite `quick_check` durchgeführt, das alte Verzeichnis außerhalb des Projekts in `$HOME/merdo-backend-v1-XXXXXXXX/Backend` verschoben und die neue Version am gleichen Pfad aktiviert. PM2 behält den bisherigen Einstiegspunkt. Es folgt ein lokaler Health-Check. Das Skript meldet den konkreten Backup-Pfad. Nginx und Oracle-Firewall bleiben unverändert.

**Wenn ein Schritt fehlschlägt:** Fehlermeldung lesen. Das Skript versucht vor dem Umschalten den alten Dienst wieder zu starten. Nach erfolgreicher Verzeichnisumschaltung erfolgt absichtlich kein automatischer DB-Rollback, da schon neue produktive Schreibvorgänge stattgefunden haben könnten. Es bleiben Arbeits- und Backup-Verzeichnisse für die Fehlersuche erhalten.

## 4. Produktive Kontrolle

```bash
cd /srv/merdo/cy24/Backend
pm2 list
pm2 logs backend --lines 50 --nostream
curl -I https://merdocyb25.com/index.html
curl -sS https://merdocyb25.com/auth/whoami
curl -sS -o /dev/null -w '%{http_code}\n' https://merdocyb25.com/admin/security/top-ips
npm audit --omit=dev
```

Erwartet: öffentliche Seite 200, `whoami` ohne Cookie `{"ok":false}`, Admin-API ohne Anmeldung 401. Im Browser mit einem bestehenden Konto anmelden; geschützte Seite und Assets prüfen, anschließend `whoami` und Admin-API aufrufen. Normales Konto: Admin-API 403; Admin-Konto: 200. Abmelden: `whoami` wieder false. Fehlermeldungen des Frontends überprüfen. Die Integrationstests verwenden ausschließlich temporäre Testdaten, nie die produktive DB.

## 5. Empfohlene kleine Frontend-Anpassung (nicht automatisch vorgenommen)

In `Frontend/register/register.js` im erfolgreichen Registrierungszweig:

```javascript
// Vorher:
text: "Registriert! Jetzt logge dich bitte ein.",
// Nachher:
text: res.message || "Anfrage verarbeitet. Bitte versuche dich anzumelden.",
```

Die Rückmeldung ist bewusst neutral, damit der Registrierungsendpunkt die Existenz eines Kontos nicht direkt verrät. Die eigentliche E-Mail-Verifizierung und ein Passwort-Reset müssen später gemeinsam mit einer Mail-Infrastruktur implementiert werden. Für Datenschutz außerdem den automatischen `sendFingerprint()`-Aufruf und die unnötige Browser-Fingerprint-Erfassung entfernen, wenn die Telemetrie nicht genutzt wird. Das Backend funktioniert weiterhin mit dem unveränderten Frontend.

## 6. Rollback ohne Verlust neuer Benutzerkonten

Nur bei Bedarf; die alte Version hat bekannte Sicherheitsprobleme. Die alten DB-Snapshots nicht einfach über die aktuelle Datenbank kopieren. Die folgenden Schritte bewusst einzeln ausführen; bei einem Fehler abbrechen und die vorhandenen Ordner erhalten.

```bash
LIVE=/srv/merdo/cy24/Backend
# Den konkreten Pfad aus der deploy.sh-Ausgabe einsetzen:
OLD="$HOME/merdo-backend-v1-XXXXXXXX/Backend"
# Vor dem Stoppen prüfen: beide Ordner und beide Datenbanken müssen existieren.
test -f "$LIVE/data/user.db" && test -f "$OLD/data/user.db" && test -f "$OLD/server.js"
```

Nur wenn die Prüfung erfolgreich ist:

```bash
RECOVERY=$(mktemp -d "$HOME/merdo-backend-recovery-XXXXXXXX")
cd /srv/merdo/cy24
pm2 stop backend
mv "$LIVE" "$RECOVERY/Backend-v2"
mv "$OLD" "$LIVE"
mv "$LIVE/data" "$RECOVERY/data-v1-snapshot"
cp -a "$RECOVERY/Backend-v2/data" "$LIVE/data"
cp -a "$RECOVERY/Backend-v2/.env" "$LIVE/.env"
chmod 600 "$LIVE/.env"
pm2 restart backend
```

So bleibt auch der v1-Datenbanksnapshot erhalten und der alte Code nutzt den aktuellen Datenbestand. Die v2-Migration ist additiv; bereits durch Retention entfernte Daten werden durch den Code-Rollback nicht wiederhergestellt. Den Dienst anschließend wie in Abschnitt 4 prüfen. Bei abweichendem DB-Pfad, fehlendem Backup oder anderen Fehlern nicht blind weiterarbeiten.

## 7. Eigenständig entwickeln und lernen

In der neuen Struktur erst die passende Datei öffnen, z. B. `nano src/routes/auth.routes.js`. Kommentare erklären Zweck und Sicherheitsgrenzen; `import`/`export` verbinden die Module. Nach einer Änderung `npm run check`, `npm test` und bei API-Änderungen `npm run test:integration` ausführen. Erst danach `pm2 restart backend`.

Prüfstatus zum Zeitpunkt der Erstellung: Node 22.16.0, Syntaxprüfung aller 23 JS-Dateien erfolgreich; sechs Unit-/SQL-Tests bestanden. `bash -n deploy.sh` erfolgreich. HTTP-Integrationstest nicht ausführbar, da npm-Pakete in der Erstellungsumgebung nicht installiert sind und der Registry-DNS-Zugriff fehlschlug. Kein Test am produktiven Server; kein aktueller vollständiger npm-Audit. Das Installationsskript fordert diese noch offenen Prüfungen ein.
