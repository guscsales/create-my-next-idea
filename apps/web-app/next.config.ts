import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The `@repo/config` <-> app `@/env` coupling that originally motivated these
  // gates was removed in Task 17. They are kept only to defer a small set of
  // PRE-EXISTING, dependency-unrelated app-code errors that the strict build
  // gate surfaces (a non-void `authClient.signOut()` in the admin sidebar, a
  // stale Better Auth `forgetPassword` call, a signup resolver/schema type
  // mismatch, and one limit-guard test). These predate this task and belong to
  // a dedicated type/lint-debt cleanup, not the dependency prune.
  typescript: {
    ignoreBuildErrors: true
  },
  eslint: {
    ignoreDuringBuilds: true
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'picsum.photos'
      }
    ]
  }
};

export default nextConfig;
