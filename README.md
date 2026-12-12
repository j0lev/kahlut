# kahluht

Ein Live-Quiz für Gruppen: Ein Host eröffnet eine Lobby, das Publikum scannt den QR-Code und spielt am Handy mit, die Präsentation läuft auf dem Whiteboard oder Beamer. Drei feste Quizze stehen im Code, der Host wählt in der Lobby: das luhbots-Weihnachtsquiz von der Feier-Liste (23 Fragen, zwei Kapitel), „Frohe Botnachten“ (20 Fragen aus Website, GitHub und Turnierberichten, drei Kapitel) und „Zugabe!“ (23 Fragen, die am Abend spontan dazukamen, drei Kapitel).

Fragetypen: eine Antwort, mehrere Antworten, Schätzfrage (auch auf logarithmischer Skala, etwa für Wahrscheinlichkeiten), Zuordnung („Verkabeln“) und Reihenfolge. Antworten können Text, Bilder oder Audioclips sein.

Wie du das Quiz online stellst, steht in [DEPLOY.md](DEPLOY.md).

## Lokal starten

Voraussetzung ist Node.js ab 22.18. Der Server führt seine TypeScript-Dateien direkt aus, das können ältere Versionen nicht.

```bash
npm install
npm run dev
```

Meldet der Start eine zu alte Node-Version, obwohl eine neue installiert ist, liegen mehrere Installationen im `PATH`. `which -a node` zeigt alle, die erste gewinnt.

Danach läuft der Spielserver auf Port 3001 und die Oberfläche auf Port 5173.

- Zum Ausprobieren am eigenen Rechner: <http://localhost:5173/host>
- Mit Handys im selben WLAN: die Seite über die Netzwerkadresse öffnen, die Vite beim Start als `Network:` ausgibt (z. B. `http://192.168.0.20:5173/host`). Der QR-Code zeigt immer auf die Adresse, unter der der Host die Seite geöffnet hat. Mit `localhost` kämen die Handys nicht an.

## Ein Quiz leiten

1. `/host` öffnen und **Lobby eröffnen** wählen.
2. **Präsentation öffnen** wählen, das neue Fenster auf das Whiteboard ziehen und dort **Im Vollbild starten** anklicken. Dieser Klick schaltet auch den Ton frei.
3. Das Publikum scannt den QR-Code oder gibt die PIN auf der Startseite ein und wählt einen Namen.
4. Weiter geht es Schritt für Schritt mit dem großen Knopf am Host-Pult oder direkt in der Präsentation.

Jedes Kapitel beginnt mit einer Titelkarte. Sie bleibt stehen, bis du weiterschaltest, damit du etwas dazu sagen kannst.

Tasten in der Präsentation:

| Taste | Wirkung |
| --- | --- |
| Leertaste, Enter, → oder Bild ↓ | nächster Schritt (funktioniert auch mit einem Presenter) |
| F | Vollbild an/aus |
| M | Ton an/aus |

Am Host-Pult stehen außerdem die Lösung der laufenden Frage samt Kommentar, die Liste der Spieler (mit Entfernen) und **Lobby schließen**. Nach der Siegerehrung bringt **Nochmal spielen** alle zurück in die Lobby. Die Spieler bleiben, die Punkte beginnen bei null.

Spieler, die die Seite neu laden oder kurz die Verbindung verlieren, behalten Platz und Punkte.

## Punkte

Jede Frage bringt bis zu 1000 Punkte. Wer sofort antwortet, bekommt die volle Punktzahl, wer in letzter Sekunde antwortet, die Hälfte.

- **Mehrere Antworten:** Teilpunkte für jeden Treffer, Abzug für jede falsche Auswahl. Man kann auch nichts auswählen und „Keine davon“ abschicken.
- **Schätzfrage:** Je näher, desto mehr. Außerhalb der Toleranz gibt es nichts. Auf logarithmischer Skala zählt, um welchen Faktor man danebenliegt: Bei der Rickroll-Frage bringt 1/100 statt 1/1000 noch die Hälfte.
- **Verkabeln:** Anteil der richtigen Verbindungen.
- **Reihenfolge:** Anteil der Einträge an der richtigen Stelle.
- **Fangfrage:** Keine Option ist richtig. Punkte gibt es nur für „Keine davon“.

