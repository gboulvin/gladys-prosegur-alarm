# Prosegur Alarm

Prosegur-Alarmanlagen: scharf und unscharf schalten, Alarmstatus, Kameras. Nur Cloud: Gladys spricht mit dem Dienst Prosegur Smart, wie die Prosegur-App.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Prosegur Alarm** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und tragen Sie ein:

- **Benutzer** und **Passwort**: die Daten Ihrer Prosegur-Smart-App.
- **Land**: Spanien, Portugal, Argentinien, Chile, Kolumbien, Paraguay oder Uruguay.
- **Aktualisierungsintervall**: wie oft der Alarmstatus gelesen wird (mindestens eine Minute, standardmäßig 2 Minuten).

Speichern Sie und nutzen Sie dann **Verbindung testen**: Es zeigt, wie viele Installationen und Kameras gefunden wurden. Das Passwort geht nur an Prosegur.

## Verwendung

Öffnen Sie den Tab **Erkennung**: Jede Installation erscheint als Alarmzentrale, jede Kamera als Kamera.

Eine Alarmzentrale hat vier Funktionen:

- **Scharf**: an = vollständig scharf, aus = unscharf.
- **Teilweise scharf**: an = teilweise scharf, aus = unscharf.
- **Alarm ausgelöst**: an, solange der Alarm läuft.
- **Status**: `disarmed`, `armed`, `partial`, `triggered`, `power_failure` oder `unknown`.

Der Status wird per Abfrage gelesen: Eine anderswo vorgenommene Änderung (Bedienteil, Prosegur-App) erscheint bei der nächsten Aktualisierung. Kameras nehmen auf Anfrage ein Bild auf: Eine Live-Ansicht kann etwa 10 Sekunden dauern, und ein Bild über 110 KB wird abgelehnt.

## Szenen und Dashboards

Auslöser:

- **Alarmstatus geändert**: Filter nach Zentrale und neuem Status; Variablen `status`, `previous_status`, `installation`.
- **Alarm ausgelöst**: Ein Einbruch wurde erkannt; Variable `installation`.

Aktionen: **Alarm scharf schalten** (ganz oder teilweise), **Alarm unscharf schalten**, **Alarmstatus lesen**; jede liefert den resultierenden `status`. Ein durch eine Szenenaktion verursachter Status löst die Auslöser nicht aus, eine Szene kann sich also nicht selbst in einer Schleife starten.

Widget **Prosegur-Alarm**: der Status Ihrer Zentralen und Schaltflächen zum Scharf-, Teilweise-scharf- und Unscharfschalten.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-prosegur-alarm/issues).
