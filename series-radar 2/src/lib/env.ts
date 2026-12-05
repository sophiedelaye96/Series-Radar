export const env = {
  tmdbToken: process.env.TMDB_READ_TOKEN?.trim() || "",
  tmdbLanguage: process.env.TMDB_LANGUAGE || "fr-FR",
  anthropicKey: process.env.ANTHROPIC_API_KEY?.trim() || "",
  anthropicModel: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
  appUrl: process.env.APP_URL || "http://localhost:3000",
  cronSecret: process.env.CRON_SECRET || "",
  vapidPublic: process.env.VAPID_PUBLIC_KEY?.trim() || "",
  vapidPrivate: process.env.VAPID_PRIVATE_KEY?.trim() || "",
  vapidSubject: process.env.VAPID_SUBJECT || "mailto:radar@example.com",
  smtpHost: process.env.SMTP_HOST?.trim() || "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  mailFrom: process.env.MAIL_FROM || "SERIES RADAR <radar@example.com>",
  /** Pays dont on garde les disponibilités streaming (les autres alourdiraient la base inutilement). */
  providerRegions: (process.env.PROVIDER_REGIONS || "BE,FR,CH,LU,CA,US,GB").split(",").map((r) => r.trim().toUpperCase()),
};

/** Mode démo : aucune source réelle configurée. Toutes les données affichées sont fictives et signalées. */
export const isDemoMode = () => !env.tmdbToken;
export const isAiEnabled = () => !!env.anthropicKey;
export const isPushEnabled = () => !!(env.vapidPublic && env.vapidPrivate);
export const isEmailEnabled = () => !!env.smtpHost;
