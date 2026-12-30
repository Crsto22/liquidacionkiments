import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    mcpServer: false,
  },
  serverExternalPackages: ["piratetok-live-js", "mysql2"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "storage.kiments.com.pe",
      },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
