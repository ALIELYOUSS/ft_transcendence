import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Build a self-contained server in .next/standalone with only the packages it needs,
  // so the Docker image does not ship every dev dependency.
  output: "standalone",
};

export default nextConfig;
