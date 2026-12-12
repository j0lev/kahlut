# kahluht online stellen

Diese Anleitung bringt das Quiz ins Netz: Der Spielserver läuft bei **Render**, die Oberfläche bei **Cloudflare Pages**. Beides geht im kostenlosen Tarif.

Danach baut jeder `git push` beides automatisch neu.

## Überblick

```
Handys, Host, Beamer ──▶ Cloudflare Pages   https://<projekt>.pages.dev        (Oberfläche, statische Dateien)
                    └──▶ Render             https://<dienst>.onrender.com      (Spielserver, Lobbys, Punkte)
```

Die Oberfläche muss wissen, wo der Server liegt. Deshalb kommt zuerst der Server, dann die Oberfläche.

Du brauchst:

- ein Konto bei [GitHub](https://github.com), [Render](https://render.com) und [Cloudflare](https://dash.cloudflare.com),
- Git und Node.js ab 22.18 auf deinem Rechner, um vorher lokal zu testen (siehe [README.md](README.md)).

Die Beschriftungen in den Dashboards ändern sich ab und zu ein wenig. Wenn ein Knopf etwas anders heißt, such nach dem ähnlichsten.

## 1. Code auf GitHub

Leg das Repository **privat** an. Die Lösungen aller Fragen stehen im Code ([server/src/quiz.ts](server/src/quiz.ts)), in einem öffentlichen Repository könnte sie jeder vorher nachlesen. Render und Cloudflare kommen trotzdem dran, du gibst ihnen beim Verbinden Zugriff.

Im Projektordner:

```bash
git init -b main
git add .
git commit -m "kahluht"
```

Dann auf GitHub **New repository** wählen, einen Namen eingeben (z. B. `kahluht`), **Private** auswählen und ohne README anlegen. GitHub zeigt danach die Adresse des Repositorys. Damit:

```bash
git remote add origin https://github.com/<dein-name>/kahluht.git
git push -u origin main
```

Mit der GitHub-CLI geht beides in einem Schritt: `gh repo create kahluht --private --source . --push`.

`node_modules`, Build-Ordner, `.env`-Dateien und die Fragen-PDF stehen in [.gitignore](.gitignore) und landen nicht auf GitHub.

## 2. Server bei Render

Die Einstellungen liegen schon in [render.yaml](render.yaml): Node-Dienst im kostenlosen Tarif in Frankfurt, mit Build- und Startbefehl und Health-Check.

1. Im [Render-Dashboard](https://dashboard.render.com) oben **New → Blueprint** wählen.
2. GitHub verbinden, falls noch nicht geschehen, und Render Zugriff auf das Repository `kahluht` geben.
3. Das Repository auswählen. Render findet die `render.yaml` und zeigt den Dienst `kahluht-server` an.
4. Einen Namen für die Blueprint vergeben (egal welchen) und **Deploy Blueprint** bzw. **Apply** wählen.
5. Warten, bis der Dienst **Live** ist. Das dauert ein paar Minuten.
6. Den Dienst öffnen und oben die Adresse kopieren, z. B. `https://kahluht-server.onrender.com`. Ist der Name schon vergeben, hängt Render etwas an, dann gilt die angezeigte Adresse.

**Prüfen:** `https://<deine-render-adresse>/health` im Browser öffnen. Die Antwort muss `{"ok":true,"games":0}` sein.

### Host-Passwort (empfohlen)

Ohne Passwort kann jeder, der die Adresse kennt, eine Lobby eröffnen. Das stört dein Quiz nicht, aber mit Passwort hat nur der Host die Kontrolle:

1. Im Dienst links **Environment** öffnen.
2. **Add Environment Variable**: Key `HOST_PASSWORD`, Value ein Passwort deiner Wahl.
3. Speichern. Render startet den Dienst dann neu.

Auf der Host-Seite erscheint danach ein Passwortfeld.

## 3. Oberfläche bei Cloudflare Pages

1. Im [Cloudflare-Dashboard](https://dash.cloudflare.com) links **Workers & Pages** öffnen und **Create application** wählen.
2. Den Reiter bzw. Link **Pages** wählen, dann **Import an existing Git repository** (heißt manchmal auch **Connect to Git**).
   Achte darauf, dass du wirklich ein **Pages**-Projekt anlegst und keinen Worker.
3. GitHub verbinden, Cloudflare Zugriff auf `kahluht` geben und das Repository auswählen.
4. Die Build-Einstellungen:

   | Einstellung | Wert |
   | --- | --- |
   | Project name | z. B. `kahluht`, daraus wird die Adresse `kahluht.pages.dev` |
   | Production branch | `main` |
   | Framework preset | `None` |
   | Build command | `npm run build` |
   | Build output directory | `client/dist` |
   | Root directory | leer lassen |

5. Unter **Environment variables (advanced)** eine Variable hinzufügen:

   | Variable | Wert |
   | --- | --- |
   | `VITE_SERVER_URL` | deine Render-Adresse aus Schritt 2, z. B. `https://kahluht-server.onrender.com` (ohne `/` am Ende) |

6. **Save and Deploy** wählen und warten, bis der Build durch ist.

Die Node-Version liest Cloudflare aus [.node-version](.node-version), die Abhängigkeiten installiert es selbst.

`VITE_SERVER_URL` wird beim Bauen fest in die Seite eingetragen. Änderst du sie später (unter **Settings → Variables and Secrets**), musst du neu bauen lassen: unter **Deployments** beim letzten Deployment **Retry deployment** wählen oder einfach einen neuen Commit pushen.

**Prüfen:** `https://<projekt>.pages.dev/host` öffnen. Oben steht der Quiz-Titel und „23 Fragen“. Steht dort länger „Verbinde …“, sieh dir Abschnitt 6 an.

## 4. Nur Verbindungen von deiner Seite erlauben (optional)

Standardmäßig nimmt der Server Verbindungen von jeder Webseite an. So beschränkst du ihn auf deine Pages-Adresse:

1. Bei Render im Dienst unter **Environment** die Variable `CLIENT_ORIGIN` anlegen.
2. Als Wert deine Pages-Adresse eintragen, z. B. `https://kahluht.pages.dev`. Mehrere Adressen trennst du mit Komma, etwa wenn du zusätzlich eine eigene Domain nutzt.
3. Speichern.

Vorschau-Deployments von Cloudflare (Adressen wie `https://1a2b3c4d.kahluht.pages.dev`) kommen dann nicht mehr an den Server. Für das Quiz brauchst du die nicht.

## 5. Generalprobe

1. Am Laptop `https://<projekt>.pages.dev/host` öffnen und **Lobby eröffnen**.
2. **Präsentation öffnen** und dort **Ohne Vollbild starten** wählen.
3. Mit dem Handy den QR-Code scannen, einen Namen eingeben und beitreten. Am besten mit zwei, drei Handys.
4. Ein paar Fragen durchklicken, auch eine Kapitelkarte.
5. Am Host-Pult **Lobby schließen**.

Teste einmal im WLAN, in dem die Feier stattfindet. Manche Gast-WLANs blockieren WebSockets. Das Spiel weicht dann auf eine langsamere Verbindungsart aus und funktioniert in der Regel trotzdem.

## 6. Am Tag der Feier

- **Server wecken:** Im kostenlosen Tarif schläft der Render-Dienst nach 15 Minuten ohne Besucher ein. Das Aufwachen dauert etwa eine Minute. Öffne deshalb 5 bis 10 Minuten vorher die Host-Seite oder `https://<deine-render-adresse>/health`. Solange Handys oder die Präsentation verbunden sind, bleibt er wach.
- **Nichts pushen, solange gespielt wird.** Jeder Push auf `main`, der den Server betrifft, startet ihn neu, und laufende Spiele liegen nur im Arbeitsspeicher. Ein Neustart beendet das Quiz für alle.
- **Beamer:** Präsentationsfenster aufs Whiteboard ziehen, dort **Im Vollbild starten** klicken. Dieser Klick schaltet auch den Ton frei. Weiter geht es mit Leertaste, Pfeiltaste oder einem Presenter, `F` schaltet das Vollbild um, `M` den Ton.

## 7. Später etwas ändern

Fragen ändern, committen, pushen:

```bash
git add server/src/quiz.ts
git commit -m "Fragen angepasst"
git push
```

Render baut den Server neu, wenn sich etwas außerhalb von `client/` und den Anleitungen geändert hat. Cloudflare baut die Oberfläche bei jedem Push neu. Nach ein paar Minuten ist beides live. Vorher lokal mit `npm test` prüfen: Der Test findet Fehler im Quiz, etwa eine Frage ohne richtige Antwort.

## Wenn etwas nicht klappt

| Was du siehst | Woran es liegt | Was hilft |
| --- | --- | --- |
| Unten steht lange „Verbinde mit dem Server …“ | Der Server wacht gerade auf | Bis zu einer Minute warten |
| Der Hinweis bleibt, auch nach Minuten | Falsche Server-Adresse in der Oberfläche | Der Hinweis zeigt die Adresse, die die Seite benutzt. Stimmt sie nicht mit der Render-Adresse überein, `VITE_SERVER_URL` korrigieren und neu bauen lassen |
| Adresse stimmt, trotzdem keine Verbindung | `CLIENT_ORIGIN` passt nicht zur Seite | Wert bei Render prüfen (genau `https://<projekt>.pages.dev`) oder die Variable löschen |
| `/health` lädt nicht | Server-Deploy fehlgeschlagen | Bei Render im Dienst unter **Logs** nachsehen |
| Der QR-Code führt auf eine andere Adresse | Der QR-Code zeigt auf die Adresse, unter der der Host die Seite geöffnet hat | Host-Seite über die `pages.dev`-Adresse öffnen, oder bei Cloudflare zusätzlich `VITE_PUBLIC_URL` auf die gewünschte Adresse setzen und neu bauen |
| `/join/123456` zeigt „Seite nicht gefunden“ | Im Ordner `client/public` liegt eine `404.html` | Die Datei löschen: Ohne sie liefert Cloudflare für jede Adresse die App aus |
| Cloudflare-Build bricht mit einem Node-Fehler ab | Falsche Node-Version | Unter **Settings → Variables and Secrets** `NODE_VERSION` auf den Wert aus `.node-version` setzen und neu bauen |

## Ohne GitHub-Anbindung (Alternative)

Die Oberfläche lässt sich auch direkt vom eigenen Rechner hochladen:

```bash
VITE_SERVER_URL=https://<deine-render-adresse> npm run build
npx wrangler pages deploy client/dist --project-name kahluht
```

Beim ersten Mal öffnet Wrangler den Browser zum Anmelden bei Cloudflare. Nach jeder Änderung musst du diese zwei Befehle selbst wieder ausführen. Ein so angelegtes Projekt lässt sich später nicht mehr mit GitHub verbinden. Der Server bei Render braucht in jedem Fall ein Git-Repository.