## Das Quiz ändern

Die Quizze liegen in [server/src/quizzes/](server/src/quizzes/), eine Datei pro Quiz, gruppiert in Kapitel. Welche zur Auswahl stehen, legt `QUIZZES` in [server/src/quiz.ts](server/src/quiz.ts) fest; die Typen dort beschreiben, was jede Frageart braucht. Lösungen bleiben auf dem Server und werden erst bei der Auflösung an die Geräte geschickt.

Ein paar Felder, die nicht selbsterklärend sind:

| Feld | Wirkung |
| --- | --- |
| `note` | Kommentar zur Lösung. Erscheint bei der Auflösung in einer Sprechblase auf dem Beamer und auf den Handys. |
| `noneCorrect: true` | Fangfrage bei mehreren Antworten: Keine Option ist richtig, Punkte gibt es nur für „Keine davon“. Ohne das Feld verlangt die Prüfung mindestens eine richtige Antwort. |
| `scale: 'log'` | Schätzskala, auf der jede Zehnerpotenz gleich viel Platz bekommt. `tolerance` zählt dann in Zehnerpotenzen. |
| `prefix` / `unit` | Text vor bzw. nach der Zahl, z. B. `'1/'` oder `'mm'`. |

Bilder und Audioclips kommen nach `client/public/media/` (Ordner bei Bedarf anlegen) und werden im Quiz als `/media/dateiname` angegeben. Die Dateinamen sollten nichts über die Lösung verraten, weil man sie im Browser sehen kann.

Nach Änderungen prüft `npm test` das Quiz auf Fehler (keine oder zu viele richtige Antworten, zu wenige Optionen, Lösung außerhalb des Schätzbereichs) und spielt mit einem eigenen Testquiz eine komplette Runde gegen den Server.

## Deployment

Das Backend läuft bei Render, das Frontend bei Cloudflare als Worker, der nur statische Dateien ausliefert. Beide bauen direkt aus demselben Git-Repository. Die Schritt-für-Schritt-Anleitung steht in [DEPLOY.md](DEPLOY.md), hier nur die Einstellungen zum Nachschlagen.

| Wo | Einstellung | Wert |
| --- | --- | --- |
| Render | Blueprint | [render.yaml](render.yaml) |
| Render | `HOST_PASSWORD` | optional: Nur wer es kennt, kann eine Lobby eröffnen |
| Render | `CLIENT_ORIGIN` | optional: Adresse des Frontends, z. B. `https://kahluht.<konto>.workers.dev`; mehrere mit Komma trennen |
| Cloudflare | Worker-Konfiguration | [wrangler.jsonc](wrangler.jsonc): Name, Ordner `client/dist`, Fallback auf `index.html` |
| Cloudflare | Build command | `npm run build` |
| Cloudflare | Deploy command | `npx wrangler deploy` |
| Cloudflare | Root directory | leer |
| Cloudflare | `VITE_SERVER_URL` | Build-Variable: Adresse des Render-Dienstes, z. B. `https://kahluht-server.onrender.com` |
| Cloudflare | `VITE_PUBLIC_URL` | optional, Build-Variable: Adresse für den QR-Code, falls sie abweicht |

Die `VITE_`-Werte werden beim Bauen fest eingetragen, nach einer Änderung muss das Frontend neu gebaut werden. Laufende Spiele liegen nur im Arbeitsspeicher des Servers: Ein Server-Deploy beendet sie. Änderungen nur am Frontend lösen keinen Server-Deploy aus.

## Aufbau

```
client/   Oberfläche (React, Vite): Handy, Host-Pult, Präsentation
server/   Spielserver (Node, socket.io): Lobbys, Zeit, Punkte
shared/   Nachrichten zwischen beiden (nur Typen)
```

Die Seiten: `/` Beitreten, `/join/<PIN>` Ziel des QR-Codes, `/play` Spielansicht, `/host` Host-Pult, `/screen` Präsentation.

## Befehle

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Server und Oberfläche mit automatischem Neuladen |
| `npm test` | Quiz prüfen und eine komplette Testrunde gegen den Server spielen |
| `npm run typecheck` | Typprüfung für Server und Oberfläche |
| `npm run build` | Oberfläche nach `client/dist` bauen |
| `npm start` | Server starten wie in Produktion |
