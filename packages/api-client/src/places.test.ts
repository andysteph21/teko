import { describe, expect, it, vi } from "vitest";
import type { TekoClient } from "./client";
import { getPayment, listPaymentsForRide } from "./finance";
import {
  landmarkPositions,
  listMyLandmarkProposals,
  listSavedPlaces,
  searchLandmarksByName,
} from "./places";
import { getRide } from "./rides";

const CHAIN = ["from", "select", "eq", "in", "ilike", "order", "limit", "single"] as const;
type Mock = TekoClient & Record<(typeof CHAIN)[number], ReturnType<typeof vi.fn>>;

function tableClient(data: unknown): Mock {
  const chain: Record<string, unknown> = {};
  for (const m of CHAIN) chain[m] = vi.fn(() => chain);
  // biome-ignore lint/suspicious/noThenProperty: chaîne PostgREST simulée, résolue par await
  chain.then = (resolve: (v: unknown) => unknown) => resolve({ data, error: null });
  return chain as unknown as Mock;
}

describe("places & lectures directes", () => {
  it("searchLandmarksByName : RPC search_landmarks ; requête courte → []", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: [{ id: "lm1" }], error: null });
    const client = { rpc } as unknown as TekoClient;
    await searchLandmarksByName(client, "  pharma ", { limit: 5 });
    expect(rpc).toHaveBeenCalledWith("search_landmarks", { p_query: "pharma", p_limit: 5 });
    await searchLandmarksByName(client, "pharma", { near: { lon: 9.4536, lat: 0.4032 } });
    expect(rpc).toHaveBeenLastCalledWith("search_landmarks", {
      p_query: "pharma",
      p_limit: 8,
      p_near: "SRID=4326;POINT(9.4536 0.4032)",
    });

    const untouched = { rpc: vi.fn() } as unknown as TekoClient;
    expect(await searchLandmarksByName(untouched, "p")).toEqual([]);
    expect(untouched.rpc).not.toHaveBeenCalled();
  });

  it("listSavedPlaces / listMyLandmarkProposals lisent sous RLS", async () => {
    const saved = tableClient([{ id: "sp1" }]);
    await listSavedPlaces(saved);
    expect(saved.from).toHaveBeenCalledWith("saved_places");

    const proposals = tableClient([{ id: "lp1" }]);
    await listMyLandmarkProposals(proposals);
    expect(proposals.from).toHaveBeenCalledWith("landmark_proposals");
  });

  it("landmarkPositions : positions GeoJSON des repères de référence, sans doublon", async () => {
    const client = tableClient([
      { id: "lm1", name: "Marché", geom: { type: "Point", coordinates: [9.45, 0.39] } },
    ]);
    expect(await landmarkPositions(client, ["lm1", "lm1", ""])).toEqual({
      lm1: { name: "Marché", position: { lon: 9.45, lat: 0.39 } },
    });
    expect(client.in).toHaveBeenCalledWith("id", ["lm1"]);
    const empty = tableClient([]);
    expect(await landmarkPositions(empty, [])).toEqual({});
    expect(empty.from).not.toHaveBeenCalled();
  });

  it("getRide / getPayment lisent par id (single)", async () => {
    const ride = tableClient({ id: "r1", pin_code: "4729" });
    expect((await getRide(ride, "r1")).pin_code).toBe("4729");
    expect(ride.eq).toHaveBeenCalledWith("id", "r1");

    const payment = tableClient({ id: "p1", status: "success" });
    expect((await getPayment(payment, "p1")).status).toBe("success");
    expect(payment.from).toHaveBeenCalledWith("payments");
  });

  it("listPaymentsForRide filtre par course", async () => {
    const client = tableClient([{ id: "p1" }]);
    await listPaymentsForRide(client, "r1");
    expect(client.eq).toHaveBeenCalledWith("ride_id", "r1");
  });
});
