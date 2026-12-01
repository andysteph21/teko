"use client";

// Enregistre le service worker de la PWA (production uniquement : en dev,
// il gênerait le rechargement à chaud).

import { useEffect } from "react";
import { privateAlpha } from "./private-alpha";

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const base = privateAlpha ? "/admin" : "";
    navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {
      // Sans service worker, la console fonctionne normalement.
    });
  }, []);
  return null;
}
