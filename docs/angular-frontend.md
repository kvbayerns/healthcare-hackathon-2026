# Angular-Frontend für das Operator-Dashboard

Status: Die Dashboard-Migration ist abgeschlossen. Das Angular-Dashboard ist unter `/operator/` kanonisch; die alten Einstiege `/`, `/v2` und `/v2/` leiten für GET/HEAD dorthin um.

Gegenstand ist das Operator-Dashboard (KVB). Der Vertrag
[`contracts/operator-openapi.yaml`](../contracts/operator-openapi.yaml) bleibt die
einzige Quelle der Wahrheit für die REST-Schnittstellen.

## 1. Früheres Vanilla-JS-Dashboard (historischer Stand)

Die frühere Vanilla-JS-Oberfläche und ihre statischen Dateien wurden entfernt.
Die Beschreibung hier dokumentiert nur den Stand vor der Migration: klassische
Skripte mit globalem `state`, HTML aus Template-Strings, ein generierter
Fetch-Client und externe Karten-/Schrift-CDNs. Diese Implementierung wird nicht
mehr ausgeliefert; die CSP-Hinweise und Dateinamen aus der alten Oberfläche sind
keine aktuelle Betriebs- oder Build-Anleitung.
- Der Dashboard-Zustand ist ein einzelner Snapshot (`/api/dashboard/state`)
  für genau einen aktiven Bearbeiter.

## 2. Vor- und Nachteile gegenüber der aktuellen Lösung

| | Angular (aktuell) | Vanilla-JS (historisch) |
|---|---|---|
| Wartbarkeit | Komponenten, Typen, klare Struktur, Standard-Tooling (Lint, Unit-Tests, HMR) | Globale Variablen, Skriptreihenfolge, Template-Strings |
| API-Anbindung | Services der Angular-Oberfläche | Handgeschriebene Brücke über generierten Fetch-Client |
| Barrierefreiheit | Angular CDK a11y (Focus-Trap, `LiveAnnouncer`, Tastatur-Manager), `angular-eslint` mit Regelsatz `template/accessibility`, gut automatisiert testbar | Teilweise vorhanden, aber nicht systematisch geprüft |
| Abhängigkeiten | MapLibre aus npm gebündelt: offlinefähig, strengere CSP möglich | CDN-Abhängigkeit zur Laufzeit |
| Aufwand | Aktuelle, gepflegte Oberfläche | Neuimplementierung war nötig |
| Team | TypeScript, Signals und RxJS müssen gelernt werden | Bekannt, aber ohne Struktur schwer zu erweitern |
| Betrieb | Node im Build; Angular-Artefakte werden in das Spring-Backend-Paket übernommen | Kein Frontend-Build außer dem Client-Bundle |
| Risiko | Funktionsverlust bei der Portierung, Barrierefreiheit entsteht nicht automatisch | Wachsende Komplexität, kein Test- und Typnetz |

Angular macht das Dashboard nicht von selbst barrierefrei. Es liefert Bausteine
und Prüfwerkzeuge. Karte, Diagramme und Live-Updates brauchen eigene Konzepte
(Abschnitt 5, Schritt 7).

## 3. Funktionsumfang, der erhalten bleiben muss

Seiten: Übersicht, Live-Krisenkarte, Karte (Heatmap), Praxis-Aktivität,
Meldungen (Info und Umfragen), Statusabfragen, Neu anlegen (Kampagnen),
Praxen und Ärzte (Suche, Paginierung), Berichte und Statistik, Einstellungen.

„Neu anlegen“ erstellt ausschließlich Kampagnen. Praxen und Ärzte werden direkt
in der Datenbank gepflegt und im Operatorfrontend weder angelegt noch gelöscht.

Querschnitt:
- Region-Filter, Fachgruppen-Filter, Empfängervorschau, Senden von Meldung,
  Statusabfrage und Umfrage (inkl. Umkreis-Zielauswahl auf der Karte).
- Benachrichtigungsbereich (Praxis-Nachrichten, Statusmeldungen, Umfrageantworten,
  gelesen markieren, antworten, auf Karte zeigen).
