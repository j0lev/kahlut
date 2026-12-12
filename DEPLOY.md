# kahluht online stellen

Diese Anleitung bringt das Quiz ins Netz: Der Spielserver läuft bei **Render**, die Oberfläche bei **Cloudflare**. Beides geht im kostenlosen Tarif.

Danach baut jeder `git push` beides automatisch neu.

## Überblick

```
Handys, Host, Beamer ──▶ Cloudflare   https://kahluht.<dein-konto>.workers.dev   (Oberfläche, statische Dateien)
                    └──▶ Render       https://<dienst>.onrender.com              (Spielserver, Lobbys, Punkte)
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

## 3. Oberfläche bei Cloudflare

Cloudflare legt neue Projekte aus GitHub als **Worker** an. Der Worker liefert hier nur die fertigen Dateien der Oberfläche aus, eigener Code läuft bei Cloudflare nicht. Was er ausliefert, steht in [wrangler.jsonc](wrangler.jsonc).

1. Im [Cloudflare-Dashboard](https://dash.cloudflare.com) links **Compute → Workers & Pages** öffnen und **Create application** wählen.
2. Das Repository von GitHub importieren: GitHub verbinden, Cloudflare Zugriff auf das Repository geben und es auswählen.
3. Die Einstellungen:

   | Einstellung | Wert |
   | --- | --- |
   | Name | `kahluht`. Muss genau so heißen wie `name` in [wrangler.jsonc](wrangler.jsonc), sonst bricht der Build ab |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` (die Vorgabe) |
   | Root directory | leer lassen bzw. `/` |

4. **Build-Variable** anlegen. Bietet der Dialog beim Anlegen kein Feld dafür an, geht es danach unter **Settings → Builds → Variables and secrets**:

   | Variable | Wert |
   | --- | --- |
   | `VITE_SERVER_URL` | deine Render-Adresse aus Schritt 2, z. B. `https://kahluht-server.onrender.com` (ohne `/` am Ende) |

   Nicht unter **Runtime variables and secrets** ganz oben in den Settings: Die gelten nur für Worker-Code zur Laufzeit, der Build sieht sie nicht.
5. Speichern bzw. **Deploy** wählen und warten, bis der Build durch ist.

Die Node-Version liest Cloudflare aus [.node-version](.node-version), die Abhängigkeiten installiert es selbst.

**Worker schon angelegt und der Build ist fehlgeschlagen?** Ohne [wrangler.jsonc](wrangler.jsonc) im Repository weiß `npx wrangler deploy` nicht, was es hochladen soll. Dann die Einstellungen unter **Settings → Builds** mit der Tabelle oben abgleichen, die Build-Variable anlegen und `wrangler.jsonc` committen und pushen. Der Push startet einen neuen Build.

`VITE_SERVER_URL` wird beim Bauen fest in die Seite eingetragen. Änderst du sie später, musst du neu bauen lassen. Am einfachsten mit einem leeren Commit:

```bash
git commit --allow-empty -m "Oberfläche neu bauen"
git push
```

**Adresse:** Sie steht im Worker unter **Settings → Domains & Routes** beim Eintrag `workers.dev`, etwa `https://kahluht.<dein-konto>.workers.dev`. Ist der Eintrag ausgeschaltet, dort einschalten.

**Prüfen:** `https://kahluht.<dein-konto>.workers.dev/host` öffnen. Oben steht der Quiz-Titel und „23 Fragen“. Steht dort länger „Verbinde …“, sieh dir Abschnitt 6 an.

## 4. Nur Verbindungen von deiner Seite erlauben (optional)

Standardmäßig nimmt der Server Verbindungen von jeder Webseite an. So beschränkst du ihn auf deine Cloudflare-Adresse:

1. Bei Render im Dienst unter **Environment** die Variable `CLIENT_ORIGIN` anlegen.
2. Als Wert deine Cloudflare-Adresse eintragen, z. B. `https://kahluht.<dein-konto>.workers.dev`. Mehrere Adressen trennst du mit Komma, etwa wenn du zusätzlich eine eigene Domain nutzt.
3. Speichern.

