/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.r2.dev' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'question.maarula.in' },
      { protocol: 'https', hostname: '**.maarula.in' },
    ],
    formats: ['image/avif', 'image/webp'],
    dangerouslyAllowSVG: true,
  },
  transpilePackages: ['react-pdf', 'pdfjs-dist'],
  /* PERF: Tree-shake icon libraries — only include used icons in bundle */
  experimental: {
    optimizePackageImports: ['react-icons', 'lucide-react'],
  },
  // Compress responses for faster delivery
  compress: true,
  // Add security and caching headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
      {
        // Never cache API, admin, report-issue, test, or custom print routes
        source: '/(api|admin|report-issue|test)(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-store',
          },
        ],
      },
      {
        // Public cache headers for indexable pages (exclude /api, /admin, /report-issue, /test, /questions/print, static files)
        source: '/((?!api(?:/|$)|admin(?:/|$)|report-issue(?:/|$)|test(?:/|$)|questions/print(?:/|$)|_next/|.*\\.(?:ico|png|jpg|jpeg|svg|webp|avif|woff|woff2|pdf|xml|txt|js|css|map)$).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=3600, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/questions/print',
        headers: [
          {
            key: 'Cache-Control',
            value: 'private, no-store',
          },
        ],
      },
      {
        // Cache static assets aggressively
        source: '/(.*)\\.(ico|png|jpg|jpeg|svg|webp|avif|woff|woff2)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
