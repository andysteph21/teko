// Route tracée par un admin en voiture (1er décembre 2026) : depuis la
// console sur téléphone, le tracé envoyé devient aussitôt un segment validé,
// provenance Teko. Réservé aux admins carto et au superadmin.

import { beforeAll, describe, expect, it } from "vitest";
import { type TestUser, createUser, serviceSql } from "./helpers";

let carto: TestUser;
let finance: TestUser;
let client: TestUser;
beforeAll(async () => {
  carto = await createUser({ role: "admin", adminRole: "carto" });
  finance = await createUser({ role: "admin", adminRole: "finance" });
  client = await createUser({ role: "client" });
});

// ~44 m vers le nord à Libreville.
const TRACE = "SRID=4326;LINESTRING(9.45 0.4,9.45 0.4002,9.45 0.4004)";

describe("tracé de route par un admin", () => {
  it("l'admin carto enregistre une route validée d'office", async () => {
    const res = await carto.client.rpc("record_admin_road", {
      p_geom: TRACE,
      p_name: "  Piste du marché  ",
      p_meta: { accuracy_m: 6, started_at: "2026-12-01T08:00:00Z" },
    });
    expect(res.error).toBeNull();
    const seg = (
      await serviceSql(
        "select source, status, provenance, attributes, created_by, validated_by from public.road_segments where id = $1",
        [res.data],
      )
    ).rows[0];
    expect(seg).toMatchObject({
      source: "admin",
      status: "validated",
      provenance: "teko",
      created_by: carto.id,
      validated_by: carto.id,
    });
    expect(seg.attributes).toMatchObject({ name: "Piste du marché", recorded_by_admin: true, points: 3, accuracy_m: 6 });
    expect(seg.attributes.length_m).toBeGreaterThan(40);
    const audit = await serviceSql(
      "select count(*)::int as n from public.audit_log where action = 'road_recorded' and entity_id = $1",
      [res.data],
    );
    expect(audit.rows[0].n).toBe(1);
  });

  it("un admin sans rôle carto ou un passager est refusé", async () => {
    expect((await finance.client.rpc("record_admin_road", { p_geom: TRACE })).error?.code).toBe("42501");
    expect((await client.client.rpc("record_admin_road", { p_geom: TRACE })).error?.code).toBe("42501");
  });

  it("refuse un tracé illisible, trop court, hors du Gabon ou qui n'est pas une ligne", async () => {
    const send = (p_geom: string) => carto.client.rpc("record_admin_road", { p_geom });
    expect((await send("pas un tracé")).error?.code).toBe("22023");
    expect((await send("SRID=4326;LINESTRING(9.45 0.4,9.45 0.40005)")).error?.code).toBe("22023");
    expect((await send("SRID=4326;LINESTRING(2.35 48.85,2.35 48.86)")).error?.code).toBe("22023");
    expect((await send("SRID=4326;POINT(9.45 0.4)")).error?.code).toBe("22023");
  });
});