- Befehlspalette (Strg/⌘ K), Hell/Dunkel-Modus, Sprache DE/EN, Hilfe- und
  Konto-Dialoge, Toast-Meldungen.
- Demo-/Live-Modus: Kennzeichnung, `mode.switchUrl`, Simulation nur im Demo-Modus.
- Anmeldung: `/operator/` nutzt bei aktivierter OIDC-Konfiguration Authorization Code mit PKCE und sendet `X-Operator-Auth: oidc` bei jedem Operator-API-Aufruf. Ohne OIDC-Konfiguration bleibt die Basic-Challenge für lokale Kompatibilität aktiv. `/`, `/v2` und `/v2/` leiten zum kanonischen Operator-Einstieg um.
- Abmeldung: Im Basic-Fallback verwaltet der Browser die Zugangsdaten; eine Abmeldung
  über die Oberfläche ist nicht verfügbar. Im OIDC-Modus beendet sie die Keycloak-Sitzung.
- Polling (ca. 4 s) mit `since`-Cursor, Outbox (Nachricht wird erneut gesendet,
  bis das Backend mit 2xx oder 4xx antwortet), Störung schließen.
- Speichern des Dashboard-Snapshots (serialisierte Warteschlange, Fehlermeldung
  bei fehlgeschlagenem Speichern).

REST-Operationen, die die Oberfläche heute nutzt: `getOperatorOidcConfig`,
`getDashboardData`, `getDashboardState`, `saveDashboardState`, `listStatus`,
`createKvbMessage`, `getKvbMessageAnswers`, `listKvbNotes`, `markKvbNoteRead`,
`listKvbDisruptions`, `resolveKvbDisruption`, `listPracticeActivity`,
`getPracticeTimeline`.
Im Vertrag, aber ohne Oberfläche: `listKvbMessages`, `listAccounts`,
`createAccount`, `setAccountBlocked`, `updateDashboardOfficeStatus`,
`resetDashboard`, `staffLogin`. Diese nur auf Anforderung ergänzen.

## 4. Entscheidungen vor dem Start

1. **Rechtsrahmen mit dem Justiziariat klären.** Nach Art. 14 BayBGG und
   §§ 9–11 BayDiV (Verweis auf BITV 2.0, EN 301 549, WCAG 2.1 AA) ist eine KV
   sehr wahrscheinlich erfasst, auch für Intranet-Anwendungen. Ziel: WCAG 2.2 AA
   und eine Erklärung zur Barrierefreiheit. Dies ist keine Rechtsberatung.
2. **Einbindung in Spring MVC:** Angular-Build und Übernahme der statischen
   Artefakte in den Maven-Lifecycle planen; für die Entwicklung einen separaten
   Dev-Server mit Proxy auf das Spring-Backend bewerten.
3. **Komponentenbibliothek:** Angular Material mit CDK oder PrimeNG. Per
   Kurztest gegen die a11y-Anforderungen entscheiden (Fokus, Dialoge,
   Tabellen, Formulare); keine Bibliothek ist ohne eigene Prüfung "konform".
4. **Angular-Version festlegen und pinnen** (aktuelle LTS-Linie wählen).
5. **Mehrsprachigkeit:** Die Seite wechselt DE/EN zur Laufzeit. Die
   eingebaute Angular-i18n arbeitet mit getrennten Builds je Sprache. Für
   Laufzeitumschaltung eine Laufzeitbibliothek (z. B. Transloco oder
   ngx-translate) bewerten.

## 5. Schritte für Entwickler oder Agent

### Schritt 0: Basislinie festhalten
- Aktuelle Oberfläche mit axe-core und Playwright prüfen, Ergebnis ablegen.
- Playwright-Charakterisierungstests für die Kernabläufe schreiben (Anmeldung,
  Filter, Nachricht senden, Antworten eingehen, Störung schließen).
  Vorhandene Angular- und Vertragstests dienen als Vorlage: `services/operator-frontend/` und
  `services/operator-client/test/contracts.test.mjs`.

