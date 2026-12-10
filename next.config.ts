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
};

export default nextConfig;
