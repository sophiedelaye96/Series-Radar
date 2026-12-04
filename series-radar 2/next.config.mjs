/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["web-push", "nodemailer", "bcryptjs", "@libsql/client", "libsql"],
};
export default nextConfig;