### Schritt 1: Angular-Projekt anlegen
- Angular-Projekt unter `services/operator-frontend` mit Standalone-Komponenten,
  Router, SCSS und strikter TypeScript- und Template-Prüfung; ohne SSR.
- `angular-eslint` mit Accessibility-Regeln und Node.js 26 sind konfiguriert.

### Schritt 2: In Spring MVC einbinden (umgesetzt)
- Der Angular-Build wird über Maven als statische Ressource unter `/operator/`
  in das Spring-Boot-Paket übernommen. API-, Authentifizierungs- und Health-
  Routen werden nicht vom SPA-Fallback abgefangen.
- Die alten Einstiege `/` und `/v2/` leiten für GET/HEAD auf `/operator/` um.

### Schritt 3: API-Vertrag und Adapter (umgesetzt)
- Die Operator-API bleibt an `contracts/operator-openapi.yaml` gebunden; der
  Maven-Build integriert den generierten Spring-Serververtrag.
- Die Angular-Oberfläche verwendet ihren API-Adapter mit Same-Origin-Credentials,
  `X-Requested-With: XMLHttpRequest` bei schreibenden Aufrufen und einheitlicher
  Fehlerbehandlung. Cursorwerte werden als exakte Server-Strings weitergegeben.

### Schritt 4: Architektur
- Ordner `core` (API, Anmeldung, Polling, Sprache, Theme), `shared`
  (Dialoge, Tabellen, Anzeigekomponenten), `features/*` je Seite, lazy Routen.
- Zustand als Signals in Diensten. `DashboardState` ist ein freies JSON-Objekt
  (im Server auf `ObjectNode` gemappt); unbekannte Felder beim Speichern
  unverändert zurückgeben.
- Speichern entprellt und serialisiert wie heute; Mehrbearbeiter-Konflikte
  nicht stillschweigend lösen, sondern bei Bedarf im Vertrag ergänzen
  (Versionsfeld oder ETag), bevor sich der Client darauf stützt.
- Polling, Outbox und `since`-Cursor als eigene Dienste mit Tests.

### Schritt 5: Gemeinsame Basis
- Shell mit Landmarken, Skip-Link, Seitenwechsel mit Fokus auf `h1`.
- Anmeldung: `/operator/` lädt die Laufzeitkonfiguration, nutzt bei aktivem OIDC Authorization Code + PKCE und sendet den OIDC-Modusmarker auf allen API-Anfragen; bei deaktiviertem OIDC bleibt die Basic-Challenge für lokale Kompatibilität.
- Theme über CSS-Variablen, `color-scheme`, `prefers-color-scheme`.
- Sprache zur Laufzeit inkl. `lang`-Attribut und Zahlen-/Datumsformat über `Intl`.

### Schritt 6: Seiten in vertikalen Scheiben portieren
Empfohlene Reihenfolge, jeweils mit Paritätstest:
1. Übersicht inkl. SVG-Heatmap und Diagrammen (Donut, Verlauf, gestapelte Balken
   als eigene kleine Komponenten, keine Chart-Bibliothek nötig).
2. Praxen und Ärzte, Statusabfragen, Meldungen und Umfragen.
3. Senden-Dialoge mit Empfängervorschau.
4. Berichte und Statistik.
5. Praxis-Aktivität mit Zeitleiste.
6. Live-Krisenkarte (MapLibre, siehe Schritt 7).
7. Benachrichtigungsbereich, Befehlspalette, Einstellungen.

### Schritt 7: Barrierefreiheit (von Anfang an, nicht am Ende)
- Dialoge mit CDK-Focus-Trap oder nativem `<dialog>`, Rückgabe des Fokus.
- Statusänderungen und Toasts über `LiveAnnouncer` bzw. `aria-live`.
- Karte: Eine gleichwertige Tabellen-/Listenansicht für jede Karteninformation.
  Marker als echte Schaltflächen mit Namen. Tastaturbedienung prüfen. Bei
  `prefers-reduced-motion` keine Kamerafahrten und kein 3D-Kippen.
