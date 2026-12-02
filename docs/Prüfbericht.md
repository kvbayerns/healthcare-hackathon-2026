# Historischer Prüfbericht: Plan B (Quarkus-Ausgangsstand)

> **Historischer Geltungsbereich:** Dieser Bericht dokumentiert eine frühere
> Bestandsaufnahme des Quarkus-Backends und des damaligen Flutter-Clients. Das
> Quarkus-Projekt liegt heute unter `archive/status-backend/`; Pfade und
> Zeilennummern bezeichnen den damaligen Stand und können im Archiv abweichen.
> Die Befunde, Maßnahmen und das Kurzurteil unten sind keine Bewertung des
> heutigen Spring-Backends oder des aktuellen Flutter-Clients. Für deren
> Sicherheit und Betriebsfreigabe ist eine separate aktuelle Prüfung nötig.
>
> **Historische Nachbearbeitung:** Die drei P0-Befunde wurden nach der damaligen
> Bestandsaufnahme im Quarkus-Projekt bearbeitet: getrennte Praxis-/KVB-
> Authentifizierung, nicht-destruktive PostgreSQL-Migrationen und Trennung von
> Live-Daten und Simulation. Der Bericht bewahrt die ursprünglichen Befunde;
> er trifft keine Aussage zum heutigen Status der übrigen Befunde.
>
> **Damals berichtete Verifikation:** 35 gezielte Backend-Tests und sieben
> Dashboard-Tests erfolgreich. Mit einer isolierten PostgreSQL-17-Datenbank
> wurden Migration, Neustart-Persistenz, Ablehnung eines nicht versionierten
> Schemas und der einmalige Demo-Import geprüft. Im Browser wurden Login,
> leerer Zustand sowie eine echte Anfrage und Antwort geprüft.

## Kurzurteil

**Für den Einsatz mit echten Praxen oder realen Krisendaten derzeit nicht freigabefähig.** Die wichtigsten Blocker sind fehlende Autorisierung, eine destruktive Produktions-Datenbankkonfiguration und simulierte Antworten im „Live“-Dashboard. Der Bericht bewertet den Quellcode; er behauptet nicht, dass eine bestimmte bereitgestellte Instanz öffentlich erreichbar ist.

Prioritäten beziehen sich auf Realbetrieb:

- **P0 – Betriebsblocker:** Vor Nutzung mit echten Daten oder über nicht vertrauenswürdige Netze beheben.
- **P1 – Hoch:** Vor einem operativen Pilot beheben.
- **P2 – Mittel:** Zuverlässigkeits-, Datenschutz- oder Architekturproblem mit konkretem Auslöser.

## Priorisierte Befunde

### P0 – Keine durchgängige serverseitige Autorisierung

**Belege:** `archive/status-backend/src/main/java/de/kvb/insthealthcom/PracticeAuthFilter.java:27-45` schützt nur `/api/practice/*` und `POST /api/status`. Für Praxisaufrufe ist `practice.auth.required` standardmäßig `false`; ohne Bearer-Token lässt der Filter den Request passieren. `StatusResource.java:36-41` nimmt dann den Praxisnamen aus dem Request-Body, andere Praxisressourcen aus `X-Practice-Name`. Für übrige Routen kehrt der Filter ohne Prüfung zurück. `AccountsResource.java:17-20` und `KvbMessageResource.java:23-25` halten ausdrücklich fest, dass ein KVB-Mitarbeiter-Login fehlt. Im geprüften Backend fanden sich keine Rollen- oder Authentifizierungsannotationen wie `@RolesAllowed` oder `@Authenticated`.

**Auswirkung:** Ein erreichbarer Client kann Praxisidentitäten vortäuschen sowie KVB- und Dashboard-Funktionen aufrufen: Konten erstellen oder zurücksetzen, Konten sperren, Nachrichten senden, Antworten lesen und Dashboard-Zustand ändern oder zurücksetzen. `scripts/run-dashboard.sh --share` bindet an `0.0.0.0`; das Repository warnt deshalb selbst vor Nutzung außerhalb eines vertrauenswürdigen Netzes. CORS ist keine Zugriffskontrolle.

