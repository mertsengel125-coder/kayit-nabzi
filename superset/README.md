# Kayıt Nabzı on Apache Superset 4.1.4

The custom chart is registered under **Arif Mert Şengel** with key `ext-kayit-nabzi`. The project uses the chart generator's 4.1 index templates, a custom React component, a query builder, an optional median display and a read-only virtual PostgreSQL dataset. Its queries use the last three minutes. The p95 here covers the full interval. The Grafana heatmap uses individual five-second intervals.

## Rebuild on a clean machine

Start the main project first. Use an isolated Node 18.20.1 and npm 10.8.2 environment **only** for this legacy Superset build. Use Node 24 for the main project. Commands below assume the current directory is the project root with an active Docker engine. On the original Mac, export DOCKER_CONTEXT=colima-mis233 first. Keep the upstream checkout outside the project.

```sh
git clone --single-branch -b 4.1 https://github.com/apache/superset.git ../apache-superset
git -C ../apache-superset checkout 5eb5d6077e4b0b0fa77f91398ac1d59de395b4a6
./superset/build.sh "$(cd ../apache-superset && pwd)"
./superset/start
```

The integration script copies the custom package into packages/, registers the file dependency and adds the plugin in MainPreset.js. The upstream manifest and lockfile disagree on four versions. The installer uses npm install with legacy peer resolution and pins three missing peers to their original lockfile versions. A local webpack override limits worker count, disables the full upstream type/lint process and skips minification and source maps. Two webpack size warnings are expected. No globally installed generator or permissive file permissions are needed.

The Docker build uses the Apache 4.1.4 runtime plus the compiled frontend and a PostgreSQL driver. It is a local course demonstration. Superset stores metadata in its own persistent SQLite volume. Data is read from the same PostgreSQL table as Grafana through the observer account. The container runs migrations and creates the dataset and chart once. No CSV upload is necessary.

Open [Explore](http://127.0.0.1:8088/explore/?slice_id=1) with admin and the **SS_PASSWORD** value in the private .env file. If the chart ID differs, open Charts → Kayıt Nabzı · Arif Mert Şengel. Select **View all charts** to see the author's name in the picker. Run `node scripts/check-superset.mjs` with the Node 24 environment and Chromium installed to verify a populated chart and picker. [Chart](../docs/evidence/09-explore.png) · [Picker](../docs/evidence/09-picker.png).
