
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    // Allow Cloudflare Quick Tunnel hostnames and local origins during development
    allowedDevOrigins: [
        "*.trycloudflare.com",
        "localhost",
        "127.0.0.1",
    ],

    images: {
        unoptimized: true,
    },

    // Prevent Next.js from automatically removing trailing slashes
    skipTrailingSlashRedirect: true,

    async rewrites() {
        return [
            // Django API routes with trailing slash
            {
                source: "/api/:path*/",
                destination: "http://127.0.0.1:8000/api/:path*/",
            },

            // Django API routes without trailing slash
            {
                source: "/api/:path*",
                destination: "http://127.0.0.1:8000/api/:path*",
            },

            // Django media routes with trailing slash
            {
                source: "/media/:path*/",
                destination: "http://127.0.0.1:8000/media/:path*/",
            },

            // Django media routes without trailing slash
            {
                source: "/media/:path*",
                destination: "http://127.0.0.1:8000/media/:path*",
            },
        ];
    },

    experimental: {
        agentFeedback: true,
    },

    cacheComponents: true,
    partialPrefetching: true,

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