Der ungeschützte `PUT /api/dashboard/state` akzeptiert außerdem ein nicht streng validiertes JSON-Dokument (`DashboardResource.java:82-97`). `state.updated` wird in `app.js` in HTML interpoliert, ohne es zu escapen. Die CSP in `index.html:5` blockiert gewöhnliche Inline-Skripte; **ausführbares XSS ist damit nicht belegt**, aber gespeichertes Markup kann die Dashboard-Oberfläche verfälschen.

**Maßnahme:** Rollenbasierte Autorisierung für alle KVB- und Dashboard-Routen; für Praxisoperationen Bearer-Token verpflichtend und die Identität ausschließlich daraus ableiten. Bis dahin Netzwerkzugriff serverseitig beschränken. Dashboard-Zustand gegen ein striktes Schema validieren und dynamische Werte am HTML-Ausgabepunkt escapen.

### P0 – Produktionsstart löscht die persistente Datenbank

**Belege:** `archive/status-backend/src/main/resources/application.properties:17-24` setzt im `%prod`-Profil `drop-and-create` und lädt danach SQL-Seeds. `archive/status-backend/README.md:80-84` bestätigt, dass ein Neustart auch in PostgreSQL vorherige Daten löscht.

**Auswirkung:** Jeder Produktionsstart oder jedes Deployment löscht Accounts, Tokens, Berichte, Nachrichten, Antworten und Dashboard-Zustand. Die Demo-Warnung im README verhindert nicht, dass die destruktive Einstellung im Produktionsprofil aktiv ist.

**Maßnahme:** Versionierte Datenbankmigrationen und nicht-destruktive Produktionsstrategie verwenden; Seeds und Reset-Verhalten auf explizite Demo-Profile begrenzen. Produktionsstart muss bei fehlender DB-Konfiguration fehlschlagen statt auf Demo-Defaults zurückzufallen.

### P0 – Live-Dashboard mischt synthetische und echte Antworten

**Belege:** `archive/status-backend/src/main/resources/META-INF/resources/crisis.js:86-125` sendet eine Kampagne an die API und startet anschließend immer `stream()`. Die Simulation überspringt nur verknüpfte Praxen; die Verknüpfungen sind in `api.js:8-10` als sechs Demo-Praxen hartcodiert. Nicht verknüpfte Empfänger bekommen simulierte Antworten beziehungsweise Öffnungszahlen, die in denselben Kampagnenzustand einfließen. Die UI meldet zugleich, Antworten träfen „live“ ein.

**Auswirkung:** Verfügbarkeits- und Rücklaufzahlen können fiktiv sein, obwohl der Backend-Status „Live“ lautet. README und UI kennzeichnen die Anwendung als Demo; das reicht nicht als Schutz vor versehentlicher Nutzung als Lagebild.

**Maßnahme:** Simulation im Backend-Modus technisch deaktivieren oder simulierte Werte getrennt speichern, kennzeichnen und niemals in reale Kennzahlen einrechnen.

### P1 – Android-Release kann keine Netzwerkverbindung aufbauen

**Belege:** `mobil/app/android/app/src/main/AndroidManifest.xml` enthält keine `android.permission.INTERNET`; diese steht nur in den Debug- und Profile-Manifesten. `mobil/app/README.md:114-116` dokumentiert, dass das Release-APK dadurch kein Backend erreicht.

**Auswirkung:** Authentifizierung, Nachrichtenabruf und Störungsmeldungen funktionieren im Android-Release nicht.

**Maßnahme:** `INTERNET` im Hauptmanifest deklarieren und einen Release-Smoke-Test gegen das Backend ergänzen.

### P1 – HTTP wird für Zugangsdaten nicht verhindert

**Belege:** `mobil/app/lib/core/server/server_config.dart:30-49` ergänzt bei einer nackten Serveradresse `http://` und akzeptiert HTTP. `HttpAuthService.signIn()` sendet Benutzername und Passwort an diesen Host (`http_auth_service.dart:46-50`). Der dokumentierte `--share`-Pfad liefert eine HTTP-Adresse (`scripts/run-dashboard.sh:21-29`).

