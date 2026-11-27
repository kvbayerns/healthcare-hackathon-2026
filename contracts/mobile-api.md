# API-Vertrag: Mobile-App ↔ Status-Backend

Stand: 27.11.2026. So ist es in `apps/mobile` implementiert. Änderungen erst
hier abstimmen, dann in App und Backend umsetzen.

## Grundregeln

- Alle Pfade relativ zu `API_BASE_URL` (endet mit `/`), z. B. `http://localhost:8080/`.
- Alle Aufrufe außer `auth/login` mit `Authorization: Bearer <accessToken>`.
- **Der Server liest den Benutzer aus dem Token.** Kein Endpunkt nimmt eine
  Benutzer- oder Praxis-ID entgegen. Eine Praxis sieht nie Daten anderer
  Praxen; nur die KVB (Dashboard) sieht alles.
- **Die KVB entscheidet, welche Nachrichten ein Benutzer bekommt.** Die App
  zeigt alles an, was `GET messages` liefert, und filtert nichts selbst.
- Zeitangaben ISO 8601 in UTC, z. B. `2026-11-27T10:15:00Z`.
- Die App fragt Nachrichten alle 5 Sekunden ab (Polling). Push kommt später.

## Anmeldung

### POST auth/login

```json
// Anfrage
{ "username": "...", "password": "..." }

// 200
{
  "accessToken": "...",
  "expiresIn": 3600,
  "user": { "id": "42", "displayName": "Praxis Dr. Huber", "roles": ["user"] }
}
```

`401` bei falschen Zugangsdaten.

### GET auth/me

Antwort wie `user` oben. Wird beim App-Start zum Wiederherstellen der Sitzung genutzt.

### POST auth/logout

Antwort wird ignoriert.

## Statusmeldung (App → KVB)

### POST statuses

```json
{ "type": "OK", "note": "optional" }
```

- `type`: `OK` oder `PROBLEM`
- Erfolg: `201`

## Nachrichten (KVB → App)

### GET messages

Alle Nachrichten, die die KVB für diesen Benutzer freigegeben hat.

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

- `type`: `INFO` (nur lesen) oder `SURVEY` (Abfrage mit Antwort)
- `options`: Antwortmöglichkeiten, legt die KVB pro Abfrage fest
- `answer`: bereits gegebene Antwort, `null` solange offen

### POST messages/{id}/answers

```json
{ "answer": "Geöffnet" }
```

- `answer` muss einer der `options` sein.
- Erfolg: `200`, `201` oder `204`.
- Unbeantwortete Abfragen wertet die KVB als „unbekannt“, nie als geöffnet.

## Offene Punkte

- **Entschieden: ein Account pro Praxis.** Die KVB schickt Benutzername und
  Passwort an die Praxis. Dieselben Zugangsdaten gelten auf mehreren Geräten.
  Folge fürs Backend: Status und Antworten gehören dem Account, also der
  Praxis. Hat ein Gerät eine Abfrage beantwortet, liefert `GET messages` die
  Antwort auch an alle anderen Geräte.
- **Nächster Schritt: Sperren durch die KVB.** Login bleibt dauerhaft
  gespeichert, deshalb muss das Backend bei **jedem** Aufruf prüfen, ob das
  Token noch gültig ist. Vorschlag: `auth/login` bekommt zusätzlich
  `deviceName`, das Backend vergibt ein Token **pro Gerät**. Die KVB kann dann
  ein einzelnes Gerät oder die ganze Praxis sperren. Gesperrt → `401` auf
  jeden Aufruf. **In der App umgesetzt:** Bekommt `GET messages`,
  `POST messages/{id}/answers` oder `POST statuses` ein `401`, meldet sich die
  App sofort ab und zeigt auf dem Login: „Zugang … von der KVB gesperrt“.
  Durch das Polling passiert das spätestens 5 Sekunden nach der Sperre.
- **Später:** `GET areas` für die Karte, nur von der KVB freigegebene Areale
  mit Stufe `RED` oder `YELLOW`, ohne einzelne Praxen.
