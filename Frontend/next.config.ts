import type { NextConfig } from "next";

// The backend the same-origin /api/v1 proxy forwards to. Defaults to the local
// dev server; set BACKEND_URL in the deployment environment to the deployed
// backend origin so production doesn't try to reach localhost.
const backendOrigin = process.env.BACKEND_URL ?? "http://localhost:4000";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [
      // Forward same-origin API calls to the backend server during development.
      // The path is preserved (/api/v1/...), so backend routes match directly.
      // Keeping it same-origin avoids CORS and keeps auth/CSRF cookies flowing.
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default config;