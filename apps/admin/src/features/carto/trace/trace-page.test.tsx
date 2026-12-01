import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TekoApiError } from "@teko/api-client";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("../../../lib/supabase", () => ({ supabase: {} }));
const recordAdminRoad = vi.hoisted(() => vi.fn());
vi.mock("@teko/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@teko/api-client")>()),
  recordAdminRoad,
}));

import { problemMessage, saveErrorMessage } from "./trace-messages";
import { TracePage } from "./trace-page";

type Success = (pos: {
  coords: { latitude: number; longitude: number; accuracy: number };
  timestamp: number;
}) => void;
type Failure = (err: { code: number; PERMISSION_DENIED: number }) => void;
let onFix: Success = () => {};
let onFail: Failure = () => {};
const clearWatch = vi.fn();

beforeEach(() => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      watchPosition: (ok: Success, ko: Failure) => {
        onFix = ok;
        onFail = ko;
        return 7;
      },
      clearWatch,
    },
  });
});
afterEach(() => vi.clearAllMocks());

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TracePage />
    </QueryClientProvider>,
  );

const drive = (lats: number[]) =>
  act(() => {
    for (const lat of lats)
      onFix({ coords: { latitude: lat, longitude: 9.45, accuracy: 5 }, timestamp: 0 });
  });

describe("Tracer une route", () => {
  it("enregistre le trajet puis l'envoie, validé d'office", async () => {
    recordAdminRoad.mockResolvedValue("seg-1");
    renderPage();
    fireEvent.click(screen.getByTestId("trace-start"));
    await waitFor(() => expect(screen.getByTestId("trace-stop")).toBeTruthy());
    drive([0.4, 0.4002, 0.4004]);
    expect(screen.getByTestId("trace-stats").textContent).toContain("3Points");
    fireEvent.click(screen.getByTestId("trace-stop"));
    expect(clearWatch).toHaveBeenCalledWith(7);
    fireEvent.change(screen.getByLabelText("Nom de la route"), { target: { value: " Piste " } });
    fireEvent.click(screen.getByTestId("trace-save"));
    await screen.findByTestId("trace-saved");
    expect(recordAdminRoad.mock.calls[0]?.[1]).toMatchObject({
      ewkt: "SRID=4326;LINESTRING(9.45 0.4,9.45 0.4002,9.45 0.4004)",
      name: "Piste",
      meta: { accuracy_m: 5 },
    });
  });

  it("un tracé trop court ne s'envoie pas ; recommencer repart de zéro", async () => {
    renderPage();
    fireEvent.click(screen.getByTestId("trace-start"));
    await waitFor(() => expect(screen.getByTestId("trace-stop")).toBeTruthy());
    drive([0.4]);
    fireEvent.click(screen.getByTestId("trace-stop"));
    expect((screen.getByTestId("trace-save") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByText("Recommencer"));
    expect(screen.getByTestId("trace-start")).toBeTruthy();
  });

  it("signale une position refusée", async () => {
    renderPage();
    fireEvent.click(screen.getByTestId("trace-start"));
    await waitFor(() => expect(screen.getByTestId("trace-stop")).toBeTruthy());
    act(() => onFail({ code: 1, PERMISSION_DENIED: 1 }));
    expect(screen.getByText(/Position refusée/)).toBeTruthy();
  });
});

describe("messages", () => {
  it("décrit chaque problème de position", () => {
    expect(problemMessage(null)).toBeNull();
    expect(problemMessage("unsupported")).toMatch(/navigateur/);
    expect(problemMessage("unavailable")).toMatch(/introuvable/);
  });

  it("traduit les refus d'enregistrement", () => {
    expect(saveErrorMessage(new TekoApiError("not_authorized", "x"))).toMatch(/carto/);
    expect(saveErrorMessage(new TekoApiError("road_trace_invalid", "Le tracé sort du Gabon"))).toBe(
      "Le tracé sort du Gabon",
    );
    expect(saveErrorMessage(new TekoApiError("network", "x"))).toMatch(/réseau/);
    expect(saveErrorMessage(new Error("x"))).toMatch(/refusé/);
  });
});

describe("position intermittente", () => {
  it("un relevé reçu efface « position introuvable »", async () => {
    renderPage();
    fireEvent.click(screen.getByTestId("trace-start"));
    await waitFor(() => expect(screen.getByTestId("trace-stop")).toBeTruthy());
    act(() => onFail({ code: 3, PERMISSION_DENIED: 1 }));
    expect(screen.getByText(/introuvable/)).toBeTruthy();
    drive([0.4]);
    expect(screen.queryByText(/introuvable/)).toBeNull();
  });
});
