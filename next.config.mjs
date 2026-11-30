/** @type {import('next').NextConfig} */
const nextConfig = {
  // Application entièrement côté navigateur : aucun serveur applicatif (DEC-G2-006).
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};
export default nextConfig;
