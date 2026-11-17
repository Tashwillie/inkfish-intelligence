import type { NextConfig } from "next";

process.env.NEXT_TELEMETRY_DISABLED ??= "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@inkfish/shared"],
};

export default nextConfig;
