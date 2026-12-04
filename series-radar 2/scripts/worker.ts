/**
 * Worker de surveillance — à lancer en parallèle du serveur web : `npm run worker`
 *  - toutes les 6 h : scan des sorties + notifications immédiates
 *  - chaque jour 9 h : résumé quotidien
 *  - chaque lundi 9 h : résumé hebdomadaire
 * Fuseau : variable TZ (défaut Europe/Brussels).
 */
import "./env";
import cron from "node-cron";
import { ensureDb } from "../src/lib/db";
import { runScan } from "../src/lib/radar/scan";
import { sendDigests } from "../src/lib/notify/dispatch";

const tz = process.env.TZ || "Europe/Brussels";
let scanning = false;

async function scan() {
  if (scanning) return;
  scanning = true;
  try {
    await runScan();
  } catch (e) {
    console.error("[worker] scan en échec", e);
  } finally {
    scanning = false;
  }
}

cron.schedule("15 */6 * * *", scan, { timezone: tz });
cron.schedule("0 9 * * *", () => sendDigests("daily").then((n) => console.log(`[worker] ${n} résumés quotidiens`)), { timezone: tz });
cron.schedule("5 9 * * 1", () => sendDigests("weekly").then((n) => console.log(`[worker] ${n} résumés hebdomadaires`)), { timezone: tz });

console.log(`[worker] SERIES RADAR en veille (fuseau ${tz}). Premier scan immédiat…`);
ensureDb().then(scan);
