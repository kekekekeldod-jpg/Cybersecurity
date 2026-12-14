#!/usr/bin/env bash
# Für die bestehende Oracle-Installation. Kein sudo, keine Firewall-Änderungen.
# Vor dem Umschalten werden Abhängigkeiten installiert, geprüft und getestet.
set -Eeuo pipefail
umask 077
if [[ ${1:-} != --apply || $# != 1 ]]; then
  echo 'Aufruf: bash deploy.sh --apply (als ubuntu auf Oracle; README zuerst lesen)'; exit 2
fi
if [[ $(id -un) != ubuntu ]]; then echo 'Bitte als ubuntu ausführen, nicht mit sudo.'; exit 1; fi
live=/srv/merdo/cy24/Backend
parent=$(dirname "$live")
source_dir=$(cd -- "$(dirname -- "$0")" && pwd -P)
[[ "$source_dir" != "$live" && "$source_dir" != "$live/"* ]] || { echo 'ZIP außerhalb des aktiven Backend-Verzeichnisses entpacken.'; exit 1; }
[[ -d "$live" && ! -L "$live" && -f "$live/.env" && ! -L "$live/.env" && -d "$live/data" && ! -L "$live/data" && -f "$live/data/user.db" && ! -L "$live/data/user.db" && -f "$live/package-lock.json" ]] || { echo 'Erwartete produktive Dateien fehlen oder sind Symlinks.'; exit 1; }
[[ -d "$parent/Frontend" && -d "$parent/Protected" && ! -e "$parent/Frontend/protected" ]] || { echo 'Frontend/Protected-Struktur stimmt nicht.'; exit 1; }
for cmd in node npm pm2 python3 curl flock; do command -v "$cmd" >/dev/null; done
exec 9>"$HOME/.merdo-backend-deploy.lock"
flock -n 9 || { echo 'Eine andere Installation läuft bereits.'; exit 1; }
node -e 'const [a,b]=process.versions.node.split(".").map(Number);if(a<22||(a===22&&b<16))process.exit(1)'
# PM2-Prozess und dessen Arbeitsverzeichnis prüfen, keine Umgebungsvariablen ausgeben.
pm2 jlist | node -e '
let s="";process.stdin.on("data",x=>s+=x).on("end",()=>{const p=JSON.parse(s).filter(x=>x.name==="backend");if(p.length!==1||p[0].pm2_env.pm_cwd!=="/srv/merdo/cy24/Backend"||p[0].pm2_env.pm_exec_path!=="/srv/merdo/cy24/Backend/server.js"||p[0].pm2_env.exec_mode!=="fork_mode"||p[0].pm2_env.status!=="online")throw Error("Unerwartete PM2-Konfiguration");});'
stage=$(mktemp -d "$parent/.backend-stage-XXXXXXXX")
backup=$(mktemp -d "$HOME/merdo-backend-v1-XXXXXXXX")
# mv soll auf demselben Dateisystem atomar umbenennen, nicht kopieren.
[[ $(stat -c %d "$stage") == $(stat -c %d "$backup") ]] || { echo 'Backup und Backend liegen auf verschiedenen Dateisystemen; manuelle Migration nötig.'; rmdir "$stage" "$backup"; exit 1; }
phase=prepare
cleanup() {
  rc=$?
  trap - EXIT
  if [[ $rc != 0 ]]; then
    case "$phase" in
      stopping|stopped) pm2 restart backend || true ;;
      old_moved) if [[ ! -e "$live" && -d "$backup/Backend" ]]; then mv -- "$backup/Backend" "$live" && pm2 restart backend || true; fi ;;
      switched) echo 'Neue Version wurde bereits eingesetzt. Kein automatischer DB-Rollback (mögliche neue Schreibvorgänge). Siehe README.' ;;
    esac
    echo "Installation fehlgeschlagen (Phase: $phase). Arbeitsordner: $stage; Backup: $backup"
  fi
  # Keine rekursiven Löschungen und keine stillschweigende Vernichtung von DB-Dateien.
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
cp -a "$source_dir"/. "$stage/"
# Die live aktualisierte Lockdatei dient als Basis; der neue Manifest-Inhalt ist maßgeblich.
cp -a "$live/package-lock.json" "$stage/package-lock.json"
cd "$stage"
npm install --omit=dev --no-fund
npm audit --omit=dev --audit-level=low
npm run check
npm test
npm run test:integration
# Nur die bekannte produktive DB/Port-Konfiguration automatisch umschalten.
# Die .env wird gelesen, aber nie ausgegeben. Werte aus dem PM2-Prozess dürfen
# nicht abweichen; im Zweifel vorab abbrechen.
node --input-type=module - "$live" <<'JS'
import fs from 'node:fs'; import path from 'node:path'; import dotenv from 'dotenv';
const live=process.argv[2]; const env=dotenv.parse(fs.readFileSync(path.join(live,'.env')));
if(!env.SESSION_SECRET || Buffer.byteLength(env.SESSION_SECRET)<32) throw Error('SESSION_SECRET ungültig');
if(path.resolve(live,(env.DB_PATH||'data/user.db').trim())!==path.join(live,'data/user.db') || Number(env.PORT||3000)!==3000) throw Error('Abweichender DB_PATH oder PORT: manuell migrieren');
for(const key of ['SESSION_SECRET','DB_PATH','PORT']) if(process.env[key]!==undefined && process.env[key]!==env[key]) throw Error('Abweichende Umgebungsvariable: '+key);
JS
# Kontrolle auch im tatsächlichen alten Prozess (Linux /proc, nur Vergleich).
pid=$(pm2 pid backend)
[[ "$pid" =~ ^[1-9][0-9]*$ ]]
node --input-type=module - "$live" "$pid" <<'JS'
import fs from 'node:fs'; import path from 'node:path'; import dotenv from 'dotenv';
const [live,pid]=process.argv.slice(2);const env=dotenv.parse(fs.readFileSync(path.join(live,'.env')));
const proc=Object.fromEntries(fs.readFileSync(`/proc/${pid}/environ`,'utf8').split('\0').filter(s=>s.includes('=')).map(s=>[s.slice(0,s.indexOf('=')),s.slice(s.indexOf('=')+1)]));
for(const key of ['SESSION_SECRET','DB_PATH','PORT']) if(proc[key]!==undefined&&proc[key]!==env[key])throw Error('PM2 überschreibt '+key+'; manuell prüfen');
JS
# Webroot auf Symlinks und erwartete Dateien kontrollieren, bevor der alte Dienst stoppt.
node --input-type=module - "$parent" <<'JS'
import path from 'node:path'; import { assertSafeStaticRoots } from './src/routes/pages.routes.js';
assertSafeStaticRoots({frontendRoot:path.join(process.argv[2],'Frontend'),protectedRoot:path.join(process.argv[2],'Protected')});
JS
# Platz für DB-Kopie sicherstellen (zusätzlich 200 MiB für WAL/Index-Migration).
need=$(du -sk "$live/data" | awk '{print $1}')
free=$(df -Pk "$stage" | awk 'END{print $4}')
(( free > need + 204800 )) || { echo 'Zu wenig freier Speicher'; exit 1; }
# Erst jetzt beginnt die kurze produktive Unterbrechung.
phase=stopping
pm2 stop backend
phase=stopped
cp -a "$live/.env" "$stage/.env"
chmod 600 "$stage/.env"
cp -a "$live/data" "$stage/data"
chmod 700 "$stage/data"
# Die Datenbank inklusive WAL wurde bei gestopptem Node kopiert. Prüfung ohne Ausgabe von Daten.
python3 - "$stage/data/user.db" <<'PY'
import sqlite3, sys
with sqlite3.connect(sys.argv[1]) as db:
    assert db.execute('PRAGMA quick_check').fetchall()==[('ok',)], 'SQLite-Kopie beschädigt'
    db.execute('SELECT id,email,password_hash FROM users LIMIT 0')
    print('SQLite-Kopie: quick_check OK')
PY
cd "$parent"
mv -- "$live" "$backup/Backend"
phase=old_moved
mv -- "$stage" "$live"
phase=switched
pm2 restart backend
# Keine Geheimnisse im Health-Check. Anonyme whoami muss JSON liefern.
for attempt in $(seq 1 15); do
  if curl --noproxy '*' -fsS --max-time 2 http://127.0.0.1:3000/auth/whoami | node -e 'let s="";process.stdin.on("data",x=>s+=x).on("end",()=>{try{if(JSON.parse(s).ok!==false)process.exit(1)}catch{process.exit(1)}})'; then
    pm2 save
    echo 'Backend v2 läuft. Alte Sessions erfordern eine neue Anmeldung.'
    echo "Geschützter Backup-Ordner: $backup/Backend"
    echo 'Jetzt Browser-Login, Logout, geschützte Inhalte und Admin-Rolle prüfen (README).'
    phase=complete
    exit 0
  fi
  sleep 1
done
echo 'Health-Check fehlgeschlagen. pm2 logs backend --lines 50 --nostream; Rollback laut README.'
exit 1
