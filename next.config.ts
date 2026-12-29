import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages read fresh data on every visit unless the code asks for a saved copy.
  cacheComponents: true,
  partialPrefetching: true,
  // Runs Tailwind on the app's CSS files.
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
