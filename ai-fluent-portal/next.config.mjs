/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Admin uploads resource files (zips, docs) through server actions.
    serverActions: { bodySizeLimit: "25mb" },
  },
};

export default nextConfig;
