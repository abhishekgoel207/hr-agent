import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