**Auswirkung:** Bei Verwendung realer Konten über ein nicht vertrauenswürdiges Netz können Zugangsdaten und Bearer-Tokens mitgelesen werden. Der lokale Demo-Modus ist ausdrücklich auf vertrauenswürdige Netze beschränkt; diese Grenze ist jedoch nicht technisch erzwungen.

**Maßnahme:** HTTPS für echte Konten erzwingen und HTTP nur in Entwicklungs-Builds beziehungsweise für lokale Demo-Hosts erlauben.

### P2 – Wiederholte Sends sind nicht zuverlässig idempotent

**Belege:** Das Dashboard legt für Outbox-Jobs einen lokalen Schlüssel an, sendet ihn aber nicht an den Server (`META-INF/resources/api.js:75,85-112`). `KvbMessageResource.createKvbMessage()` persistiert jeden POST neu (`KvbMessageResource.java:31-64`). Die Flutter-App erzeugt den Störungs-`clientId` bei jedem `report()`-Aufruf neu (`mobil/app/lib/core/disruptions/http_disruption_service.dart:47-64`); der Backend-Deduplizierer kann daher einen manuellen Retry nach verloren gegangener Antwort nicht erkennen.

**Auswirkung:** Ein Backend kann den ersten Request bereits gespeichert haben, obwohl die Antwort verloren geht. Der Retry erzeugt dann eine doppelte Kampagne oder Störung. Zusätzlich umgeht der Direktpfad für Praxen ohne Kartenstandort (`compose.js:201-206`) Outbox und Antwort-Tracking; erfolgreiche Direktumfragen werden nicht in `pollAnswers()` aufgenommen.

**Maßnahme:** Stabile Idempotency-Keys pro logischem Vorgang vom Client mitsenden und serverseitig mit eindeutiger Speicherung deduplizieren. Direktkampagnen in dieselbe Outbox- und Antwortverfolgung aufnehmen.

### P2 – Antwort-Polling lässt Umfragen aus

**Beleg:** `META-INF/resources/api.js:146-172` begrenzt die abgefragten Requests und Umfragen auf `slice(-15)`. Neue Umfragen werden in `crisis.js:92-93` mit `unshift()` am Anfang eingefügt.

**Auswirkung:** Bei mehr als 15 passenden Umfragen kann der Slice ältere Einträge auswählen und neuere auslassen; deren Antworten werden dem Dashboard nicht zugeordnet.

**Maßnahme:** Einträge nach Erstellungszeit korrekt auswählen und paginieren oder einen dauerhaften Antwort-Cursor verwenden.

### P2 – Token-Lebenszyklus ist zu lang und fehleranfällig

**Belege:** `AuthResource.java:58-59` gibt Tokens ohne Ablaufzeit aus; `DeviceToken.java:29-30` sieht keinen automatischen Ablauf vor. `session_store.dart:29-44` speichert das rohe Token über `SharedPreferences`. Passwort-Neuausgabe widerruft bestehende Geräte-Tokens nicht (`AccountsResource.java:53`). Außerdem löscht `HttpAuthService.restoreSession()` das Token bei jedem Nicht-200, auch bei einem temporären 5xx (`http_auth_service.dart:112-114`).

**Auswirkung:** Ein extrahiertes Token kann lange gültig bleiben; ein temporärer Serverfehler kann eine gültige Sitzung löschen und eine erneute Anmeldung erzwingen.

**Maßnahme:** Plattform-Speicher (Keychain/Keystore), begrenzte Token-Laufzeit und gezielter Gerätewiderruf einsetzen. Tokens bei transienten Serverfehlern erhalten und nur bei explizit ungültiger Sitzung löschen.

### P2 – Gleichzeitige Änderungen können widersprüchliche Zustände erzeugen

**Belege:** `DashboardResource.saveState()` ersetzt das vollständige Dashboard-JSON ohne Versionsprüfung (`DashboardResource.java:82-97`). Die Backend-README weist darauf hin, dass gleichzeitige Editoren Änderungen überschreiben können (`archive/status-backend/README.md:33-40`). `DisruptionsResource.resolve()` berechnet den Praxisstatus aus noch offenen Störungen ohne sichtbare Sperre pro Praxis (`DisruptionsResource.java:82-94`).

