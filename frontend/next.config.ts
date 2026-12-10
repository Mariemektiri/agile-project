import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dossier .next/standalone autonome (server.js + dépendances tracées) pour l'image Docker
  output: "standalone",
  cacheComponents: true,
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
