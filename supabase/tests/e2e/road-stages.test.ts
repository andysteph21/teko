// États des routes détectées (1er décembre 2026) : « suggestion » sous les
// seuils, « en attente de validation » quand passages ET chauffeurs distincts
// atteignent app_config.road_detect_thresholds. Les chauffeurs ne voient que
// le tracé des routes en attente, jamais les suggestions ni les compteurs.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type TestUser, createDriver, createUser, serviceSql } from "./helpers";

let carto: TestUser;
let driver: TestUser;
let passenger: TestUser;
let saved: unknown;
beforeAll(async () => {
  carto = await createUser({ role: "admin", adminRole: "carto" });
  driver = await createDriver();
  passenger = await createUser({ role: "client" });
  saved = (await serviceSql("select value from public.app_config where key = 'road_detect_thresholds'")).rows[0].value;
  await setThresholds(3, 2);
});
afterAll(async () => {
  await serviceSql("update public.app_config set value = $1 where key = 'road_detect_thresholds'", [saved]);
});

async function setThresholds(passes: number, drivers: number) {
  await serviceSql("update public.app_config set value = $1 where key = 'road_detect_thresholds'", [
    { min_passes: passes, min_distinct_drivers: drivers, window_days: 21 },
  ]);
}

async function propose(passes: number, drivers: number): Promise<string> {
  const { rows } = await serviceSql(
    `insert into public.road_proposals (geom, support_count, distinct_drivers)
     values (extensions.st_geomfromewkt('SRID=4326;LINESTRING(9.46 0.41,9.461 0.411)'), $1, $2)
     returning id`,
    [passes, drivers],
  );
  return rows[0].id;
}

const stageOf = async (id: string) =>
  (await serviceSql("select stage from public.road_proposals where id = $1", [id])).rows[0].stage;

describe("tracé montré aux chauffeurs", () => {
  it("rogne 30 m à chaque bout d'un long tracé et garde un court tracé entier", async () => {
    const len = async (wkt: string) =>
      (
        await serviceSql(
          `select round(extensions.st_length(public.road_public_shape(extensions.st_geomfromewkt($1))::extensions.geography)) as m`,
          [wkt],
        )
      ).rows[0].m;
    // ~222 m nord-sud : rogné à ~162 m.
    expect(Number(await len("SRID=4326;LINESTRING(9.45 0.4,9.45 0.401,9.45 0.402)"))).toBeCloseTo(161, -1);
    // ~111 m : gardé entier.
    expect(Number(await len("SRID=4326;LINESTRING(9.45 0.4,9.45 0.401)"))).toBeCloseTo(111, -1);
  });
});

describe("états des routes détectées", () => {
  it("passe en attente de validation quand les deux seuils sont atteints", async () => {
    const id = await propose(5, 1);
    expect(await stageOf(id)).toBe("suggestion");
    await serviceSql("update public.road_proposals set distinct_drivers = 2 where id = $1", [id]);
    expect(await stageOf(id)).toBe("pending_validation");
  });

  it("un changement de seuils reclasse les propositions ouvertes", async () => {
    const id = await propose(3, 2);
    expect(await stageOf(id)).toBe("pending_validation");
    await setThresholds(10, 5);
    expect(await stageOf(id)).toBe("suggestion");
    await setThresholds(3, 2);
    expect(await stageOf(id)).toBe("pending_validation");
  });

  it("le chauffeur voit le tracé des routes en attente, pas les suggestions", async () => {
    const pending = await propose(4, 3);
    const suggestion = await propose(1, 1);
    const { data, error } = await driver.client.rpc("list_pending_roads");
    expect(error).toBeNull();
    const ids = (data as { id: string }[]).map((r) => r.id);
    expect(ids).toContain(pending);
    expect(ids).not.toContain(suggestion);
    expect(Object.keys((data as object[])[0] ?? {}).sort()).toEqual(["geom", "id"]);
    const shown = (data as { id: string; geom: { coordinates: number[][] } }[]).find((r) => r.id === pending);
    expect(shown?.geom.coordinates.length).toBeGreaterThanOrEqual(2);
    const direct = await driver.client.from("road_proposals").select("id").eq("id", pending);
    expect(direct.data).toHaveLength(0);
  });

  it("un passager ne voit rien ; l'admin peut valider quel que soit l'état", async () => {
    expect((await passenger.client.rpc("list_pending_roads")).error?.code).toBe("42501");
    const suggestion = await propose(1, 1);
    const res = await carto.client.rpc("validate_road_proposal", { p_proposal: suggestion, p_accept: true });
    expect(res.error).toBeNull();
    const { data } = await driver.client.rpc("list_pending_roads");
    expect((data as { id: string }[]).map((r) => r.id)).not.toContain(suggestion);
  });
});
