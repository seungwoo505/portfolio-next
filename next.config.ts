import type { NextConfig } from "next";
import { getImageRemotePatterns } from "./src/lib/image-policy";

const nextConfig: NextConfig = {
  // 같은 빌드 디렉터리를 사용하는 두 워커가 각자 오래된 응답을 보관하지 않도록 한다.
  cacheMaxMemorySize: 0,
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
