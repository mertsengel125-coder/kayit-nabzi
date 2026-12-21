import { randomBytes } from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
const secret = () => randomBytes(20).toString("hex");
if (!existsSync(".env")) {
  writeFileSync(
    ".env",
    ["GF_PASSWORD", "DB_PASSWORD", "READER_PASSWORD"]
      .map((k) => k + "=" + secret())
      .join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
}
