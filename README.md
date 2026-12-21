# Kayıt Nabzı · Course registration latency

**Arif Mert Şengel** · MIS 233.01 Advanced Web Development · Boğaziçi University

How differently do search and registration respond to a burst of slow requests? This local experiment measures two HTTP operations. A custom Grafana data source turns the measurements into time series. A custom panel shows when p95 rises above a threshold and whether the median rises with it.

[Open the local dashboard](http://127.0.0.1:3233/d/kayit-nabzi/) · [Query editor](docs/evidence/05-editor.png) · [Test results](docs/evidence/results.txt) · [Türkçe kullanım](KULLANIM.md)

![Grafana dashboard showing author and measured latency](docs/evidence/02-dashboard.png)

## Run from source

Use Node 24 LTS (tested with 24.24.0), npm, Docker Engine and Compose. Run these commands in the project root on macOS, Linux or WSL2 with a running Docker engine. The first installation needs network access. No real student account, third-party API key or university service is needed.

```sh
npm ci
npm run typecheck
npm run build
npm start
```

Open [Kayıt Nabzı](http://127.0.0.1:3233/d/kayit-nabzi/) after Grafana starts. Allow three minutes to fill a complete window. Grafana refreshes every five seconds. The included dashboard, data sources and two unsigned development plugins are provisioned automatically. Only the two plugin IDs are allowlisted. Only Grafana is exposed, on loopback. Anonymous viewers can inspect the chart. To edit, sign in as **admin** using the local **GF_PASSWORD** in the generated `.env` file. Keep this file with the local Docker volumes and outside version control.

- **Restart** with `npm start`. After source changes, run `npm run build`, then `./scripts/compose restart grafana` and refresh the browser. Changes to a plugin manifest require a Grafana restart.
- **Stop** with `npm stop`. This retains the database. For local Colima, start the profile with `colima start mis233 --activate=false` if it is stopped. The helper selects that context if present. On other systems it uses the active engine.
- **Diagnostics** — run `./scripts/compose ps` or `./scripts/compose logs --tail 50 api grafana`. If port 3233 is occupied, set `GRAFANA_PORT` in the shell and use that port throughout. On a fresh machine extract the entire folder, including the hidden webpack configuration.
- **Compatibility** — tested on macOS ARM64, Grafana 13.2.4, PostgreSQL 17, Node 24 and Chromium. The two plugins share one npm workspace lockfile. The service has its own production lockfile. npm may print peer dependency warnings from Grafana UI packages.

## Reproduce the interaction

1. Open the panel menu and choose **Edit**. In the query editor, switch **İşlem** between *Ders kaydı* (register) and *Ders arama* (search). Change **Zaman adımı** from 5 to 15 seconds. The time grouping changes while the dashboard range stays fixed.
2. In the Kayıt Nabzı options, set **Uyarı eşiği (ms)** to 220 and switch **Görünüm** between *Ayrıntılı* (detailed) and *Sade* (simple). Changes can be saved in a dashboard copy.
3. Hover over the trace to see the timestamp, median, p95 and error count. Click to pin. Focus the plot and use arrow keys, Home, End or Escape. A discontinuity in measured windows breaks the trace.
4. In **Connections → Data sources → Kayıt API**, choose **Save & test**. The service checks the database. The independent **Kayıt SQL** source queries the same PostgreSQL table with read-only access. Run `npm run verify` to compare row counts over exactly the same 60 seconds.
5. Select a historical window outside the stored data to see the empty state. Use a time range of one hour or less. After an outage, refresh the dashboard when the service returns.

## Data and limitations

- [Local service](service/server.mjs) issues one search and one registration request every 600 ms to its own loopback HTTP server. It introduces controlled delays, periodic slowdowns and occasional HTTP 503s. A probe measures the actual round trip through response-body completion. **Traffic and faults are simulated, durations are measured.** No requests are made to any university system.
- PostgreSQL stores request ID, completion timestamp, operation, duration in milliseconds and status. A cleanup job keeps about 90 minutes. The internal endpoint `/samples` takes operation, from and to in Unix milliseconds and applies a half-open interval. Grafana’s proxy serves this endpoint to the browser.
- [Aggregation](plugins/sengel-kayit-datasource/src/aggregate.ts) validates records, removes duplicate IDs, groups by epoch-aligned windows, orders by timestamp, and emits time, median, p95, requests, errors and errorRate. A status of 400 or above counts as an error. Probe timeouts are recorded as 599. A request for missing data returns no points.
- The panel uses the first query. Each point is labeled by the window start in local browser time. The first and last windows can be partial. Median is the midpoint of the ordered sample. Nearest-rank p95 is observation number ceil(0.95 × n). Below 20 observations this is the maximum. Use longer windows for a less volatile estimate. The overall error percentage uses the total number of requests as denominator.
- A 5-second dashboard refresh polls REST. This version makes no WebSocket or machine-learning claim. A [recorded sample](docs/sample.json) supports offline analysis with `npm run replay`. Running `node scripts/record.mjs` replaces this sample with the last three minutes of registration requests.

## Verification and bonus evidence

| Criterion | Implementation and evidence |
|---|---|
| Build, load and author | [Initial panel](docs/evidence/01-core.png), [working dashboard](docs/evidence/02-dashboard.png), both plugin manifests and the production build |
| Existing data source | Grafana PostgreSQL plugin, [provisioning](provisioning/datasources/sources.yaml) and [identical counts](docs/evidence/measurement-check.jsonl) |
| New data source and transformations | [Source code](plugins/sengel-kayit-datasource/src), [health check](docs/evidence/04-source.png), [two query parameters](docs/evidence/05-editor.png) |
| Panel operations and UI | [React and SVG](plugins/sengel-kayit-panel/src), [320 px light](docs/evidence/panel-light.png), [900 px dark](docs/evidence/panel-dark.png) |
| Code quality and tests | Typed modules, locked dependencies, [unit and browser tests](tests), [output](docs/evidence/results.txt) |
| Reproducibility | [Dashboard JSON](dashboards/kayit.json), [Compose](compose.yaml), offline replay and installation steps |

```sh
npm test
npm run replay
npm run verify
npx playwright install chromium --only-shell
npm run e2e
```

Run the last three commands with the stack active. Browser tests use a local admin session, write test evidence, check the provisioned endpoint and create a disposable dashboard copy for the persistence check. The error scenarios intercept requests in the test browser. Normal measurements, the database comparison and Save & Test use the running services.

## Tools and references

The two starter manifests and webpack configuration were generated using @grafana/create-plugin 10.2.2. The dashboard, query logic, local service, tests and documentation were developed with AI assistance. The two plugins use Grafana’s [panel API](https://grafana.com/developers/plugin-tools/tutorials/build-a-panel-plugin), [data source API](https://grafana.com/developers/plugin-tools/tutorials/build-a-data-source-plugin), [data proxy](https://grafana.com/developers/plugin-tools/how-to-guides/data-source-plugins/fetch-data-from-frontend) and [plugin testing tools](https://grafana.com/developers/plugin-tools/e2e-test-a-plugin/).
