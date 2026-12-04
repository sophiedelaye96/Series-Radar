/** Passage ponctuel du radar ou envoi des résumés. Utilisé par GitHub Actions (voir .github/workflows/radar.yml). */
import "./env";
import { ensureDb } from "../src/lib/db";
import { runScan } from "../src/lib/radar/scan";
import { sendDigests } from "../src/lib/notify/dispatch";

const arg = process.argv[2];
(async () => {
  await ensureDb();
  if (arg === "daily" || arg === "weekly") console.log(`${await sendDigests(arg)} résumé(s) envoyé(s)`);
  else await runScan();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
