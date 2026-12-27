import type { NextConfig } from "next";
import { getImageRemotePatterns, siteImagePaths } from "./src/lib/image-policy";

const nextConfig: NextConfig = {
  // 같은 빌드 디렉터리를 사용하는 두 워커가 각자 오래된 응답을 보관하지 않도록 한다.
  cacheMaxMemorySize: 0,
  async rewrites() {
    if (process.env.NODE_ENV !== 'production') return [];
    return {
      beforeFiles: [{
        source: '/_next/static/chunks/:chunk([\\w-]+\\.(?:js|css))',
        has: [{ type: 'header' as const, key: 'accept-encoding', value: '(?:[^,]*,\\s*)*br\\s*(?:,.*)?' }],
        destination: '/api/chunks/:chunk',
      }],
      afterFiles: [],
      fallback: [],
    };
  },
  async headers() {
    return ['/favicon.svg', '/images/logo.svg', '/gif-player.js'].map(source => ({
      source,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }],
    }));
  },
  serverExternalPackages: ['@redis/client'],
  experimental: {
    optimizePackageImports: [
      'lucide-react', 
      'react-hot-toast'
    ],
    webpackBuildWorker: true, 
  },
  images: {
    remotePatterns: getImageRemotePatterns(),
    localPatterns: siteImagePaths.map(pathname => ({ pathname })),
    formats: ['image/webp', 'image/avif'], 
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 14400,
    dangerouslyAllowSVG: false,
    dangerouslyAllowLocalIP: process.env.NEXT_PUBLIC_ISOLATED_PREVIEW === '1',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  compress: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn']
    } : false,
  },
};
export default nextConfig;
