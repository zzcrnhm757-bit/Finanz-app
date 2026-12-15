# Haushalt – Finanz-App

Statische Web-App (GitHub Pages). Sie enthält **keine Daten**: Beim Öffnen lädt sie `fixkosten.json`, `laden.json` und `splitwise.json`
aus dem privaten Repository `Finanzdaten` über die GitHub-API. Der Zugangsschlüssel wird nur im Browser des jeweiligen Geräts gespeichert.

Zugangsschlüssel anlegen: GitHub → Settings → Developer settings → Fine-grained tokens → *Only select repositories: Finanzdaten* →
Permissions: *Contents: Read-only*. Für Claudia einen eigenen Schlüssel anlegen (oder sie als Mitglied zum privaten Repo einladen und ihren eigenen Token nutzen).

## Aufbau & Tests
- `index.html` – Oberfläche, lädt die Daten und zeichnet die Reiter.
- `logic.js` – Rechenlogik ohne Bildschirm-Bezug (Monate, Fixkosten-Perioden, Änderungen an Fixkosten, Ladeanbieter, HTML-Entschärfung).
- `vendor/chart.umd.js` – Chart.js 4.4.1 (MIT), unverändert aus dem npm-Paket.
- Tests: `node --test` (Node 20 oder neuer). Laufen bei jedem Push und Pull Request automatisch (GitHub Actions).
- Bei Änderungen an `logic.js` den Wert `?v=` im Script-Tag und `APPV` in `index.html` hochzählen, damit installierte Apps neu laden.
