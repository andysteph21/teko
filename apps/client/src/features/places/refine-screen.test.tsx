// C-09 : puce-préfixe sur l'indication, Continuer → indication enregistrée +
// navigation C-10 ; sans destination → retour à la recherche. Repère de
// référence : point exact déplacé, texte « À … du repère » et refus > 1 km.

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

const mockRegion: { done?: (center: [number, number]) => void } = {};
jest.mock("@maplibre/maplibre-react-native", () => ({
  Map: ({
    children,
    onRegionDidChange,
  }: {
    children?: ReactNode;
    onRegionDidChange?: (e: { nativeEvent: { center: [number, number] } }) => void;
  }) => {
    mockRegion.done = (center) => onRegionDidChange?.({ nativeEvent: { center } });
    return children ?? null;
  },
  Camera: () => null,
  GeoJSONSource: ({ children }: { children?: ReactNode }) => children ?? null,
  Layer: () => null,
}));
jest.mock("../data/data-state", () => ({
  useResolvedMapMode: () => ({ mode: "full" }),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: ReactNode }) => children ?? null,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: { target?: string } = {};
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined }),
}));

import Refine from "../../../app/(main)/refine";
import { placeHint, useBookingStore } from "../booking/store";

beforeAll(async () => {
  const { createTekoI18n } = require("@teko/i18n");
  const { initReactI18next } = require("react-i18next");
  const { appFr } = require("../strings");
  await createTekoI18n({ plugins: [initReactI18next], extraFr: appFr });
});

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  useBookingStore.getState().reset();
});

describe("C-09 Affinage", () => {
  it("puce préfixe + Continuer → indication enregistrée et navigation C-10", () => {
    useBookingStore.getState().setDestination({
      position: { lon: 9.4536, lat: 0.4032 },
      label: "Pharmacie du Gros-Bouquet",
      landmarkId: "lm1",
    });
    render(<Refine />);

    expect(screen.getByText("Pharmacie du Gros-Bouquet")).toBeTruthy();

    fireEvent.press(screen.getByTestId("refine-chip-Derrière"));
    expect(screen.getByTestId("refine-hint").props.value).toBe("Derrière ");

    fireEvent.changeText(screen.getByTestId("refine-hint"), "Derrière le portail bleu");
    fireEvent.press(screen.getByTestId("refine-continue"));

    expect(useBookingStore.getState().destination?.hint).toBe("Derrière le portail bleu");
    expect(mockPush).toHaveBeenCalledWith("/(main)/category");
  });

  it("repère de référence : le point exact déplacé part avec l'indication de référence", () => {
    const market = { lon: 9.45, lat: 0.39 };
    useBookingStore.getState().setDestination({
      position: market,
      label: "Marché Mont-Bouët",
      landmarkId: "lm2",
      reference: { name: "Marché Mont-Bouët", position: market },
    });
    render(<Refine />);
    expect(screen.queryByTestId("refine-offset")).toBeNull();

    act(() => mockRegion.done?.([9.45 + 250 * 0.000009, 0.39]));
    expect(screen.getByTestId("refine-offset").props.children).toBe(
      "À 250 m à l'est de Marché Mont-Bouët · 3 min à pied",
    );
    fireEvent.changeText(screen.getByTestId("refine-hint"), "portail bleu");
    fireEvent.press(screen.getByTestId("refine-continue"));

    const destination = useBookingStore.getState().destination;
    expect(destination?.landmarkId).toBe("lm2");
    expect(destination?.position.lon).toBeCloseTo(9.45 + 250 * 0.000009, 6);
    expect(placeHint(destination)).toBe(
      "À 250 m à l'est de Marché Mont-Bouët · 3 min à pied — portail bleu",
    );
    expect(mockPush).toHaveBeenCalledWith("/(main)/category");
  });

  it("au-delà de 1 km du repère, le point ne peut pas être validé", () => {
    const market = { lon: 9.45, lat: 0.39 };
    useBookingStore.getState().setDestination({
      position: market,
      label: "Marché Mont-Bouët",
      landmarkId: "lm2",
      reference: { name: "Marché Mont-Bouët", position: market },
    });
    render(<Refine />);
    act(() => mockRegion.done?.([9.45 + 1200 * 0.000009, 0.39]));
    expect(screen.getByTestId("refine-too-far")).toBeTruthy();
    fireEvent.press(screen.getByTestId("refine-continue"));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("départ affiné : retour à la recherche avec le point exact", () => {
    mockParams = { target: "origin" };
    const market = { lon: 9.45, lat: 0.39 };
    useBookingStore.getState().setOrigin({
      position: market,
      label: "Marché Mont-Bouët",
      landmarkId: "lm2",
      reference: { name: "Marché Mont-Bouët", position: market },
    });
    render(<Refine />);
    expect(screen.getByText("Départ")).toBeTruthy();
    act(() => mockRegion.done?.([9.45, 0.39 + 100 * 0.000009]));
    fireEvent.press(screen.getByTestId("refine-continue"));
    expect(useBookingStore.getState().origin?.referenceText).toBe(
      "À 100 m au nord de Marché Mont-Bouët · 1 min à pied",
    );
    expect(mockBack).toHaveBeenCalled();
  });

  it("sans destination : renvoi vers la recherche", () => {
    render(<Refine />);
    expect(mockReplace).toHaveBeenCalledWith("/(main)/search");
  });
});
