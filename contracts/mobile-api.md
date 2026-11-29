# API-Domänennotizen: Praxis-App ↔ Spring-Boot-Backend

Die verbindlichen Schnittstellen stehen in [`practice-openapi.yaml`](practice-openapi.yaml)
und [`operator-openapi.yaml`](operator-openapi.yaml). Diese Notizen erläutern
Fachregeln und die Demo; bei Abweichungen gelten die OpenAPI-Verträge. Änderungen
zuerst in den Verträgen abstimmen und dann in App und Backend umsetzen.

## Grundregeln

- **Nur die KVB sieht alle Praxen.** Eine Praxis kommuniziert nur mit der KVB
  und hat keinen Zugriff auf Daten anderer Praxen.
- Deshalb getrennte Pfade:
  - `GET /api/status`, `/api/kvb/...`, `/api/dashboard/...`: nur KVB-Personal
  - `POST /api/status`, `/api/practice/...`: nur Praxis-App
- Die App ruft **nie** `GET /api/status` auf.
- Praxisaufrufe benötigen `Authorization: Bearer <Token>` aus `/auth/login`.
  Der Server leitet die Praxis ausschließlich aus dem gültigen Token ab;
  `X-Practice-Name` und `practiceName` im Status-Body bestimmen keine Identität.
  Fehlendes, ungültiges, widerrufenes oder gesperrtes Token → `401`.
- KVB-Aufrufe benötigen eigene HTTP-Basic-Zugangsdaten; Praxis-Tokens gelten nicht
  für KVB, und KVB-Zugangsdaten nicht für Praxisaufrufe. Browser öffnen `/auth/staff`
  für den Login-Dialog; nach erfolgreichem Login folgt ein Redirect zum Dashboard.
  Ohne konfigurierte `staff.auth.username` und `staff.auth.password` (Umgebung:
  `STAFF_AUTH_USERNAME`, `STAFF_AUTH_PASSWORD`) ist KVB-Zugriff gesperrt.
- Ändernde KVB-Aufrufe benötigen `X-Requested-With: XMLHttpRequest` und bei gesetztem
  `Origin` denselben Origin wie das Backend; Ablehnung → `403`. Swagger und manuelle
  Clients müssen den Header ebenfalls setzen. Transport über HTTPS; hinter einem Proxy
  muss die vertrauenswürdige Weiterleitung von Host und Schema konfiguriert sein.
- Status-Werte überall gleich: `OPERATIONAL`, `LIMITED`, `CLOSED`.
  Keine Meldung = „unbekannt“, nie als geöffnet werten.
- Zeitangaben ISO 8601 in UTC.

## Status im Spring-Boot-Backend (`web/StatusResource.java`)

### POST /api/status  ← Praxis-API

Die aktuelle Flutter-Oberfläche hat keinen Status-Button; Störungsmeldungen
erzeugen serverseitig entsprechende Statusmeldungen.

```json
{ "practiceName": "Praxis Dr. Huber", "status": "LIMITED", "message": "optional" }
```

Antwort `201`.

### GET /api/status  ← nur Dashboard

Alle Praxen, neueste zuerst.

## Nachrichten (KVB → App)

Die Praxis-App verwendet die implementierte Spring-Boot-API mit
`--dart-define=MESSAGES_FROM_BACKEND=true` und einer Backend-Adresse.

### GET /api/practice/messages  (Bearer-Token)

Nur Nachrichten, die die KVB an **diese** Praxis (oder an alle) geschickt hat.

```json
[
  {
    "id": "1",
    "type": "SURVEY",
    "title": "Ist Ihre Praxis heute geöffnet?",
    "body": "Abfrage der KVB für Ihr Gebiet.",
    "sentAt": "2026-11-27T10:15:00Z",
    "options": ["Geöffnet", "Eingeschränkt", "Geschlossen"],
    "answer": null
  }
]
```

- `type`: `INFO` oder `SURVEY`
- `options`: legt die KVB pro Abfrage fest
- `answer`: Antwort **dieser** Praxis, `null` solange offen

### POST /api/practice/messages/{id}/answers  (Bearer-Token)

```json
{ "answer": "Geöffnet" }
```

Erfolg `201` bei der ersten Antwort, `200` beim Ändern. Eine Antwort pro Praxis;
alle Geräte der Praxis sehen sie.

### KVB-Dashboard → Backend

Implementiert in `web/KvbMessageResource.java`, getestet in `web/MessageApiTest.java`.

#### POST /api/kvb/messages  ← nur Dashboard

```json
{
  "type": "SURVEY",
  "title": "Können Sie arbeiten?",
  "body": "Hochwasser im Raum Regensburg.",
  "options": ["Geöffnet", "Eingeschränkt", "Geschlossen"],
  "recipients": ["Praxis Dr. Huber", "Praxis Regensburg · 0042"],
  "target": { "lat": 49.0134, "lon": 12.1016, "radiusKm": 3.5, "label": "Hochwasser – Regensburg" }
}
```

- `type`: `INFO` (keine `options`) oder `SURVEY` (2–6 verschiedene `options`, je ≤ 60 Zeichen).
- `recipients` weglassen = **an alle Praxen**. Sonst 1–20 000 Praxisnamen; die Liste
  wird beim Senden **eingefroren** (spätere Änderungen am Gebiet ändern sie nicht).
- `target` (optional): wie das Dashboard die Empfänger gewählt hat (Mittelpunkt + Radius
  in km). Nur zur Nachvollziehbarkeit; maßgeblich ist `recipients`.
