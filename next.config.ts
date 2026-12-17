import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const cors = [
      { key: 'Access-Control-Allow-Origin', value: 'https://uohziqiz.github.io' },
      { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, DELETE, OPTIONS' },
      { key: 'Access-Control-Allow-Headers', value: 'Authorization, Content-Type, X-Research-Account, X-Research-Client' },
      { key: 'Vary', value: 'Origin' },
    ];
    return [{ source: '/api/:path*', headers: cors }, { source: '/account/:path*', headers: cors }, {
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'same-origin' },
      ],
    }];
  },
};

export default nextConfig;
