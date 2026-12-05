/** @type {import('next').NextConfig} */
const nextConfig = {
  // Netlify (offre gratuite) affiche son badge en bas à droite : on réserve la place sous les boutons du bas
  env: { NEXT_PUBLIC_BADGE_SPACE: process.env.NETLIFY ? "64px" : "0px" },
  serverExternalPackages: ["web-push", "nodemailer", "bcryptjs", "@libsql/client", "libsql"],
};
export default nextConfig;
