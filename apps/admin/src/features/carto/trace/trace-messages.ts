// Textes de l'écran « Tracer une route » qui dépendent d'un état ou d'une
// erreur : testés à part, sans rendu.

import { TekoApiError } from "@teko/api-client";
import type { RecorderProblem } from "./use-road-recorder";

export function problemMessage(problem: RecorderProblem): string | null {
  switch (problem) {
    case "unsupported":
      return "Ce navigateur ne donne pas accès à la position.";
    case "denied":
      return "Position refusée. Autorisez la localisation pour ce site dans le navigateur.";
    case "unavailable":
      return "Position introuvable pour l’instant. Restez à découvert, le GPS reprendra.";
    default:
      return null;
  }
}

export function saveErrorMessage(caught: unknown): string {
  if (caught instanceof TekoApiError) {
    if (caught.code === "not_authorized") return "Réservé aux admins carto et au superadmin.";
    if (caught.code === "road_trace_invalid") return caught.message;
    if (caught.code === "network") {
      return "Pas de réseau. Gardez cette page ouverte et réessayez dès que possible.";
    }
  }
  return "Enregistrement refusé. Réessayez dans un instant.";
}
