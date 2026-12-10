import type { NextConfig } from "next";

// The site is a fully static export. BASE_PATH is the URL subpath the site is
// served from: "/MyPortfolio" on GitHub Pages, empty on a root domain (AWS, Phase 2).
// Getting this wrong is what broke the old live site, so it is set in exactly one place.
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
