/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    outputFileTracingIncludes: {
      '/*': [
        './node_modules/playwright-core/browsers.json',
        './node_modules/.pnpm/playwright-core@*/node_modules/playwright-core/browsers.json',
        './node_modules/@sparticuz/chromium/bin/**',
        './node_modules/@sparticuz/chromium/build/**',
        './node_modules/.pnpm/@sparticuz+chromium@*/node_modules/@sparticuz/chromium/bin/**',
        './node_modules/.pnpm/@sparticuz+chromium@*/node_modules/@sparticuz/chromium/build/**',
      ],
    },
  },
}

export default nextConfig
