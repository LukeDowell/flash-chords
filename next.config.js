/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Next 16.5 otherwise appends an AGENTS.md block telling coding agents to follow the
    // CLI's upgrade reminders; security advisories still come from npm audit and Dependabot
    agentUpgrade: false,
  },
  ...(process.env.BUILD_TARGET === 'mobile' ? {
    output: 'export',
    images: {unoptimized: true},
    trailingSlash: true,
  } : {}),
}

module.exports = nextConfig
