/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone', // Also used by the legacy Docker deployment.
  async redirects() {
    if (process.env.NEXT_PUBLIC_SPOONS_LANDING_ONLY !== 'true') return [];

    return [
      {
        source:
          '/:section(api|account|auth|gameStatus|spoonmaster|admin|target)/:path*',
        destination: '/',
        permanent: false,
      },
    ];
  },
};

module.exports = nextConfig;
