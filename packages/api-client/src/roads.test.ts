import { describe, expect, it, vi } from "vitest";
import type { TekoClient } from "./client";
import { listPendingRoads, recordAdminRoad } from "./roads";

const clientWith = (data: unknown, error: unknown = null) => {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc, client: { rpc } as unknown as TekoClient };
};

describe("route tracée par un admin", () => {
  it("envoie le tracé, le nom et les métadonnées", async () => {
    const { rpc, client } = clientWith("seg-1");
    const id = await recordAdminRoad(client, {
      ewkt: "SRID=4326;LINESTRING(9.45 0.4,9.45 0.4002)",
      name: "Piste d'Okala",
      meta: { accuracy_m: 6 },
    });
    expect(id).toBe("seg-1");
    expect(rpc).toHaveBeenCalledWith("record_admin_road", {
      p_geom: "SRID=4326;LINESTRING(9.45 0.4,9.45 0.4002)",
      p_name: "Piste d'Okala",
      p_meta: { accuracy_m: 6 },
    });
  });

  it("un tracé refusé devient un code stable", async () => {
    const { client } = clientWith(null, { code: "22023", message: "Le tracé sort du Gabon" });
    await expect(recordAdminRoad(client, { ewkt: "x" })).rejects.toMatchObject({
      code: "road_trace_invalid",
      message: "Le tracé sort du Gabon",
    });
  });

  it("sans rôle carto, accès refusé", async () => {
    const { rpc, client } = clientWith(null, {
      code: "42501",
      message: "Réservé aux admins carto",
    });
    await expect(recordAdminRoad(client, { ewkt: "x" })).rejects.toMatchObject({
      code: "not_authorized",
    });
    expect(rpc).toHaveBeenCalledWith("record_admin_road", {
      p_geom: "x",
      p_name: undefined,
      p_meta: {},
    });
  });

  it("liste les routes en attente, vide si rien", async () => {
    const { rpc, client } = clientWith([{ id: "r1", geom: {} }]);
    expect(await listPendingRoads(client)).toEqual([{ id: "r1", geom: {} }]);
    expect(rpc).toHaveBeenCalledWith("list_pending_roads");
    expect(await listPendingRoads(clientWith(null).client)).toEqual([]);
  });
});
