import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The map cache worker must never be served stale (public/map-sw.js).
  async headers() {
    return [{ source: '/map-sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
  partialPrefetching: true,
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
