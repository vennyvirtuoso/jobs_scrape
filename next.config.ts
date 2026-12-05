import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Allow instrumentation.ts local 4-hour scheduler in dev / self-hosted Node
  },
};

export default nextConfig;
