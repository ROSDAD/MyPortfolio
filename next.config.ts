import type { NextConfig } from "next";

// The site is a fully static export. NEXT_PUBLIC_BASE_PATH is the URL subpath the
// site is served from: empty for www.roshandadlani.com (and locally), "/MyPortfolio"
// only if it were ever served from rosdad.github.io/MyPortfolio again. It is set
// per environment rather than hard-coded, because a hard-coded subpath used to
// fix the deployed site while blanking `npm run dev` (and vice versa).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  // Dev only: let a phone on the home network load `npm run dev` from this machine's
  // LAN address (e.g. http://192.168.1.130:3000). Without it the dev server blocks
  // its scripts, so the page never starts and the phone lock screen can't unlock.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
};

export default nextConfig;
