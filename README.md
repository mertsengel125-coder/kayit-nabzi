# Kayıt Nabzı · MIS 233.01
Developed by Arif Mert Şengel. Initial Grafana panel checkpoint.
Node 24 LTS, npm, Docker and Compose required. From the project root run

```sh
npm ci
npm run build -w sengel-kayit-panel
node scripts/env.mjs
./scripts/compose up -d
```
Open http://127.0.0.1:3233/d/kayit-nabzi/ to check the name inside the panel.
Stop with `./scripts/compose stop`. Keep .env local.
