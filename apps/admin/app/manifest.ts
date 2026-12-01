import type { MetadataRoute } from "next";

// Console installable sur l'écran d'accueil (PWA, 1er décembre 2026).
// URLs relatives au manifeste : valables avec ou sans le basePath /admin.

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "./",
    name: "Console Teko",
    short_name: "Teko Admin",
    description: "Administration Teko : KYC, cartographie, finance, équipe.",
    start_url: "./",
    scope: "./",
    display: "standalone",
    orientation: "any",
    lang: "fr",
    background_color: "#F9F9FB",
    theme_color: "#3D0F5C",
    icons: [
      { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
