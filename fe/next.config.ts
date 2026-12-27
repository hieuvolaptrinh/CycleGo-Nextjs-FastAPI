import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Older Stripe sessions return to /?payment=success or /?payment=cancel.
  async redirects() {
    return [{
      source: "/",
      has: [{ type: "query", key: "payment", value: "(success|cancel)" }],
      destination: "/checkout/result",
      permanent: false,
    }];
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