Vorschau-Versionen von Cloudflare (Adressen wie `https://1a2b3c4d-kahluht.<dein-konto>.workers.dev`) kommen dann nicht mehr an den Server. Für das Quiz brauchst du die nicht.

## 5. Generalprobe

1. Am Laptop `https://kahluht.<dein-konto>.workers.dev/host` öffnen und **Lobby eröffnen**.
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
| Der Hinweis bleibt, auch nach Minuten | Falsche Server-Adresse in der Oberfläche | Der Hinweis zeigt die Adresse, die die Seite benutzt. Stimmt sie nicht mit der Render-Adresse überein, `VITE_SERVER_URL` korrigieren und neu bauen lassen. Die Variable muss unter **Settings → Builds** stehen, nicht unter den Runtime-Variablen |
| Adresse stimmt, trotzdem keine Verbindung | `CLIENT_ORIGIN` passt nicht zur Seite | Wert bei Render prüfen (genau die Adresse aus der Browserzeile, ohne `/` am Ende) oder die Variable löschen |
| `/health` lädt nicht | Server-Deploy fehlgeschlagen | Bei Render im Dienst unter **Logs** nachsehen |
| Der QR-Code führt auf eine andere Adresse | Der QR-Code zeigt auf die Adresse, unter der der Host die Seite geöffnet hat | Host-Seite über die `workers.dev`-Adresse öffnen, oder bei Cloudflare zusätzlich die Build-Variable `VITE_PUBLIC_URL` auf die gewünschte Adresse setzen und neu bauen |
| `/join/123456` zeigt „Not found“ | In [wrangler.jsonc](wrangler.jsonc) fehlt `"not_found_handling": "single-page-application"` | Zeile wieder eintragen und pushen |
| Build-Log: „The name in your Wrangler configuration file … must match the name of your Worker“ | Der Worker heißt im Dashboard anders als in `wrangler.jsonc` | `name` in [wrangler.jsonc](wrangler.jsonc) auf den Namen aus dem Dashboard ändern und pushen |
| Build-Log: Wrangler findet keine Konfiguration oder kein „entry-point“ | `wrangler.jsonc` fehlt im Repository, oder **Root directory** zeigt in einen Unterordner | Datei committen und pushen, Root directory leer lassen |
| Cloudflare-Build bricht mit einem Node-Fehler ab | Falsche Node-Version | Unter **Settings → Builds → Variables and secrets** `NODE_VERSION` auf den Wert aus `.node-version` setzen und neu bauen |

## Ohne GitHub-Anbindung (Alternative)

Die Oberfläche lässt sich auch direkt vom eigenen Rechner hochladen. Wrangler liest dabei [wrangler.jsonc](wrangler.jsonc):

```bash
VITE_SERVER_URL=https://<deine-render-adresse> npm run build
npx wrangler deploy
```

Beim ersten Mal öffnet Wrangler den Browser zum Anmelden bei Cloudflare. Nach jeder Änderung musst du diese zwei Befehle selbst wieder ausführen. Der Server bei Render braucht in jedem Fall ein Git-Repository.

## Statt Worker: ein Pages-Projekt

Cloudflare Pages funktioniert genauso gut. Beim Anlegen unter **Create application** den Link zu Pages wählen (**Get started** bzw. **Continue to Pages**), dann **Import an existing Git repository**. Die Einstellungen:

| Einstellung | Wert |
| --- | --- |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `client/dist` |
| Root directory | leer lassen |
| Environment variable | `VITE_SERVER_URL` = deine Render-Adresse |

Pages ignoriert [wrangler.jsonc](wrangler.jsonc) und liefert für unbekannte Pfade von selbst die App aus. Die Adresse ist dann `https://<projekt>.pages.dev`.
