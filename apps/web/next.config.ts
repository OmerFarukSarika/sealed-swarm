import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@sealed-swarm/core"],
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
