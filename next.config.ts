import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // khu CV có dữ liệu nhạy cảm của HS: ko cache, ko index, ko gửi referrer
  async headers() {
    return [
      {
        source: "/chuyen-vien/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        // phòng gọi video: ko cache, ko index, chỉ trang này được dùng cam + mic
        source: "/goi-video/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