- Information nie nur über Farbe (Symbole oder Text zusätzlich).
- Kontraste für Hell und Dunkel messen; Zielgrößen und Fokusdarstellung nach
  WCAG 2.2.
- In der CI: `angular-eslint` (a11y-Regeln) und axe-core über Playwright.
  Automatik deckt nur einen Teil ab; pro Release manuelle Tastatur- und
  Screenreader-Prüfung (z. B. NVDA, VoiceOver).

### Schritt 8: Karte
- `maplibre-gl` als npm-Abhängigkeit statt CDN; Wrapper `@maplibre/ngx-maplibre-gl`
  oder direkte Einbindung in einer Komponente (Versionspaarung mit Angular und
  MapLibre beachten).
- `crisis.js` fachlich zerlegen: Basiskarte, Ebenen (Punkte, Heatmap, Regionen),
  Marker, Popups, Umkreisauswahl, Gelände/3D.
- Externe Kartenkacheln (`tiles.openfreemap.org`, `server.arcgisonline.com`) in
  der CSP weiter erlauben, Offline-Hinweis erhalten.

### Schritt 9: Sicherheit und Datenschutz
- CSP anschließend straffen: unpkg entfernen, Schriften (Roboto) selbst
  hosten statt von Google Fonts zu laden, `unsafe-inline` prüfen.
- OIDC-Zugriffstoken nur im Sitzungsspeicher; keine dauerhafte `localStorage`-Ablage. Produktionsbetrieb ausschließlich mit HTTPS. Der kanonische Einstieg ist `/operator/`; `/`, `/v2` und `/v2/` leiten dorthin um.
- Keine Echtdaten in Tests, Screenshots oder Videos; synthetische Daten nutzen.

### Schritt 10: Tests und CI
- Unit-Tests für Dienste (Polling, Outbox, Zustand, Zielauswahl).
- Komponententests für Dialoge und Tabellen.
- E2E: Playwright gegen das gepackte Demo-Backend mit isolierter In-Memory-Datenbank.
- OIDC-E2E: echter Keycloak-Realm und echtes Spring-Backend (`npm run test:oidc`; benötigt Docker).
- `npm run test:contracts` prüft Antworten gegen Schemas.
- Java-Tests unverändert. `.github/workflows/status-backend-tests.yml` um Lint,
  Frontend-Tests und a11y-Prüfung erweitern.

### Schritt 11: Umstellung und Aufräumen
- Funktionsgleichheit anhand der Liste in Abschnitt 3 abnehmen.
- `/operator/` ist das kanonische Angular-Dashboard; `/`, `/v2` und `/v2/` leiten dorthin um.
- READMEs aktualisieren (`README.md`, `contracts/README.md`), Erklärung zur
  Barrierefreiheit veröffentlichen.

## 6. Definition of Done

- Alle Funktionen aus Abschnitt 3 sind vorhanden und getestet.
- Alle genutzten REST-Aufrufe laufen über den aus dem Vertrag generierten Client.
- Keine axe-Verstöße der Stufen WCAG 2.2 A und AA in den Kernabläufen;
  manuelle Tastatur- und Screenreader-Prüfung dokumentiert.
- Karte und Diagramme haben gleichwertige Text- oder Tabellenalternativen.
- Keine Laufzeitabhängigkeit von CDN oder fremden Schrift-Servern.
- `./mvnw package` baut Backend und Frontend; Docker-Image startet das Dashboard.
- Dokumentation und CI sind aktualisiert, alte Frontend-Dateien entfernt.

## 7. Offene Punkte

- Rechtlicher Geltungsbereich und Pflicht zur Erklärung (Justiziariat).
- Auswahl der Komponentenbibliothek und der Laufzeit-i18n.
- Build-Integration, SPA-Routing und Generator-Optionen vor Umsetzung festlegen.
- Konfliktbehandlung beim Speichern des Snapshots bei mehreren Bearbeitern.
