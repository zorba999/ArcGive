/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "ipfs.io" },
      { protocol: "https", hostname: "*.ipfs.dweb.link" },
      { protocol: "https", hostname: "arweave.net" },
    ],
  },
  webpack: (config) => {
    // Server-only optional peers from WalletConnect & friends.
    config.externals.push("pino-pretty", "lokijs", "encoding");
    // Browser-bundle-only optional peer pulled in by MetaMask SDK; we don't
    // ship to React Native, so alias to false so webpack drops it.
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      "@react-native-async-storage/async-storage": false,
    };
    return config;
  },
};

export default nextConfig;
