# Fahrschule Antonio Marino

Die [Produktionsseite](https://fahrschule-marino.ch/) wird bei einem Push auf `main` über GitHub Actions gebaut, geprüft und auf Cloudflare Pages veröffentlicht. Der [erste direkt veröffentlichte Stand](https://e878ca32.fahrschule-marino.pages.dev/) vom 17. Dezember 2026 ist im Commit `0060ba2` festgehalten. Die folgende Fassung aktualisiert den Bus und die Reihenfolge der Stationen.

## Fahrt auf der Startseite

Die Startseite verbindet fünf kurze Filme mit einer interaktiven, stilisierten 3D-Stadt. Die 16 Szenen folgen der normalen Scrollposition. «Fahrt starten» führt in etwa 82 Sekunden automatisch bis zum Ziel. Eigenes Scrollen unterbricht die Fahrt. Die Standardroute führt zum Auto. Bei der Abzweigung und über die Umschaltung während der Praxisetappen ist auch die Motorradroute verfügbar. Der Link «Zum Angebot» überspringt die Fahrt. Bei reduzierter Bewegung erscheinen beide Abläufe mit den Standbildern untereinander.

Am Zürichsee wartet ein Bus mit seitlich geöffneter Tür. «Einsteigen» führt zur stehenden 3D-Ansicht. «Losfahren» startet die Fahrt. Durchscrollen und automatisches Abspielen bleiben durchgängig möglich. Nach dem Sehtest folgen der VKU an Halt 4, «Theorie lernen» an Halt 5 und die Basistheorieprüfung an Halt 6. Die Position des Lernens beschreibt den vorgeschlagenen Ablauf der Fahrt. Die [Kursseite](https://fahrschule-marino.ch/verkehrskundeunterricht/) nennt den 1. Januar 2027 als Stichtag und erklärt die [Übergangsregelung des ASTRA](https://www.astra.admin.ch/de/verkehrsregeln-2027). Die Informationen zur FABER-PIN stammen aus den [SARI-Hinweisen des Kantons Zürich](https://www.zh.ch/content/dam/zhweb/bilder-dokumente/organisation/sicherheitsdirektion/strassenverkehrsamt/fahrlehrer/sari/FAQ%20V%203.0.pdf#page=7).

Die Karte veranschaulicht die Ausbildung. Sie bildet keine amtliche Prüfungsroute ab. Das Bild der Haltestelle und der Cupra in den Filmszenen sind KI-generiert. Die bisherigen 3D-Dateien von Bus und Cupra bleiben archiviert. Die Startseite lädt sie nicht. Die Originalaufnahmen zeigen Antonio und sein Fahrzeug weiter unten.

## Vergleich mit dem Linienbus

Für die Form und die Proportionen dienen das [Citaro-Datenblatt von Mercedes-Benz](https://www.mercedes-benz-bus.com/ch/de/models/citaro/facts-citaro.pdf) und der [Fahrzeugplan von Bernmobil](https://www.bernmobil.ch/sites/default/files/2023-07/typenblatt-mercedes-citaro-standard.pdf) als Referenz. Die [Aufnahme eines VBZ-Busses in Altstetten](https://www.bus-bild.de/bild/schweiz~staedte~zurich/224064/vbz---man-lions-city-e.html) zeigt den Blick auf die Einstiegsseite. Es wurden keine fremden Fahrzeugfotos in die Website übernommen.

| Merkmal | Erster Stand | Überarbeitung |
| --- | --- | --- |
| Haltestelle | Front links, sehr breite Tür | Front rechts, Einstieg vor der ersten Achse, sichtbarer Querraum mit Haltegriffen und Fahrerabtrennung |
| 3D-Strecke | Weisser Bus auf der Mittellinie | Blau-weisser Bus an der Haltekante, auf seiner Fahrspur unterwegs |
| 3D-Modell | Archiviertes GLB | Eigene Three.js-Geometrie in `src/journey/cityBus.js` mit 12,135 m Länge, 2,55 m Breite und 5,90 m Radstand als Vorbild |
| Tür und Anfahrt | Einzelner Flügel | Zwei nach innen drehende Flügel, die vor dem Anfahren schliessen |
| Ausbildung | Theorie lernen, VKU, Theorieprüfung | VKU, Theorie lernen, Theorieprüfung |

## Inventar vor und nach dem Umbau

Verglichen wurden zwei lokale Astro-Builds. Das [vollständige Inventar aller 44 Seiten](inventar.json) enthält Überschriften, Abschnitte, Bildquellen und Alternativtexte, Canvas, Videos, Vorschaubilder, CSS-Hintergrunddateien, SVG-Anzahl und Modelle.

| Merkmal | Vorher | Nachher |
| --- | ---: | ---: |
| Deutsch Schweiz | 44 Seiten | 44 Seiten |
| Englisch | keine eigene Sprachversion | keine eigene Sprachversion |
| Abschnitte | 325 | 326 |
| Bilder im HTML | 210 | 272 |
| Originale auf der obersten Ebene von public | 15 | 15 |
| GLB-Dateien | 7 | 7 |
| CSS-Hintergrunddateien ohne Schriften | 0 | 0 |
| Inline-SVGs inklusive Bedienung | 1185 | 1978 |
| Indexierbare Seiten | 40 | 40 |
| Strukturierte Datenblöcke | 199 | 199 |

Alle vorhandenen öffentlichen Dateien stimmen byteweise überein. Sämtliche ursprünglichen Bildquellen sind auf den jeweiligen Seiten mindestens gleich oft im HTML enthalten. Der Vergleich der Linkziele pro Seite ohne Anker und Parameter ergab keine entfallenen Ziele. Desktop und Mobilansicht teilen sich jetzt die Navigation. Die früher mehrfach gerenderten Links werden dadurch seltener gezählt.

| Bereich | Überarbeitete Darstellung |
| --- | --- |
| Navigation und Fusszeile | Originalwortmarke, Emblem, Social- und Partnerlinks |
| Startseite | Filmfahrt, 3D-Karte mit Bus und Kursstationen, Auto und Motorrad, Prüfung, Ziel |
| Angebot | Alle sechs Leistungen mit vorhandenen SVG-Motiven, Dauer, Beschreibung und Preislink |
| Fahrschulauto | Zusätzliche Ansicht vor den Bergen. Alle drei eigenen Galeriebilder bleiben direkt sichtbar |
| Lerninhalte | Sechs Fahrmanöver und Hinweise zum Unterricht |
| Standorte | Sechs Hauptstandorte, Suche nach 27 Orten, regionale Erläuterungen und zehn Direktlinks |
| Abschluss | Kontakt über drei Kanäle und alle fünf FAQ |
| Unterseiten | Alle 27 Ortsseiten, Kurse, Leistungen, Preise, Standorte, Über uns, Blog, Kontakt, Rechtliches und Fehlerseite |

## Medien und Kosten

Die [Bildmotive](bildmotive.md) wurden mit ImageGen vorbereitet. Für See, Zürich, Cockpit, Tunnel und Bergstrasse erzeugte FLUX 3 Max bei fal jeweils fünf Sekunden in der gewählten Einstellung 1080p. Fünfmal 1.449998 USD entsprechen gerundet 7.25 USD. Kein neues Abo, keine Aufladung. Die fünf Dateien im Download-Ordner bleiben unverändert. Die Webfassungen in public/filme sind lokale H.264-Videos mit 120 Bildern bei 24 Bildern pro Sekunde, ohne Ton. Die Seite lädt sie abschnittsweise in 1920 × 1080 oder 1120 × 630 Pixeln. Bei aktiviertem Datensparmodus in unterstützten Browsern bleiben die Standbilder sichtbar.

## Prüfung

Der Befehl `npm run check:seo` hat alle 44 Seiten gebaut und die HTML-Verträge ohne Fehler oder Hinweise geprüft. Die Browserprüfung umfasste die Startseite, Desktop und Mobilansicht, den automatischen Start, Pause, Szenensprünge, Routenwechsel, die Ortssuche mit 8853, eine Standortseite, Preisübersicht und Formularvorwahl. Das Formular wurde nicht an den Live-Dienst abgesendet. Der Live-Test auf der Hauptdomain umfasste 43 reguläre Seiten, die Fehlerseite mit HTTP 404, 126 Ressourcen und zwei alte Weiterleitungen. Alle zehn Videodateien lieferten die angeforderten Teilbereiche mit HTTP 206. Im Browser wurden auf der Hauptdomain auch das korrigierte Haltestellenbild, der Wechsel auf die 3D-Karte und der Link zum VKU geprüft. Es gab keine separate Messung der Core Web Vitals.
