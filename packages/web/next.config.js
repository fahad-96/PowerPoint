const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: 'standalone',
  outputFileTracingRoot: process.env.DOCKER_BUILD === '1' ? __dirname : path.join(__dirname, '../../'),
  async rewrites() {
    const backendOrigin = (process.env.BACKEND_API_ORIGIN || 'http://localhost:4000').replace(/\/+$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${backendOrigin}/api/:path*`,
      },
    ];
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
};

module.exports = nextConfig;
