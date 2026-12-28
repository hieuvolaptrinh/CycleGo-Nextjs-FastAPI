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
      destination: "/account/orders",
      permanent: false,
    }, {
      source: "/checkout/result/:code",
      destination: "/account/orders?order_code=:code",
      permanent: false,
    }, {
      source: "/checkout/payment",
      has: [{ type: "query", key: "order_code", value: "(?<code>CG-[0-9]{8}-[A-Z2-9]{6})" }],
      destination: "/account/orders/:code",
      permanent: false,
    }, {
      source: "/checkout/:step(payment|result)",
      destination: "/account/orders",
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
