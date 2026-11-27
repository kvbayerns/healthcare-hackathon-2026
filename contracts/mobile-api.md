# API-Vertrag: Mobile-App ↔ Status-Backend

Stand: 27.11.2026, 11:45. Änderungen erst hier abstimmen, dann in App und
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

### Vorschlag fürs Dashboard (Sache des Backend-Teams)

- `POST /api/kvb/messages`: Nachricht/Abfrage an alle oder an ausgewählte Praxen
- `GET /api/kvb/messages/{id}/answers`: Antworten und wer **nicht** geantwortet hat

## Offene Punkte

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
