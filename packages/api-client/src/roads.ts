// Routes tracées par un admin en voiture (console sur téléphone). Le tracé
// est validé d'office côté Postgres (`record_admin_road`, rôle carto ou
// superadmin) : l'UI ne fait que l'envoyer.

import type { Json } from "@teko/types";
import type { TekoClient } from "./client";
import { unwrap } from "./errors";

export interface RecordedRoadInput {
  /** LineString EWKT (SRID 4326), cf. `traceToEwkt` de @teko/maps. */
  ewkt: string;
  name?: string;
  meta?: { accuracy_m?: number | null; started_at?: string; ended_at?: string };
}

/** Enregistre la route parcourue ; renvoie l'id du segment validé. */
export async function recordAdminRoad(
  client: TekoClient,
  input: RecordedRoadInput,
): Promise<string> {
  return unwrap(
    await client.rpc("record_admin_road", {
      p_geom: input.ewkt,
      p_name: input.name,
      p_meta: (input.meta ?? {}) as Json,
    }),
  ) as string;
}

export interface PendingRoad {
  id: string;
  /** GeoJSON LineString (PostgREST) — `toLonLat`/`roadPath` côté carte. */
  geom: unknown;
}

/** Routes détectées en attente de validation (tracé seul, pointillé chauffeur). */
export async function listPendingRoads(client: TekoClient): Promise<PendingRoad[]> {
  return (unwrap(await client.rpc("list_pending_roads")) as PendingRoad[] | null) ?? [];
}
