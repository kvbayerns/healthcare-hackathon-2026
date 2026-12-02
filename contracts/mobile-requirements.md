# Anforderungen der Praxis-App an die API-Spezifikation

Diese Anforderungsliste dokumentiert den Planungsstand vom 27.11.2026, nicht
den vollständigen Implementierungsstand. Das aktive Backend ist Spring Boot in
`services/planb_backend/`; die verbindlichen Endpunkte stehen in
[`practice-openapi.yaml`](practice-openapi.yaml) und
[`operator-openapi.yaml`](operator-openapi.yaml). Noch offene Funktionen sind
in der [App-Anleitung](../mobil/app/README.md#not-built-yet) aufgeführt.

## Was die App ist (Entscheidung 27.11.)

Die App ist der **Kanal zwischen KVB und Praxis in der Krise**. Reihenfolge der Wichtigkeit:

1. **Meldungen der KVB** sofort sehen (Push)
2. **Umfragen der KVB** sofort beantworten
3. **Störung melden**, wenn die Praxis ein Problem hat

**Kein Status-Button** (geöffnet/eingeschränkt/geschlossen) in der App. Ob eine
Praxis geöffnet ist, fragt die KVB bei Bedarf per Umfrage ab. Damit gilt
weiterhin: **keine Antwort = unbekannt**, nie „alles in Ordnung“.

## Grundregeln

| # | Regel |
|---|---|
| G1 | Nur die KVB sieht alle Praxen. Eine Praxis sieht nur Nachrichten an sie und ihre eigenen Meldungen. |
| G2 | Der Server erkennt die Praxis aus dem Token, **nicht** aus einem Feld im Request. |
| G3 | Ein Account pro Praxis, mehrere Geräte. Antworten und Störungen gehören der Praxis; alle Geräte sehen dasselbe. |
| G4 | **Kein automatisches Logout.** Token gilt, bis die KVB sperrt oder das Gerät sich abmeldet. |
| G5 | Gesperrt oder ungültig → immer HTTP `401`. Die App meldet sich dann sofort ab. |
| G6 | Zeiten in ISO 8601 UTC. Fehler mit HTTP-Status + kurzer Meldung. |
| G7 | Keine Patientendaten in Freitext (Hinweis in der App). |

## Anforderungen

**P1 = für die Demo nötig, P2 = danach, P3 = später.**

### 1. Meldungen der KVB (KVB → Praxis)
| # | Prio | Anforderung |
|---|---|---|
| M1 | P1 | Nachrichten an **diese** Praxis abrufen: ID, Typ (`INFO` / `SURVEY`), Titel, Text, Zeit, Absender KVB |
| M2 | P1 | **Push** bei neuer Nachricht: App registriert Push-Token pro Gerät; Server schickt Push an alle Geräte der Zielpraxen (APNs, ggf. über Firebase Cloud Messaging) |
| M3 | P1 | **Dashboard:** KVB verschickt eine Nachricht an alle Praxen oder an ausgewählte Praxen/Areale |
| M4 | P1 | Nur neue Nachrichten seit Zeitpunkt X. Rückfall, falls Push ausfällt oder noch nicht fertig ist (App fragt dann alle paar Sekunden) |
| M5 | P2 | Ganzer Verlauf (Archiv) |

### 2. Umfragen der KVB
| # | Prio | Anforderung |
|---|---|---|
| U1 | P1 | Umfrage = Nachricht vom Typ `SURVEY` mit festen Antwortoptionen (KVB legt sie pro Umfrage fest) + optional kurzer Text |
| U2 | P1 | Umfrage beantworten: **eine Antwort pro Praxis**, alle Geräte sehen die Antwort |
| U3 | P1 | **Dashboard:** Auswertung je Umfrage: Antworten pro Option **und wer nicht geantwortet hat** |
| U4 | P1 | Standard-Umfrage „Ist Ihre Praxis geöffnet?“ (Geöffnet / Eingeschränkt / Geschlossen). Ersetzt den Status-Button. |
| U5 | P2 | Umfrage mit Ablaufzeit; danach keine Antworten mehr |

### 3. Störung melden (Praxis → KVB)
| # | Prio | Anforderung |
|---|---|---|
| S1 | P1 | Störung melden: Art (`STROM`, `WASSER`, `IT`, `PERSONAL`, `MATERIAL`, `SONSTIGES`) + optional kurzer Text + Zeitpunkt |
| S2 | P1 | Eigene offene Störungen abrufen (damit alle Geräte der Praxis sie sehen) |
| S3 | P1 | Störung als **behoben** melden (Button erscheint in der App nur bei gemeldeten Störungen). Die KVB kann Störungen zusätzlich im Dashboard schließen. |
| S4 | P1 | **Dashboard:** offene und behobene Störungen nach Art und Gebiet, Zeitpunkt von Meldung und Behebung, schließen können |
| S5 | P2 | Offline entstandene Meldungen nachträglich senden: Zeitpunkt der Meldung + ID vom Gerät, Server zählt nicht doppelt |

### 4. Anmeldung und Geräte
| # | Prio | Anforderung |
|---|---|---|
| A1 | P1 | Login mit Benutzername + Passwort → Token + Praxisdaten (ID, Name, Adresse, PLZ, Fachrichtung). PLZ und Fachrichtung braucht die KVB zur Auswahl der Empfänger (M3) |
| A2 | P1 | „Wer bin ich?“ mit Token (beim App-Start) |
| A3 | P1 | Logout eines Geräts (löscht auch den Push-Token) |
| A4 | P2 | Gerätename beim Login → **ein Token pro Gerät** |
| A5 | P2 | KVB sperrt ein Gerät oder eine ganze Praxis → `401` |
| A6 | P3 | Neues Gerät ohne Passwort (Einmal-Code von einem angemeldeten Gerät) |
| A7 | P3 | Zugang wiederherstellen (Wiederherstellungscode / Reset durch KVB) |

### 5. Karte (später)
| # | Prio | Anforderung |
|---|---|---|
| K1 | P3 | Standort der eigenen Praxis (aus Praxisdaten, kein GPS) |
| K2 | P3 | Von der KVB freigegebene Areale mit Stufe (rot/gelb), ohne einzelne Praxen |

## Änderung gegenüber dem bestehenden Backend
- `POST /api/status` (Status-Buttons) wird von der App **nicht mehr** genutzt.
  Statusabfrage läuft über die Umfrage U4. Das Dashboard kann `/api/status`
  bis zur neuen Spezifikation weiter nutzen.

## Fragen an das Spezifikations-Team
1. Wer legt Praxis-Accounts an, und wie bekommt die Praxis die Zugangsdaten (Vorschlag: per Brief, vor der Krise)?
2. Push: Firebase Cloud Messaging oder APNs direkt? (Apple-Developer-Account ist vorhanden.)
3. Wie wählt die KVB die Empfänger aus: einzelne Praxen, Gebiet (PLZ/Landkreis) oder Fachrichtung?
4. Soll die Antwort auf U4 im Dashboard als aktueller „Status“ der Praxis angezeigt werden?
