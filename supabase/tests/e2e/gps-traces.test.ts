// Traces GPS des chauffeurs pour la détection de routes (1er décembre 2026) :
// une course terminée d'un chauffeur consentant devient une trace ordonnée,
// une seule fois ; sans accord, rien n'est gardé ; purge à 90 jours.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type TestUser, allOffline, createDriver, createUser, serviceSql } from "./helpers";

let consenting: TestUser;
let refusing: TestUser;
let passenger: TestUser;
afterAll(allOffline);
beforeAll(async () => {
  consenting = await createDriver();
  refusing = await createDriver();
  passenger = await createUser();
  await serviceSql("update public.drivers set gps_consent = false where id = $1", [refusing.id]);
});

async function completedRide(driverId: string, lats: number[]): Promise<string> {
  const ride = await serviceSql(
    `insert into public.rides(client_id,driver_id,category,status,origin_geom,dest_geom,price_est,payment_method,completed_at)
     values($1,$2,'eco','completed',extensions.st_geomfromtext('POINT(9.45 0.4)',4326),
     extensions.st_geomfromtext('POINT(9.47 0.41)',4326),1600,'cash',now()) returning id`,
    [passenger.id, driverId],
  );
  const id = ride.rows[0].id;
  // Insérées dans le désordre : la trace doit suivre l'heure de mesure.
  for (const [i, lat] of lats.entries()) {
    await serviceSql(
      `insert into public.ride_locations(ride_id, driver_id, geom, recorded_at)
       values($1,$2,extensions.st_geomfromtext($3,4326), now() - make_interval(secs => $4))`,
      [id, driverId, `POINT(9.45 ${lat})`, (lats.length - i) * 10],
    );
  }
  return id;
}

const harvest = async () => (await serviceSql("select public.harvest_gps_traces() as n")).rows[0].n;
const traceOf = async (rideId: string) =>
  (
    await serviceSql(
      "select consented, extensions.st_astext(points) as wkt from public.gps_traces where ride_id = $1",
      [rideId],
    )
  ).rows;

describe("traces des chauffeurs", () => {
  it("assemble la course terminée d'un chauffeur consentant, une seule fois", async () => {
    const ride = await completedRide(consenting.id, [0.4, 0.401, 0.402]);
    expect(await harvest()).toBeGreaterThanOrEqual(1);
    expect(await traceOf(ride)).toEqual([
      { consented: true, wkt: "LINESTRING(9.45 0.4,9.45 0.401,9.45 0.402)" },
    ]);
    await harvest();
    expect(await traceOf(ride)).toHaveLength(1);
  });

  it("sans accord du chauffeur, ou avec un seul point, rien n'est gardé", async () => {
    const refused = await completedRide(refusing.id, [0.4, 0.401]);
    const single = await completedRide(consenting.id, [0.4]);
    await harvest();
    expect(await traceOf(refused)).toHaveLength(0);
    expect(await traceOf(single)).toHaveLength(0);
  });

  it("purge les traces au-delà de la durée configurée ; réservé au service", async () => {
    const ride = await completedRide(consenting.id, [0.41, 0.411]);
    await harvest();
    await serviceSql("update public.gps_traces set created_at = now() - interval '91 days' where ride_id = $1", [ride]);
    await serviceSql("select public.purge_gps_traces()");
    expect(await traceOf(ride)).toHaveLength(0);
    expect((await consenting.client.rpc("harvest_gps_traces")).error).not.toBeNull();
    expect((await consenting.client.rpc("purge_gps_traces")).error).not.toBeNull();
  });
});
