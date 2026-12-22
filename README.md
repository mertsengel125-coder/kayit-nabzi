# Kayıt Nabzı · Course registration latency

**Arif Mert Şengel** · Individual project · MIS 233.01 Advanced Web Development · Boğaziçi University

I developed Kayıt Nabzı to answer a question about course registration. When a single request takes too long, how can I tell whether the whole service is slowing down?

I measured search and registration times on a local HTTP service. I built a Grafana data source and two panels to compare the operations, inspect individual time intervals and test a browser-based classifier. My Apache Superset chart summarizes both operations over the last three minutes.

[Public source](https://github.com/mertsengel125-coder/kayit-nabzi) · [Bonus evidence](#verification-and-bonus-evidence) · [Experiment report](research/README.md)

[Open the local dashboard](http://127.0.0.1:3233/d/kayit-nabzi/) · [Query editor](docs/evidence/05-editor.png) · [Test results](docs/evidence/results.txt) · [Türkçe kullanım](KULLANIM.md)

![Grafana dashboard showing author and measured latency](docs/evidence/06-comparison.png)

## Inspect the project

- **Live path** — A local Node service times requests, stores each result in PostgreSQL and forwards committed rows over WebSocket. The [Kayıt API data source](plugins/sengel-kayit-datasource/src/plugin.json) combines history with incoming rows. The [Kayıt Nabzı panel](plugins/sengel-kayit-panel/src/plugin.json) reads those Grafana frames. The [Kayıt Karşılaştırma panel](plugins/sengel-window-panel/src/plugin.json) independently queries the same table via Grafana's PostgreSQL connector.
- **Offline path** — Open [research/replay.html](research/replay.html) from the extracted project in a browser. Keep cases.js in the same folder. Switch between the four saved runs and move the slider to compare the threshold, model and injected label. The live dashboard performs inference. The offline viewer displays decisions generated with the same classifier.
- **Superset** — The [named chart](docs/evidence/09-picker.png) is a separate React package with a [working SQL example](docs/evidence/09-explore.png). The Grafana demonstration runs independently.

## Run from source

Clone [the repository](https://github.com/mertsengel125-coder/kayit-nabzi) or open the extracted Kayit-Nabzi directory from the course ZIP. Leave the hidden .config folders in place. The [environment reference](.env.example) documents the generated variables.

Use Node 24 LTS (tested with 24.24.0), npm, Docker Engine and Compose. Run these commands in the project root on macOS, Linux or WSL2 with a running Docker engine. The first installation needs network access. No real student account, third-party API key or university service is needed.

```sh
npm ci
npm run typecheck
npm run build
npm start
```

Open [Kayıt Nabzı](http://127.0.0.1:3233/d/kayit-nabzi/) after Grafana starts. Allow three minutes to fill a complete window. The dashboard refreshes every 30 seconds. WebSocket messages update the main panel in between. The included dashboard, data sources and three unsigned development plugins are provisioned automatically. The three development IDs are allowlisted. Grafana binds to loopback. If the optional Superset image has been built, the start script also runs it on loopback port 8088. Anonymous viewers can inspect the chart. To edit, sign in as **admin** using the local **GF_PASSWORD** in the generated `.env` file. Keep this file with the local Docker volumes and outside version control.

- **Restart** with `npm start`. After source changes, run `npm run build`, then `./scripts/compose restart grafana` and refresh the browser. Changes to a plugin manifest require a Grafana restart.
- **Stop** with `npm stop`. This retains the database. For local Colima, start the profile with `colima start mis233 --activate=false` if it is stopped. The helper selects that context if present. On other systems it uses the active engine.
- **Diagnostics** — run `./scripts/compose ps` or `./scripts/compose logs --tail 50 api grafana`. If port 3233 is occupied, set `GRAFANA_PORT` in the shell and use that port throughout. On a fresh machine extract the entire folder, including the hidden webpack configuration.
- **Compatibility** — tested on macOS ARM64, Grafana 13.2.4, PostgreSQL 17, Node 24 and Chromium. The three Grafana plugins share one npm workspace lockfile. The service has its own production lockfile. npm may print peer dependency warnings from Grafana UI packages.

## Reproduce the interaction

1. Open the panel menu and choose **Edit**. In the query editor, switch **İşlem** between *Ders kaydı* (register) and *Ders arama* (search). Change **Zaman adımı** from 5 to 15 seconds. The time grouping changes while the dashboard range stays fixed.
2. In the Kayıt Nabzı options, set **Uyarı eşiği (ms)** to 220 and switch **Görünüm** between *Ayrıntılı* (detailed) and *Sade* (simple). Changes can be saved in a dashboard copy.
3. Hover over the trace to see the timestamp, median, p95 and error count. Click to pin. Focus the plot and use arrow keys, Home, End or Escape. A discontinuity in measured windows breaks the trace.
4. In **Connections → Data sources → Kayıt API**, choose **Save & test**. The service checks the database. The independent **Kayıt SQL** source queries the same PostgreSQL table with read-only access. Run `npm run verify` to compare row counts and individual five-second buckets over the same 60 seconds.
5. Select a historical window outside the stored data to see the empty state. Use a time range of one hour or less. After an outage, refresh the dashboard when the service returns.

## Data and limitations

- [Local service](service/server.mjs) issues one search and one registration request every 600 ms to its own loopback HTTP server. It introduces controlled delays, periodic slowdowns and occasional HTTP 503s. A probe measures the actual round trip through response-body completion. **Traffic and faults are simulated, durations are measured.** No requests are made to any university system.
- PostgreSQL stores request ID, completion timestamp, operation, duration in milliseconds and status. A cleanup job keeps about 90 minutes. The internal endpoint `/samples` takes operation, from and to in Unix milliseconds and applies a half-open interval. Grafana’s proxy serves this endpoint to the browser.
- [Aggregation](plugins/sengel-kayit-datasource/src/aggregate.ts) validates records, removes duplicate IDs, groups by epoch-aligned windows, orders by timestamp, and emits time, median, p95, requests, errors and errorRate. A status of 400 or above counts as an error. Probe timeouts are recorded as 599. A request for missing data returns no points.
- The panel uses the first query. Each point is labeled by the window start in local browser time. The first and last windows can be partial. Median is the midpoint of the ordered sample. Nearest-rank p95 is observation number ceil(0.95 × n). Below 20 observations this is the maximum. Use longer windows for a less volatile estimate. The overall error percentage uses the total number of requests as denominator.
- In live mode the [data source](plugins/sengel-kayit-datasource/src/datasource.ts) loads REST history and opens a WebSocket through the same Grafana proxy. The service publishes samples after insertion. A second overlapping snapshot covers the opening gap. A rolling map keyed by request ID absorbs duplicates. After a disconnect the panel marks the data stale, retries with exponential backoff, and backfills the window. The subscription closes on teardown. Disable the WebSocket checkbox or choose a fixed historical range for REST only. The message counter resets when a new query starts.
- The [second panel](plugins/sengel-window-panel/src/module.tsx) uses PostgreSQL's discrete percentile per operation and five-second interval. Click a column to compare p95, request count and error rate at the same time. The lower panel uses fixed 180 and 300 ms color boundaries. Its latest interval can lag the live trace by one dashboard refresh. Compare completed intervals using a fixed range and the default five-second step.
- [Offline replay](docs/sample.json) uses a saved three-minute sample. Run `npm run replay` to inspect it. Running `node scripts/record.mjs` replaces the sample.

## Why did the model flag this interval?

With the detailed view, five-second step and at least 35 seconds of uninterrupted observations, select a completed interval. The model compares the last six intervals with training examples embedded in the panel bundle. It displays a vote count, the closest example on wide screens and the user's threshold decision. Inference runs on the Grafana frame in the browser. A missing window pauses prediction.

On two held-out incidents the model avoided two false alarms. In 16 additional stress runs it detected all eight gradual incidents but raised seven false alarms. [Experiment, failure analysis and reproduction](research/README.md) explain the separate benchmark threshold, validation protocol and limitations.

## Optional Superset demonstration

Follow the [Superset build guide](superset/README.md) to install the named chart on Apache Superset 4.1.4. I also verified the chart package in the course’s [superset_node build environment](superset/README.md#course-container-check). The chart queries the same PostgreSQL table directly when executed. It reports the percentile over the entire interval. A [CSV snapshot](docs/evidence/09-metrics.csv) is included for inspection. Build the local Docker image from the supplied scripts. The Apache Superset checkout is separate.

## Verification and bonus evidence

I request consideration for the implemented items below. The Superset extension is identified separately because the assignment also describes it as a track. The video and YouTube link are pending. This release makes no claim for a published video.

| Criterion | Implementation and evidence |
|---|---|
| Build, load and author | [Initial panel](docs/evidence/01-core.png), [working dashboard](docs/evidence/06-comparison.png), three Grafana manifests and the production build |
| Datasource usage | Grafana PostgreSQL plugin, [provisioning](provisioning/datasources/sources.yaml) and [identical counts](docs/evidence/measurement-check.jsonl) |
| Datasource ops | [Filter, validate, deduplicate, sort, bucket and compute p95, median and error rates](plugins/sengel-kayit-datasource/src/aggregate.ts) · [Tests](tests/aggregate.test.mjs) |
| Datasource add | [Source code](plugins/sengel-kayit-datasource/src), [health check](docs/evidence/04-source.png), [two query parameters](docs/evidence/05-editor.png) |
| Panel ops | [Threshold and view controls](plugins/sengel-kayit-panel/src/module.tsx), pinning and hover [tests](tests/pulse.spec.ts) |
| UI/UX | [React and SVG](plugins/sengel-kayit-panel/src), [320 px light](docs/evidence/panel-light.png), [900 px dark](docs/evidence/panel-dark.png) |
| Additional panel | [SQL heatmap](plugins/sengel-window-panel/src), [both panels](docs/evidence/06-comparison.png) |
| WebSocket | [Service](service/server.mjs), [reconnect test](tests/live.spec.ts), [stream trace](docs/evidence/07-stream.json) |
| Client-side AI | [Classifier](plugins/sengel-kayit-panel/src/classifier.ts), [insight display](plugins/sengel-kayit-panel/src/Insight.tsx) |
| Research and original design (VBB) | [Method and decisions](research/README.md), [run ledger](research/labels.csv), [predictions](research/results.json) |
| Superset chart | [Package and registration](superset), [picker](docs/evidence/09-picker.png), [Explore](docs/evidence/09-explore.png) |
| GitHub | [Public repository and history](https://github.com/mertsengel125-coder/kayit-nabzi) |
| Documentation | [Installation](#run-from-source), [Mac guide](KULLANIM.md) and [research protocol](research/README.md) |
| Good code | Separated model, service and typed plugins with [lint, type checks and production builds](package.json) |
| Test | Typed modules, locked dependencies, [unit and browser tests](tests), [output](docs/evidence/results.txt) |
| Reproducibility | [Dashboard JSON](dashboards/kayit.json), [Compose](compose.yaml), offline replay and installation steps |

```sh
npm run research
npm run check
npm run replay
npm run verify
npx playwright install chromium --only-shell
npm run e2e
```

Use the running stack for verify and e2e. Allow 40 seconds for the first six complete windows. Rebuild and restart Grafana if the model changes. Browser tests use a local admin session, write test evidence, check the provisioned endpoint and create a disposable dashboard copy for the persistence check. The error scenarios and controlled model inputs intercept requests in the test browser. The stream test forwards real messages twice and closes a test connection with dashboard refresh disabled. Normal measurements, the database comparison and Save & Test use the running services.

## Project and references

I’m Arif Mert Şengel, and Kayıt Nabzı is my individual project for MIS 233.01. I used a local service so I could repeat the experiments without sending requests to university systems or using student records.

The Superset integration uses [Apache Superset 4.1 source](https://github.com/apache/superset/tree/5eb5d6077e4b0b0fa77f91398ac1d59de395b4a6) and generator templates. See [build details](superset/README.md) for the local adaptations.

I started with two plugin manifests and the webpack configuration from @grafana/create-plugin 10.2.2. The Grafana plugins use Grafana’s [panel API](https://grafana.com/developers/plugin-tools/tutorials/build-a-panel-plugin), [data source API](https://grafana.com/developers/plugin-tools/tutorials/build-a-data-source-plugin), [data proxy](https://grafana.com/developers/plugin-tools/how-to-guides/data-source-plugins/fetch-data-from-frontend) and [plugin testing tools](https://grafana.com/developers/plugin-tools/e2e-test-a-plugin/).
