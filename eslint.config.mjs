import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Static export with unoptimized images: next/image adds nothing here,
      // and plain <img> with explicit width/height avoids layout shift just as well.
      "@next/next/no-img-element": "off",
    },
  },
  globalIgnores([".next/**", "out/**", "next-env.d.ts", "assets-src/**", "node_modules/**", "infra/node_modules/**", "infra/cdk.out/**", "infra/lib/viewer-request.js"]),
]);
