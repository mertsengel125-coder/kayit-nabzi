import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";
const current = existsSync(".env") ? readFileSync(".env", "utf8") : "";
const keys = [
  "GF_PASSWORD",
  "DB_PASSWORD",
  "READER_PASSWORD",
  "SS_PASSWORD",
  "SS_SECRET",
];
const missing = keys.filter(
  (key) => !current.split("\n").some((line) => line.startsWith(key + "=")),
);
if (missing.length)
  appendFileSync(
    ".env",
    (current && !current.endsWith("\n") ? "\n" : "") +
      missing
        .map((key) => key + "=" + randomBytes(32).toString("hex"))
        .join("\n") +
      "\n",
    { mode: 0o600 },
  );