- Grenzen: `title` ≤ 120, `body` ≤ 2000 Zeichen. Fehler → `400`.
- Antwort `201` mit `id`, `sentAt`, `recipients` (Anzahl, `null` = alle), `answered`.

#### GET /api/kvb/messages  ← nur Dashboard

Alle gesendeten Nachrichten, neueste zuerst, je mit Anzahl Antworten.

#### GET /api/kvb/messages/{id}/answers  ← nur Dashboard

```json
{
  "id": "7", "recipients": 2, "answered": 1,
  "counts": { "Geöffnet": 0, "Eingeschränkt": 1, "Geschlossen": 0 },
  "answers": [ { "practiceName": "Praxis Dr. Huber", "answer": "Eingeschränkt", "answeredAt": "2026-11-27T12:41:03Z" } ],
  "pending": ["Praxis Regensburg · 0042"]
}
```

`pending` = wer **nicht** geantwortet hat; `null` bei Nachrichten an alle (dort gibt es
keine feste Grundgesamtheit). Keine Antwort ist nie „geschlossen“.

#### Ergänzungen an bestehenden Endpunkten

- `POST /api/status`: `status` muss `OPERATIONAL`, `LIMITED` oder `CLOSED` sein, sonst `400`.
  Das bisher erforderliche `practiceName`-Feld wird für die Identität ignoriert;
  `message` höchstens 255 Zeichen.
- `GET /api/status?since=2026-11-27T10:15:00Z`: nur neuere Meldungen (für Polling).
- `POST /api/practice/messages/{id}/answers`: `answer` muss eine der `options` sein,
  sonst `400`. Fremde oder unbekannte Nachricht → `404`. `201` bei erster Antwort,
  `200` beim Ändern (eine Antwort pro Praxis).
- Fehlendes oder ungültiges Bearer-Token → `401`; ein Praxisname-Header wird ignoriert.

#### So zeigt das Dashboard die Status an

| App sendet | Dashboard-Karte |
|---|---|
| `OPERATIONAL` / Antwort „Geöffnet“ | verfügbar (grün) |
| `LIMITED` / „Eingeschränkt“ | verfügbar, als **eingeschränkt** markiert |
| `CLOSED` / „Geschlossen“ | nicht verfügbar (rot) |
| keine Meldung | unbekannt (grau), nie „geöffnet“ |

Eine neue `CLOSED`- oder `LIMITED`-Meldung erscheint im Dashboard als **Lagevorschlag**
(„Praxis X meldet eine Störung“). Eine Lage entsteht erst, wenn die KVB bestätigt.

#### Demo-Verknüpfung (bis das KVB-Register angebunden ist)

Die Karte nutzt echte Standorte aus OpenStreetMap, aber fiktive Namen. Damit die
Demo-Praxis der App auf der Karte erscheint, ordnet das Dashboard **„Praxis Dr. Huber“**
einem Standort in Regensburg zu (`DEMO_LINKS` in `api.js`). Weitere App-Praxen dort
eintragen. Später kommt der Standort aus dem Register.

### Nachrichten Praxis → KVB

Spezifiziert in `practice-openapi.yaml` und `operator-openapi.yaml`, implementiert in `web/NotesResource.java`, getestet in `web/NotesApiTest.java`.

- `POST /api/practice/notes` (Bearer-Token), Body `{ "text": "…" }` (1–1000 Zeichen) → `201` mit der gespeicherten Nachricht.
- `GET /api/practice/notes` (Bearer-Token) → eigene gesendete Nachrichten, neueste zuerst, mit `read` (hat die KVB sie gelesen).
- `GET /api/kvb/notes?since=…` ← nur Dashboard (Benachrichtigungsbereich).
- `POST /api/kvb/notes/{id}/read` ← nur Dashboard → `204`.

Das Dashboard zeigt diese Nachrichten, App-Statusmeldungen und Umfrage-Antworten in der **Glocke** oben rechts,
mit „Antworten“ (Nachricht nur an diese Praxis) und „Auf Karte“.

**Störungen aus der App** (PR #12): `Störung: <Art> – <Notiz>` erzeugt im Dashboard einen Lagevorschlag mit
der passenden Art; `Störung behoben: <Art>` entfernt ihn wieder.



- **Entschieden: ein Account pro Praxis.** Die KVB schickt Benutzername und
  Passwort an die Praxis. Dieselben Zugangsdaten gelten auf mehreren Geräten.
  Folge fürs Backend: Status und Antworten gehören dem Account, also der
  Praxis. Hat ein Gerät eine Abfrage beantwortet, liefert `GET /api/practice/messages` die
  Antwort auch an alle anderen Geräte.
- **Sperren durch die KVB:** `auth/login` vergibt ein Token pro Gerät.
  Das Backend prüft bei jedem Praxisaufruf, ob das Token gültig und die Praxis
  nicht gesperrt ist. Logout widerruft das Gerätetoken; eine Kontosperre widerruft
  alle Gerätetokens. Gesperrt oder widerrufen → `401` auf jeden Praxisaufruf.
  **In der App umgesetzt:** Bekommt `GET /api/practice/messages`,
  `POST .../answers` oder `POST /api/status` ein `401`, meldet sich die
  App sofort ab und zeigt auf dem Login: „Zugang … von der KVB gesperrt“.
- **Später:** `GET areas` für die Karte, nur von der KVB freigegebene Areale
  mit Stufe `RED` oder `YELLOW`, ohne einzelne Praxen.
