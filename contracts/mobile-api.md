# API-Vertrag: Mobile-App ↔ Status-Backend

Stand: 27.11.2026, 11:45; KVB-Endpunkte ergänzt 27.11.2026 nachmittags. Änderungen erst hier abstimmen, dann in App und
Backend umsetzen. App: Seong/Leon. Backend + KVB-Dashboard: anderes Team.

## Grundregeln

- **Nur die KVB sieht alle Praxen.** Eine Praxis kommuniziert nur mit der KVB
  und hat keinen Zugriff auf Daten anderer Praxen.
- Deshalb getrennte Pfade:
  - `/api/status`, `/api/kvb/...`: nur KVB-Dashboard
  - `/api/practice/...`: nur Praxis-App
- Die App ruft **nie** `GET /api/status` auf.
- **Authentifizierung kommt später.** Bis dahin identifiziert sich die Praxis
  über `practiceName` bzw. den Header `X-Practice-Name` (URL-kodiert).
  Das ist bewusst unsicher (Name kann gefälscht werden) und wird durch ein
  Token ersetzt; dann prüft der Server die Rolle (KVB oder Praxis) pro Pfad.
- Status-Werte überall gleich: `OPERATIONAL`, `LIMITED`, `CLOSED`.
  Keine Meldung = „unbekannt“, nie als geöffnet werten.
- Zeitangaben ISO 8601 in UTC.

## Vorhanden im Backend (StatusResource.java)

### POST /api/status  ← App nutzt das

```json
{ "practiceName": "Praxis Dr. Huber", "status": "LIMITED", "message": "optional" }
```

Antwort `201`.

### GET /api/status  ← nur Dashboard

Alle Praxen, neueste zuerst.

## Neu fürs Backend: Nachrichten (KVB → App)

Die App ist fertig und nutzt bis dahin Demo-Nachrichten. Einschalten mit
`--dart-define=MESSAGES_FROM_BACKEND=true`.

### GET /api/practice/messages  (Header `X-Practice-Name`)

Nur Nachrichten, die die KVB an **diese** Praxis (oder an alle) geschickt hat.

```json
[
  {
    "id": "m-1",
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

### POST /api/practice/messages/{id}/answers  (Header `X-Practice-Name`)

```json
{ "answer": "Geöffnet" }
```

Erfolg `200`/`201`/`204`. Eine Antwort pro Praxis; alle Geräte der Praxis sehen sie.

### KVB-Dashboard → Backend (umgesetzt, Stand 27.11.2026)

Implementiert in `KvbMessageResource.java`, getestet in `MessageApiTest.java`.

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
  `practiceName` ≤ 200, `message` ≤ 255 Zeichen.
- `GET /api/status?since=2026-11-27T10:15:00Z`: nur neuere Meldungen (für Polling).
- `POST /api/practice/messages/{id}/answers`: `answer` muss eine der `options` sein,
  sonst `400`. Fremde oder unbekannte Nachricht → `404`. `201` bei erster Antwort,
  `200` beim Ändern (eine Antwort pro Praxis).
- Header `X-Practice-Name` fehlt oder ist kein gültiges URL-Encoding → `400`.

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

### Nachrichten Praxis → KVB (neu, Stand 27.11.2026 nachmittags)

Spezifiziert in `openapi.yaml` (Tag `notes`), implementiert in `NotesResource.java`, getestet in `NotesApiTest.java`.

- `POST /api/practice/notes` (Header `X-Practice-Name`), Body `{ "text": "…" }` (1–1000 Zeichen) → `201` mit der gespeicherten Nachricht.
- `GET /api/practice/notes` (Header `X-Practice-Name`) → eigene gesendete Nachrichten, neueste zuerst, mit `read` (hat die KVB sie gelesen).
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
- **Nächster Schritt: Sperren durch die KVB.** Login bleibt dauerhaft
  gespeichert, deshalb muss das Backend bei **jedem** Aufruf prüfen, ob das
  Token noch gültig ist. Vorschlag: `auth/login` bekommt zusätzlich
  `deviceName`, das Backend vergibt ein Token **pro Gerät**. Die KVB kann dann
  ein einzelnes Gerät oder die ganze Praxis sperren. Gesperrt → `401` auf
  jeden Aufruf. **In der App umgesetzt:** Bekommt `GET /api/practice/messages`,
  `POST .../answers` oder `POST /api/status` ein `401`, meldet sich die
  App sofort ab und zeigt auf dem Login: „Zugang … von der KVB gesperrt“.
  Durch das Polling passiert das spätestens 5 Sekunden nach der Sperre.
- **Später:** `GET areas` für die Karte, nur von der KVB freigegebene Areale
  mit Stufe `RED` oder `YELLOW`, ohne einzelne Praxen.
