import type { NextConfig } from "next";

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
        destination: 'http://localhost:4000/api/v1/:path*',
      },
    ];
  },
};

export default config;