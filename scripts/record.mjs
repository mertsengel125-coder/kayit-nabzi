import { loadEnvFile } from "node:process";
import { writeFileSync } from "node:fs";
loadEnvFile();
const to = Date.now() - 2500,
  from = to - 180000;
const url =
  "http://127.0.0.1:" +
  (process.env.GRAFANA_PORT || 3233) +
  "/api/datasources/proxy/uid/kayit-api/samples?" +
  new URLSearchParams({ from, to, operation: "register" });
const reply = await fetch(url);
if (!reply.ok) throw Error("Grafana proxy returned " + reply.status);
const { samples } = await reply.json();
if (!samples?.length)
  throw Error("No registration measurements in the last three minutes");
writeFileSync(
  "docs/sample.json",
  JSON.stringify({ from, to, samples }, null, 2) + "\n",
);
console.log("Recorded", samples.length, "local HTTP samples.");
