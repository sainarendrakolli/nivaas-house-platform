/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: "/auth", destination: "/login", permanent: false },
      { source: "/role-setup", destination: "/register", permanent: false },
      { source: "/dashboard/activity", destination: "/dashboard/orders", permanent: false },
    ];
  },
};

export default nextConfig;