**Auswirkung:** Gleichzeitige Dashboard-Edits können Daten verlieren. Bei parallelem Beheben der letzten offenen Störungen kann eine veraltete `LIMITED`-Statusmeldung geschrieben werden. Der zweite Fall wurde statisch bewertet, nicht zur Laufzeit reproduziert.

**Maßnahme:** Dashboard mit Version/ETag und Optimistic Locking versehen; Störungsauflösung und Statusneuberechnung pro Praxis serialisieren oder aus dem committed Zustand ableiten.

## Weitere Architektur- und Betriebsschulden

- **Praxisname statt stabiler ID:** Empfänger und Umfrageantworten werden über Namensstrings zugeordnet (`KvbMessage.java:45-48`, `MessageAnswer.java:14-21`). Die Kartenverknüpfung ist hartcodiert (`api.js:8-10`); README und UI sagen, dass Namen und Statusdaten fiktiv sind. Vor einer echten KVB-Registeranbindung auf stabile Praxis-IDs umstellen.
- **Remote-Backend kann Datenquellen teilen:** `api.js` kann Betriebs-API-Aufrufe auf einen anderen Host lenken; `dashboard-loader.js` sowie `app.js` laden und speichern Daten/Zustand weiter beim Seiten-Origin. Das kann Kampagnen- und Dashboard-Zustand auf zwei Instanzen verteilen. Entweder alle relevanten Datenpfade gemeinsam konfigurieren oder die Trennung ausdrücklich definieren.
- **Unsichere Produktions-Defaults:** `application.properties:18-20` verwendet bei fehlenden Variablen `postgres/postgres`. `AuthResource.java:23-26,38-47,87-99` implementiert zudem einen prozesslokalen Login-Throttle mit nicht atomarem Check/Increment. Zugangsdaten verpflichtend konfigurieren und einen atomaren, begrenzten Rate-Limiter verwenden.
- **Komplexe Frontend-Einstiegspunkte:** Statische Analyse meldet u. a. `compose.js` mit Zyklomatik 35, `v2/v2.js` mit 34 und `crisis.js`-`stream` mit 26. Das sind Wartungs- und Testbarkeitssignale, keine eigenständigen Fehlerbeweise. Die klassischen Skripte hängen außerdem von einer festen Ladereihenfolge und globalen Zuständen ab.

## Prüfumfang und Grenzen

Geprüft wurden Flutter-Quellcode und Android-Manifeste, Quarkus-Ressourcen und Konfiguration, das eingebettete Dashboard, API-Verträge sowie ausgewählte Tests und README-Aussagen. Die statische Architekturanalyse erfasste 63 Java-Dateien und 12 JavaScript-Dateien ohne Parsefehler; der Dart-Code wurde manuell geprüft, aber nicht von diesem Analysator erfasst. Die Java-Analyse meldete drei Informationsbefunde zu Komplexität; die JavaScript-Analyse vier Warnungen und weitere Informationsbefunde, überwiegend zu komplexen Funktionen.

Es wurden keine Tests, Builds oder Laufzeitversuche ausgeführt und keine Projektdateien außer diesem Prüfbericht geändert. Aussagen zu tatsächlicher Netzwerkerreichbarkeit und Konkurrenzfehlern hängen von der jeweiligen Bereitstellung ab. Das angeforderte Modell **Gpt-sol 6.2 high** war in dieser Sitzung nicht auswählbar; die Review-Subagenten liefen mit `github-copilot/gpt-6-luna` bei hoher Reasoning-Einstellung.

## Empfohlene Reihenfolge

1. Autorisierung fail-closed durchsetzen und Netzwerkzugriff bis dahin begrenzen.
2. Destruktive Produktions-Schema- und Seed-Konfiguration entfernen.
3. Simulation strikt vom Live-Datenpfad trennen.
4. Android-Release-Berechtigung und HTTPS-Pfad absichern.
5. Idempotenz, Antwort-Polling, Token-Lebenszyklus und Konkurrenzkontrolle verbessern.
6. Praxisnamen durch stabile Register-IDs ersetzen und Demo-/Legacy-Clients konsolidieren.
