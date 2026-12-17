import type { NextConfig } from "next";

// Pages are rendered on each request; Cache Components / PPR are not used.
// The public site's database reads are cached instead (see src/lib/supabase/public.ts).
const nextConfig: NextConfig = {
  // pdfkit reads its data files from disk at runtime: keep it out of the bundle
  serverExternalPackages: ["pdfkit"],
  // news images (max 5 MB) are uploaded through a server action
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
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
