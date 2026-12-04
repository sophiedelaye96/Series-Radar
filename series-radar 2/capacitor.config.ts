import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Applications natives iOS et Android (Capacitor).
 * L'app embarque une coquille qui charge ton serveur SERIES RADAR (APP_URL) :
 * comptes, base de données, moteur et surveillance restent côté serveur.
 * Voir README, section « Applications iOS et Android ».
 */
const url = process.env.APP_URL || "https://radar.exemple.com";

const config: CapacitorConfig = {
  appId: "app.seriesradar",
  appName: "Series Radar",
  webDir: "mobile/www",
  backgroundColor: "#141519",
  server: {
    url,
    cleartext: url.startsWith("http://"), // développement local uniquement
    allowNavigation: [new URL(url).host, "image.tmdb.org", "www.youtube-nocookie.com"],
  },
  ios: { contentInset: "never", backgroundColor: "#141519" },
  android: { backgroundColor: "#141519" },
};

export default config;
