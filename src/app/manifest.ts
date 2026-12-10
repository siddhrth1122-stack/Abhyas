import type { MetadataRoute } from "next";

// Installable web app (spec 5.6, arch R2-13.1, design.md R2-4).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Abhyaas",
    short_name: "Abhyaas",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
