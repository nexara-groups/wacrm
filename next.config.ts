import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["sql.js"],
};

export default nextConfig;

initOpenNextCloudflareForDev();
