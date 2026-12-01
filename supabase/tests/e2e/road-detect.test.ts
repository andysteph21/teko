// Application des couloirs détectés (infra/pipeline/road-detect) sur
// road_proposals : création, mise à jour idempotente, jamais de proposition
// rejetée reproposée, ni de couloir déjà couvert par un segment validé.

import { beforeAll, describe, expect, it } from "vitest";
import { serviceSql } from "./helpers";

beforeAll(async () => {
  await serviceSql("update public.app_config set value = $1 where key = 'road_detect_thresholds'", [
    { min_passes: 3, min_distinct_drivers: 2, window_days: 21 },
  ]);
});

// Latitude tirée par exécution : le banc garde les couloirs des passages
// précédents. Puis un couloir neuf par test, décalé de ~1 km.
const lat = (0.5 + Math.random() * 0.8).toFixed(4);
let lon = 9.6;
const corridor = () => {
  lon += 0.01;
  const l = Number(lat);
  return `SRID=4326;LINESTRING(${lon} ${l},${lon} ${l + 0.0006},${lon} ${l + 0.0012})`;
};

async function apply(wkt: string, support: number, drivers: number): Promise<number> {
  await serviceSql("truncate private.road_detect_staging");
  await serviceSql(
    `insert into private.road_detect_staging (wkt, support_count, distinct_drivers, window_start, window_end, trace_ids)
     values ($1, $2, $3, now() - interval '3 days', now(), '["t1","t2"]')`,
    [wkt, support, drivers],
  );
  return (await serviceSql("select private.apply_road_detection() as n")).rows[0].n;
}

const proposalsAt = async (wkt: string) =>
  (
    await serviceSql(
      `select status, stage, support_count, distinct_drivers, derived_from from public.road_proposals
        where extensions.st_dwithin(geom, extensions.st_geomfromewkt($1), 0.0001)`,
      [wkt],
    )
  ).rows;

describe("application de la détection", () => {
  it("crée une suggestion, puis la met à jour sans doublon jusqu'au seuil", async () => {
    const wkt = corridor();
    expect(await apply(wkt, 1, 1)).toBe(1);
    expect(await proposalsAt(wkt)).toMatchObject([{ status: "proposed", stage: "suggestion", support_count: 1 }]);
    await apply(wkt, 3, 2);
    const rows = await proposalsAt(wkt);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ stage: "pending_validation", support_count: 3, distinct_drivers: 2 });
    expect(rows[0].derived_from).toEqual({ source: "gps_traces", trace_count: 2 });
  });

  it("un couloir que la détection ne voit plus retombe à zéro et redevient une suggestion", async () => {
    const wkt = corridor();
    await apply(wkt, 4, 3);
    expect(await proposalsAt(wkt)).toMatchObject([{ stage: "pending_validation" }]);
    await apply(corridor(), 1, 1); // exécution suivante : seul un autre couloir est vu
    expect(await proposalsAt(wkt)).toMatchObject([
      { stage: "suggestion", support_count: 0, distinct_drivers: 0 },
    ]);
  });

  it("une proposition rejetée n'est jamais reproposée", async () => {
    const wkt = corridor();
    await apply(wkt, 1, 1);
    await serviceSql(
      "update public.road_proposals set status = 'rejected' where extensions.st_dwithin(geom, extensions.st_geomfromewkt($1), 0.0001)",
      [wkt],
    );
    expect(await apply(wkt, 5, 4)).toBe(0);
    expect(await proposalsAt(wkt)).toMatchObject([{ status: "rejected", support_count: 1 }]);
  });

  it("un couloir déjà couvert par un segment validé est ignoré", async () => {
    const wkt = corridor();
    await serviceSql(
      "insert into public.road_segments (geom, source, status) values (extensions.st_geomfromewkt($1), 'admin', 'validated')",
      [wkt],
    );
    expect(await apply(wkt, 4, 3)).toBe(0);
    expect(await proposalsAt(wkt)).toHaveLength(0);
  });
});
