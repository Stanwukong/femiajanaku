import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The former standalone pages are now sections on the single home page.
  async redirects() {
    return [
      { source: "/about", destination: "/#about", permanent: true },
      { source: "/projects", destination: "/#projects", permanent: true },
      { source: "/contact", destination: "/#contact", permanent: true },
      // Retired case studies: client work now lives in the Bles entry.
      { source: "/projects/cerebro", destination: "/#experience", permanent: false },
      { source: "/projects/matchai", destination: "/#experience", permanent: false },
      { source: "/projects/fuum", destination: "/#projects", permanent: false },
    ];
  },
};

export default nextConfig;
